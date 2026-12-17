/**
 * Loaded-bundle registry — makes a stale running process visible (issue #22).
 *
 * A cordis bundle is loaded once, from the files on disk at process start. If
 * the package is later updated on disk, the running process keeps the old code
 * and the only symptom is a late `unknown tool` (or a skill missing from the
 * session catalogue). Each bundle therefore records the `package.json` it was
 * actually loaded from at mount time; `ros2_env_check` re-reads those same
 * files and reports the drift, so "the disk moved, the process did not" is a
 * one-call answer instead of an inference.
 *
 * The registry lives in `dsh-ros2-common` on purpose: every bundle already
 * depends on it, so a bundle reports *itself* — no cross-package resolution,
 * which would fail for the sibling bundles whenever the install is symlinked
 * (Node resolves a symlinked entry module to its real path, outside the
 * profile's `node_modules`).
 *
 * Issue #22 asked for three more things on top of "which version is loaded":
 *   1. what each bundle actually registered in *this* process (the tool/skill
 *      surface), so a session catalogue that disagrees is directly comparable
 *      rather than inferred;
 *   2. declared-vs-mounted reconciliation — a bundle the install declares but
 *      the process never mounted;
 *   3. the same answer at startup instead of only when a tool is called.
 * All three are here: `surface` thunks, `declareExpectedBundles()` and
 * `scheduleBundleStartupReport()`.
 *
 * Boundary, stated plainly: *drift itself* can only be observed after the disk
 * changes, so a startup probe at t=0 can never see it. The startup report
 * therefore covers "which bundles actually mounted and what they register";
 * the drift warning stays a post-start observation on `ros2_env_check`.
 *
 * Round 30: the drift judgement used to compare `version` strings only, which
 * made it blind to the commonest case in this repo — `lib/` rebuilt without a
 * version bump (rounds 28 and 29 both fixed live-process code this way, so both
 * rounds had to reason around a `stale: false` that meant nothing). Each bundle
 * now also records a *content* fingerprint of what it loaded, and the report
 * recomputes it from disk: identical bytes cannot be "old code", different
 * bytes cannot be "current code", whatever the version string says.
 *
 * The fingerprint covers the bundle's own `lib/` **and the shared library it
 * loads** (`dsh-ros2-common`). Hashing only the bundle's own directory closed
 * the smaller half and left the shape this repo actually produces: every
 * round-28 and round-29 live-process fix landed in `packages/common/lib/*.js`,
 * and `dsh-ros2-common` is not a mountable bundle — it never appears in
 * `loaded`/`drift`, so no bundle's own-bytes hash could move when it changed.
 * Measured before that was fixed: appending a byte to
 * `packages/common/lib/toolkit.js` left all six bundles `contentDrifted: false`,
 * while appending the same byte to `packages/core/lib/tools.js` turned
 * `dsh-ros2-core` true.
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

/** What one bundle registered in *this* process. */
export interface BundleSurface {
  /** Tool names the bundle registered. */
  readonly tools: readonly string[]
  /** Skill names the bundle registered. */
  readonly skills: readonly string[]
}

/** One bundle as it was loaded into this process. */
export interface LoadedBundle {
  /** npm package name, e.g. `dsh-ros2-core`. */
  readonly name: string
  /** `version` of the package.json this process loaded. */
  readonly version: string
  /** Absolute path of that package.json — where the drift check re-reads. */
  readonly packageJsonPath: string
  /**
   * Content fingerprint of the runtime files this process loaded (`lib/**` plus
   * the two root manifests). Optional: a bundle built before the fingerprint
   * existed, or one whose `lib/` cannot be read, simply cannot be judged by
   * content — `contentDrifted` stays `undefined` rather than guessing.
   */
  readonly fingerprint?: string
  /**
   * Lazy description of the tools/skills this bundle registered. Evaluated at
   * report time (never at registration time), because every bundle registers
   * itself before it builds its tools. A bundle built before this feature
   * omits it, which is itself the signal `unreported` reports.
   */
  readonly surface?: () => BundleSurface
}

/** Loaded vs on-disk state of one bundle. */
export interface BundleDrift {
  readonly name: string
  readonly loaded: string
  /** Version currently on disk, or null when the file is gone/unreadable. */
  readonly installed: string | null
  /** True when the on-disk *version* differs from the loaded one. */
  readonly drifted: boolean
  /**
   * True when the on-disk *bytes* differ from the ones this process loaded,
   * regardless of version. `undefined` when that cannot be judged (no load-time
   * fingerprint, or `lib/` unreadable now) — absence must never read as `false`.
   */
  readonly contentDrifted?: boolean
  /**
   * True when the source is no longer what the last build was built from.
   *
   * Round 37 measured the blind spot this closes: `contentDrifted` compares the
   * loaded bytes with the bytes on disk, so when the checkout was never rebuilt
   * after a merge, *both ends are the same stale build* and the report says
   * `contentDrifted: false` — a clean bill of health for a process running code
   * that is behind `main`. That is not hypothetical: a skill fix merged
   * 2026-12-10 12:29 was still not served by the process started 2026-12-11
   * 15:27 (the retrieval skill still named a tool that does not exist), while
   * every automated signal was green.
   *
   * Round 38 made the judgement about *content* rather than mtime (see
   * `buildFreshness`): a docs-only merge rewrites `src/` mtimes without
   * changing a byte, and a signal that asks for a rebuild nobody needs is a
   * signal operators learn to ignore.
   *
   * `undefined` when it cannot be judged: an installed package ships no `src/`,
   * and that is not evidence of anything.
   */
  readonly buildStale?: boolean
  /**
   * Which package roots are stale when `buildStale` is true — the bundle's own
   * root and/or a shared runtime library it loads (`dsh-ros2-common`).
   */
  readonly buildStalePackages?: readonly string[]
  /** Newest source / newest built mtime (ms), present only when `buildStale` is judged. */
  readonly newestSourceMs?: number
  readonly newestBuiltMs?: number
}

/** Per-bundle tool/skill surface, as read from its `surface` thunk. */
export interface BundleSurfaceReport {
  readonly name: string
  readonly tools: number
  readonly skills: readonly string[]
}

/** Whole-family report returned by `bundleDriftReport()`. */
export interface BundleDriftReport {
  readonly loaded: readonly { readonly name: string; readonly version: string }[]
  readonly drift: readonly BundleDrift[]
  readonly stale: boolean
  /** Registered bundles whose package.json can no longer be read. */
  readonly unresolved: readonly string[]
  /** Tool/skill surface of every bundle that reported one. */
  readonly surface: readonly BundleSurfaceReport[]
  /** Loaded bundles that could not report a surface (built before this feature, or threw). */
  readonly unreported: readonly string[]
  readonly totalTools: number
  readonly totalSkills: number
  /** Bundle names the install manifest declares; empty when nothing declared. */
  readonly expected: readonly string[]
  /** Who declared them (the aggregate), or null. */
  readonly declaredBy: string | null
  /** Declared but never mounted — a mount failure, or a process older than the manifest. */
  readonly missing: readonly string[]
  /** Mounted although the manifest does not declare it (e.g. an optional bundle). */
  readonly undeclared: readonly string[]
  /**
   * Bundles whose source no longer matches what the last build was built from
   * (content, when the build wrote a stamp; mtime otherwise): the checkout was
   * edited after the last build, so the process AND the bytes on disk are both
   * behind the source. `contentDrifted` cannot report this — it compares the
   * loaded bytes with the on-disk bytes, and those agree when nobody rebuilt
   * (round 37). Empty when every mounted bundle is either installed (no `src/`)
   * or built from its current source.
   */
  readonly buildStale: readonly string[]
}

/**
 * `dsh-ros2-*` packages that are plain libraries rather than mountable cordis
 * bundles, so they never appear in the expected set.
 */
const NON_BUNDLE_PACKAGES = new Set(['dsh-ros2-common', 'dsh-ros2-sidecar'])

const registry = new Map<string, LoadedBundle>()

/** The install manifest currently declaring which bundles should be mounted. */
let declaration: { readonly by: string; readonly names: readonly string[] } | null = null

/**
 * Read a package's own version from a module URL — pass `import.meta.url` of
 * the bundle's entry module (`../package.json` resolves to the package root
 * from both `src/` and the compiled `lib/`).
 *
 * The content fingerprint is taken here, at module load, because that is the
 * only instant that knows *which* bytes this process is about to run.
 */
export function readOwnVersion(moduleUrl: string): { version: string; packageJsonPath: string; fingerprint?: string } {
  const packageJsonPath = fileURLToPath(new URL('../package.json', moduleUrl))
  const fingerprint = contentFingerprint(packageJsonPath)
  return {
    version: readVersionAt(packageJsonPath) ?? 'unknown',
    packageJsonPath,
    ...(fingerprint === null ? {} : { fingerprint }),
  }
}

/** Root manifests that decide what a package mounts, alongside its `lib/`. */
const ROOT_MANIFESTS = ['package.json', 'cordis.patch.yml'] as const

/**
 * Pure libraries a bundle imports at runtime: their bytes decide the bundle's
 * behaviour, so they belong in the bundle's fingerprint.
 *
 * `dsh-ros2-sidecar` is deliberately absent — it is a Python daemon reached
 * over IPC, not a module a bundle loads, and no `lib/` of it decides what the
 * mounted code does.
 */
const SHARED_RUNTIME_PACKAGES = ['dsh-ros2-common'] as const

/** One file that participates in a fingerprint. */
interface FingerprintFile {
  /** Stable, collision-free label — the first thing hashed. */
  readonly label: string
  readonly absolute: string
}

/** Every regular file under `dir`, depth-first, as paths relative to `root`. */
function walkFiles(root: string, dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const absolute = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walkFiles(root, absolute))
    else if (entry.isFile()) out.push(relative(root, absolute))
  }
  return out
}

/**
 * Newest mtime (ms) over every regular file under `dir`, or null when the
 * directory is missing or unreadable.
 *
 * A build rewrites its outputs, so `newest(lib) >= build time >= newest(src)`
 * holds for an up-to-date checkout and `newest(src) > newest(lib)` means some
 * source file was written after the last build. Only `<` / `>` are compared, so
 * a build that lands in the same millisecond as the edit is not reported.
 */
function newestMtimeMs(dir: string): number | null {
  if (!existsSync(dir)) return null
  let newest: number | null = null
  const visit = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const absolute = join(current, entry.name)
      if (entry.isDirectory()) {
        visit(absolute)
        continue
      }
      if (!entry.isFile()) continue
      const { mtimeMs } = statSync(absolute)
      if (newest === null || mtimeMs > newest) newest = mtimeMs
    }
  }
  try {
    visit(dir)
  } catch {
    return null
  }
  return newest
}

/** What a build-staleness read concluded about one package root (+ shared libs). */
export interface BuildFreshness {
  /** False when the package ships no `src/` (an installed copy) — not evidence. */
  readonly checked: boolean
  readonly stale?: boolean
  readonly newestSourceMs?: number
  readonly newestBuiltMs?: number
  /**
   * How the judgement was made: `content` = the build's source stamp was
   * present and compared; `mtime` = no usable stamp (a build predating it), so
   * "some source file is newer than every built file"; `mixed` = the bundle
   * root and its shared library were judged by different bases.
   */
  readonly basis?: 'content' | 'mtime' | 'mixed'
  /** Package roots (directory names) whose source no longer matches the build. */
  readonly stalePackages?: readonly string[]
}

/** Where `scripts/stamp-build.mjs` records the source fingerprint it built from. */
const BUILD_STAMP_FILE = '.build-stamp.json'

/**
 * Content fingerprint of a package's `src/**` — path + bytes + separator,
 * sha256, 32 hex characters.
 *
 * MUST stay identical to `sourceFingerprint()` in `scripts/stamp-build.mjs`:
 * the build writes that value into `lib/.build-stamp.json` and this function
 * recomputes it. `packages/common/tests/bundles.spec.ts` runs the script and
 * then asks `buildFreshness()`, so an algorithm drift fails a test instead of
 * quietly reporting "stale".
 *
 * `null` when the package ships no `src/` (installed copy) or cannot be read —
 * "unknown", never "unchanged".
 */
export function sourceFingerprint(root: string): string | null {
  const source = join(root, 'src')
  if (!existsSync(source)) return null
  let files: string[]
  try {
    files = walkFiles(root, source).sort()
  } catch {
    return null
  }
  const hash = createHash('sha256')
  for (const label of files) {
    hash.update(label)
    hash.update('\0')
    try {
      hash.update(readFileSync(join(root, label)))
    } catch {
      return null
    }
    hash.update('\0')
  }
  return `sha256:${hash.digest('hex').slice(0, 32)}`
}

/** The source fingerprint the last build recorded, or null when it cannot be trusted. */
function readBuildStamp(root: string): string | null {
  try {
    const parsed: unknown = JSON.parse(readFileSync(join(root, 'lib', BUILD_STAMP_FILE), 'utf8'))
    if (typeof parsed !== 'object' || parsed === null) return null
    const { schema, sourceHash } = parsed as { schema?: unknown; sourceHash?: unknown }
    if (schema !== 1 || typeof sourceHash !== 'string' || sourceHash.length === 0) return null
    return sourceHash
  } catch {
    return null
  }
}

/** One package root's own `src/` vs its build. */
interface RootFreshness {
  readonly stale: boolean
  readonly basis: 'content' | 'mtime'
  readonly newestSourceMs: number
  readonly newestBuiltMs: number
}

/**
 * One root: content stamp when the build wrote one, mtime as the legacy
 * fallback. `null` when there is no `src/`, or no build to compare against.
 *
 * Both bases only compare, never estimate: a stamp is the hash the build saw,
 * so touching a file changes nothing and a source edit with a backdated mtime
 * still counts; the fallback is the round-37 rule (`newest(src) > newest(lib)`)
 * for builds that predate the stamp.
 */
function rootFreshness(root: string): RootFreshness | null {
  const source = join(root, 'src')
  if (!existsSync(source)) return null
  const sourceMs = newestMtimeMs(source)
  const builtMs = newestMtimeMs(join(root, 'lib'))
  if (sourceMs === null || builtMs === null) return null
  const stamp = readBuildStamp(root)
  const current = sourceFingerprint(root)
  if (stamp !== null && current !== null) {
    return { stale: stamp !== current, basis: 'content', newestSourceMs: sourceMs, newestBuiltMs: builtMs }
  }
  return { stale: sourceMs > builtMs, basis: 'mtime', newestSourceMs: sourceMs, newestBuiltMs: builtMs }
}

/**
 * Is the build still what the source says? — the question `contentDrifted`
 * cannot answer, and the one round 37's mtime-only version answered wrongly.
 *
 * A checkout that was never rebuilt after a merge has `lib/` and the loaded
 * module agreeing with each other and both behind `main`, so the loaded-vs-disk
 * comparison reports `false` while the process runs code the repository no
 * longer has (round 37 measured that, see `BundleDrift.buildStale`). The build
 * stamp answers it by content, without git, which matters because the process
 * that needs to know is not allowed to guess what the checkout's HEAD is.
 *
 * Round 38: mtime alone cannot tell "edited" from "touched". Git rewrites
 * `src/` files during a merge that changes nothing in them (measured: a
 * docs-only merge moved `core/src/tools.ts` 2 min 25 s past the build), so the
 * old rule reported a stale build in a checkout that was byte-identical to the
 * build. The stamp removed that false positive; the mtime rule survives only
 * for builds that carried no stamp.
 *
 * The same question is asked of the shared runtime library the bundle loads
 * (`dsh-ros2-common`): its bytes decide the bundle's behaviour, so its build
 * state does too — round 30 closed exactly this gap for the content
 * fingerprint, and leaving it open for build freshness would make a stale
 * shared library invisible in the same way.
 */
export function buildFreshness(packageJsonPath: string): BuildFreshness {
  const root = dirname(packageJsonPath)
  const own = rootFreshness(root)
  if (own === null) return { checked: false }
  const judged: { root: string; fresh: RootFreshness }[] = [{ root, fresh: own }]
  for (const sharedRoot of sharedRuntimeRoots(packageJsonPath) ?? []) {
    const fresh = rootFreshness(sharedRoot)
    if (fresh !== null) judged.push({ root: sharedRoot, fresh })
  }
  const stalePackages = judged.filter((entry) => entry.fresh.stale).map((entry) => basename(entry.root))
  const bases = new Set(judged.map((entry) => entry.fresh.basis))
  const only = judged[0]?.fresh.basis ?? 'mtime'
  return {
    checked: true,
    stale: stalePackages.length > 0,
    newestSourceMs: Math.max(...judged.map((entry) => entry.fresh.newestSourceMs)),
    newestBuiltMs: Math.max(...judged.map((entry) => entry.fresh.newestBuiltMs)),
    basis: bases.size === 1 ? only : 'mixed',
    stalePackages,
  }
}

/** Runtime files of one package root (`lib/**` + its root manifests), or null. */
function packageFiles(root: string, labelPrefix: string): FingerprintFile[] | null {
  const lib = join(root, 'lib')
  if (!existsSync(lib)) return null
  try {
    const files = [
      ...ROOT_MANIFESTS.filter((name) => existsSync(join(root, name))),
      ...walkFiles(root, lib),
    ].sort()
    return files.map((file) => ({ label: `${labelPrefix}${file}`, absolute: join(root, file) }))
  } catch {
    return null
  }
}

/**
 * Resolve a declared shared runtime package to its `package.json`.
 *
 * A plain `node_modules` walk, not `require.resolve`: the resolver follows the
 * `exports` map (a library that stops exporting `./package.json` would turn
 * "cannot judge" on for every bundle at once), it consults `NODE_PATH` and the
 * global folders (a stray `~/.node_modules/dsh-ros2-common` must not stand in
 * for the installed one), and it is what test runners patch — an unresolved
 * package looked resolved under vitest because the runner substituted the
 * workspace copy, which is exactly the case this function has to report.
 *
 * Walking `<ancestor>/node_modules/<name>/package.json` is what Node itself
 * does, and it covers every layout this repo ships in: the pnpm workspace
 * (`packages/core/node_modules/dsh-ros2-common`), the symlinked live install
 * (`<profile>/node_modules/…`), npm/flat and pnpm's isolated store
 * (`…/.pnpm/<pkg>/node_modules/<name>`).
 */
function resolveSharedPackageJson(name: string, fromPackageJson: string): string | null {
  if (!isSafePackageName(name)) return null
  let dir = dirname(fromPackageJson)
  for (;;) {
    const candidate = join(dir, 'node_modules', name, 'package.json')
    if (existsSync(candidate)) return candidate
    const parent = dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

/** Package names come from a manifest; keep the path join from being steered. */
function isSafePackageName(name: string): boolean {
  return /^[a-z0-9][a-z0-9._-]*$/.test(name)
}

/**
 * Files of the shared runtime packages this package declares.
 *
 * Three answers, kept distinct on purpose (round 29's F3 lesson — "no answer"
 * must not look like "nothing changed"):
 *   - `undefined`: the package declares no shared runtime library, so there is
 *     nothing to add (a fixture, or a pure library like this one);
 *   - `null`: it declares one that cannot be resolved or read now, so the whole
 *     fingerprint is unknown;
 *   - files: what to hash.
 */
function sharedRuntimeRoots(packageJsonPath: string): string[] | null {
  const deps = readPackageAt(packageJsonPath)?.dependencies
  const declared = typeof deps === 'object' && deps !== null
    ? SHARED_RUNTIME_PACKAGES.filter((name) => (deps as Record<string, unknown>)[name] !== undefined)
    : []
  if (declared.length === 0) return []
  const roots: string[] = []
  for (const name of declared) {
    const sharedPackageJson = resolveSharedPackageJson(name, packageJsonPath)
    if (sharedPackageJson === null) return null
    roots.push(dirname(sharedPackageJson))
  }
  return roots
}

function sharedRuntimeFiles(packageJsonPath: string): FingerprintFile[] | null | undefined {
  const roots = sharedRuntimeRoots(packageJsonPath)
  if (roots === null) return null
  if (roots.length === 0) return undefined
  const files: FingerprintFile[] = []
  for (const root of roots) {
    const own = packageFiles(root, `${basename(root)}/`)
    if (own === null) return null
    files.push(...own)
  }
  return files
}

/**
 * Content fingerprint of a package's runtime surface: every file under its
 * `lib/` plus its root manifests, and the same two for any shared runtime
 * library it declares (`dsh-ros2-common`), sorted so the value depends on the
 * bytes and not on `readdir` order.
 *
 * `null` when there is nothing to judge — no `lib/` (a source-only checkout, or
 * a fixture that only writes a package.json), or a declared shared library that
 * cannot be read. An answer of "unknown", never "unchanged".
 */
export function contentFingerprint(packageJsonPath: string): string | null {
  const root = dirname(packageJsonPath)
  const own = packageFiles(root, '')
  if (own === null) return null
  const shared = sharedRuntimeFiles(packageJsonPath)
  if (shared === null) return null
  const files = [...own, ...(shared ?? [])].sort((a, b) => (a.label < b.label ? -1 : a.label > b.label ? 1 : 0))
  if (files.length === 0) return null
  const hash = createHash('sha256')
  for (const file of files) {
    hash.update(file.label)
    hash.update('\0')
    try {
      hash.update(readFileSync(file.absolute))
    } catch {
      return null
    }
    hash.update('\0')
  }
  return `sha256:${hash.digest('hex').slice(0, 16)}`
}

/** Parsed package.json at an absolute path, or null when unreadable/invalid. */
function readPackageAt(packageJsonPath: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(readFileSync(packageJsonPath, 'utf8'))
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** Version at an absolute package.json path, or null when unreadable. */
export function readVersionAt(packageJsonPath: string): string | null {
  const parsed = readPackageAt(packageJsonPath)
  return typeof parsed?.version === 'string' ? parsed.version : null
}

/**
 * The mountable `dsh-ros2-*` bundles a package.json declares as dependencies.
 *
 * The aggregate's `package.json` is the install manifest: it lists every
 * bundle an `install dsh-ros2` is supposed to mount. Comparing that list with
 * the registry is what turns "a bundle did not mount" from a symptom into a
 * statement.
 */
export function declaredBundleNames(packageJsonPath: string): string[] {
  const deps = readPackageAt(packageJsonPath)?.dependencies
  if (typeof deps !== 'object' || deps === null) return []
  return Object.keys(deps as Record<string, unknown>)
    .filter((name) => name.startsWith('dsh-ros2-') && !NON_BUNDLE_PACKAGES.has(name))
    .sort()
}

/**
 * Record one loaded bundle for the lifetime of the calling fiber; the returned
 * disposer removes it (idempotent, keyed by package name).
 */
export function registerLoadedBundle(bundle: LoadedBundle): () => void {
  registry.set(bundle.name, bundle)
  return () => {
    if (registry.get(bundle.name) === bundle) registry.delete(bundle.name)
  }
}

/**
 * Declare which bundles the install expects to be mounted; the returned
 * disposer restores the previous declaration (fiber-scoped, like every other
 * registration here). Only the aggregate calls this, so an install without it
 * simply gets no reconciliation rather than a fabricated one.
 */
export function declareExpectedBundles(spec: { by: string; names: readonly string[] }): () => void {
  const previous = declaration
  declaration = { by: spec.by, names: [...new Set(spec.names)].sort() }
  return () => {
    declaration = previous
  }
}

/** Snapshot of the bundles currently loaded, ordered by package name. */
export function listLoadedBundles(): LoadedBundle[] {
  return [...registry.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Pure comparator: pair every loaded bundle with the version *and* the content
 * currently on disk. Both readers are injected so the comparison is testable
 * without fs.
 *
 * `contentDrifted` is only present when both ends are known: a bundle that
 * never recorded a fingerprint, or whose `lib/` is unreadable now, yields
 * `undefined` rather than a fabricated `false`.
 *
 * `buildStale` (round 37) answers the other half of the same question — whether
 * the bytes on disk are the bytes the repository has. `contentDrifted: false`
 * cannot say that, because a checkout nobody rebuilt has the *same* stale build
 * on both ends.
 */
export function compareBundles(
  bundles: readonly LoadedBundle[],
  readInstalled: (bundle: LoadedBundle) => string | null = (b) => readVersionAt(b.packageJsonPath),
  readInstalledFingerprint: (bundle: LoadedBundle) => string | null = (b) => contentFingerprint(b.packageJsonPath),
  readBuildFreshness: (bundle: LoadedBundle) => BuildFreshness = (b) => buildFreshness(b.packageJsonPath),
): BundleDrift[] {
  return bundles.map((bundle) => {
    const installed = readInstalled(bundle)
    const installedFingerprint = readInstalledFingerprint(bundle)
    const contentDrifted = bundle.fingerprint !== undefined && installedFingerprint !== null
      ? bundle.fingerprint !== installedFingerprint
      : undefined
    const build = readBuildFreshness(bundle)
    return {
      name: bundle.name,
      loaded: bundle.version,
      installed,
      drifted: installed !== null && installed !== bundle.version,
      ...(contentDrifted === undefined ? {} : { contentDrifted }),
      ...(build.checked && build.stale !== undefined ? { buildStale: build.stale } : {}),
      ...(build.stalePackages === undefined || build.stalePackages.length === 0
        ? {}
        : { buildStalePackages: build.stalePackages }),
      ...(build.newestSourceMs === undefined ? {} : { newestSourceMs: build.newestSourceMs }),
      ...(build.newestBuiltMs === undefined ? {} : { newestBuiltMs: build.newestBuiltMs }),
    }
  })
}

/** Evaluate one bundle's surface thunk, or null when it has none / it throws. */
function readSurface(bundle: LoadedBundle): BundleSurface | null {
  if (bundle.surface === undefined) return null
  try {
    const surface = bundle.surface()
    return { tools: [...surface.tools], skills: [...surface.skills] }
  } catch {
    return null
  }
}

/**
 * Loaded bundle set + drift against disk + the surface each bundle registered.
 * `stale` is true when the running process is older than the install — either a
 * different on-disk version OR different on-disk bytes, because a `lib/`
 * rebuilt without a version bump leaves the process just as stale as a bumped
 * version does.
 */
export function bundleDriftReport(): BundleDriftReport {
  const bundles = listLoadedBundles()
  const drift = compareBundles(bundles)
  const surface: BundleSurfaceReport[] = []
  const unreported: string[] = []
  for (const bundle of bundles) {
    const read = readSurface(bundle)
    if (read === null) {
      unreported.push(bundle.name)
      continue
    }
    surface.push({ name: bundle.name, tools: read.tools.length, skills: read.skills })
  }
  const names = bundles.map((bundle) => bundle.name)
  const expected = declaration?.names ?? []
  return {
    loaded: bundles.map(({ name, version }) => ({ name, version })),
    drift,
    stale: drift.some((d) => d.drifted || d.contentDrifted === true),
    unresolved: drift.filter((d) => d.installed === null).map((d) => d.name),    surface,
    unreported,
    totalTools: surface.reduce((total, entry) => total + entry.tools, 0),
    totalSkills: surface.reduce((total, entry) => total + entry.skills.length, 0),
    expected,
    declaredBy: declaration?.by ?? null,
    missing: expected.filter((name) => !names.includes(name)),
    undeclared: expected.length === 0 ? [] : names.filter((name) => !expected.includes(name)),
    buildStale: drift.filter((d) => d.buildStale === true).map((d) => d.name),
  }
}

/** The messages a startup probe emits; pure, so it is testable without timers. */
export interface BundleStartupReport {
  readonly line: string
  readonly warnings: readonly string[]
}

/** Render the startup line + warnings for a report. Pure. */
export function formatBundleStartupReport(report: BundleDriftReport): BundleStartupReport {
  const loaded = report.loaded.map((b) => `${b.name}@${b.version}`).join(', ')
  const mounted = report.expected.length === 0
    ? `${report.loaded.length} bundles`
    : `${report.loaded.length}/${report.expected.length} declared bundles`
  const line =
    `dsh-ros2: bundles = ${loaded || '(none)'} (${mounted}, ` +
    `${report.totalTools} tools, ${report.totalSkills} skills` +
    `${report.undeclared.length > 0 ? `, undeclared: ${report.undeclared.join('、')}` : ''})`

  const warnings: string[] = []
  if (report.missing.length > 0) {
    warnings.push(
      `安装清单（${report.declaredBy ?? '?'}）声明但未挂载的 bundle：${report.missing.join('、')}。` +
      '可能是挂载失败，也可能进程代码早于磁盘清单——重启 harness 后重试可自证。')
  }
  const drifted = report.drift.filter((d) => d.drifted)
  if (drifted.length > 0) {
    warnings.push(
      '检测到磁盘上的 dsh-ros2 bundle 已更新，但运行中的进程仍是旧代码：' +
      drifted.map((d) => `${d.name} ${d.loaded} → ${d.installed}`).join('、') +
      '。新工具/技能不会被加载（症状是 unknown tool 或技能目录缺项）；请重启 harness 后重试。')
  }
  // Content drift with the version unchanged is the shape this repo actually
  // produces (rebuild, no bump), so it gets its own sentence: reporting it as
  // "0.1.0 → 0.1.0" would read like a non-event.
  const contentOnly = report.drift.filter((d) => d.contentDrifted === true && !d.drifted)
  if (contentOnly.length > 0) {
    warnings.push(
      '检测到磁盘上的 dsh-ros2 bundle 内容已变（版本号没变），运行中的进程仍是加载时的代码：' +
      contentOnly.map((d) => `${d.name} ${d.loaded}`).join('、') +
      '。版本的字符串没有权威性——请重启 harness 后重试。')
  }
  if (report.unresolved.length > 0) {
    warnings.push(`以下已加载 bundle 的 package.json 已不可读，无法判断是否陈旧：${report.unresolved.join('、')}`)
  }
  // The checkout-behind-HEAD case (round 37). Deliberately a separate sentence,
  // and deliberately not folded into `stale`: here the process and the disk
  // AGREE — both are the same build — so "restart" would not help. The action is
  // the opposite one: rebuild first.
  if (report.buildStale.length > 0) {
    const detail = report.drift
      .filter((d) => d.buildStale === true)
      .map((d) => {
        const packages = d.buildStalePackages ?? []
        return packages.length > 0 ? `${d.name}（${packages.join('、')}）` : d.name
      })
    warnings.push(
      '以下 dsh-ros2 bundle 的源码与 lib/ 中的构建产物不一致：这个 checkout 在最后一次构建之后被改过，' +
      `运行中的进程与磁盘上的构建产物都落后于源码（${detail.join('；')}）。` +
      '此时 contentDrifted 会是 false（两端同样是旧构建），重启也不会带来修复——请先 `pnpm run build` 再重启。')
  }
  if (report.unreported.length > 0) {
    warnings.push(
      `以下 bundle 未报告自身工具/技能（该构建早于本诊断功能，或挂载不完整）：${report.unreported.join('、')}。` +
      '会话技能目录若与预期不符，先重启 harness 再核对。')
  }
  // `undeclared` is informational only — an optional bundle (e.g. state) is
  // legitimately mounted without the aggregate declaring it, so it must not
  // raise a warning on every call. It stays visible in the report data.
  return { line, warnings }
}

/** Where the startup report writes; matches the cordis logger surface. */
export interface StartupReportSink {
  info(message: string): void
  warn(message: string): void
}

/**
 * Emit the startup report once the mount sequence has settled.
 *
 * Bundles mount sequentially, so a report taken at any single instant is a
 * partial list — round 7 rejected a one-line summary for exactly that reason.
 * The probe therefore polls at `intervalMs` and emits only after the loaded
 * set stops changing, or at `maxWaitMs` if a bundle never reports (which is
 * itself the answer: `unreported` names it). Returns a disposer.
 */
export function scheduleBundleStartupReport(
  sink: StartupReportSink,
  options: { intervalMs?: number; maxWaitMs?: number } = {},
): () => void {
  const intervalMs = options.intervalMs ?? 100
  const maxWaitMs = options.maxWaitMs ?? 2000
  let previous: string | null = null
  let waited = 0
  const timer = setInterval(() => {
    const report = bundleDriftReport()
    const key = report.loaded.map((b) => `${b.name}@${b.version}`).join(',')
    waited += intervalMs
    const settled = key === previous && report.unreported.length === 0
    if (!settled && waited < maxWaitMs) {
      previous = key
      return
    }
    clearInterval(timer)
    const { line, warnings } = formatBundleStartupReport(report)
    sink.info(line)
    for (const warning of warnings) sink.warn(warning)
  }, intervalMs)
  return () => clearInterval(timer)
}
