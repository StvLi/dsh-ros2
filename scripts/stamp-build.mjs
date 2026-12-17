#!/usr/bin/env node
/**
 * Record WHAT the build was built from (round 38).
 *
 * Round 37 added `buildStale` to answer the one question `contentDrifted`
 * cannot: "the loaded bytes and the disk bytes agree, but is that build still
 * what `src/` says?" It answered it with mtimes (`newest(src) > newest(lib)`),
 * and that answer is wrong in the direction operators will actually hit: a
 * merge that changes nothing in `src/` still makes git rewrite those files, so
 * the mtime moves and the report asks for a `pnpm run build` that is not
 * needed. Measured on this repository: commit 054aa6f (a docs-only merge,
 * 2026-12-11 15:46:36) touched `packages/core/src/tools.ts` and
 * `packages/common/src/bundles.ts` at 15:46:38 — 2 min 25 s after the build of
 * 15:44:13 — and `ros2_env_check` in the freshly booted process reported
 * `buildStale: ["dsh-ros2-core"]` while every built byte already matched its
 * source.
 *
 * So the honest question is about CONTENT: "does the source still hash to what
 * the build hashed?" That needs one fact only the build can record, so this
 * script records it: after `tsc`, write `lib/.build-stamp.json` holding the
 * content fingerprint of `src/**`. `buildFreshness()` in
 * `packages/common/src/bundles.ts` recomputes the same fingerprint from the
 * checkout and compares.
 *
 * The hash algorithm MUST stay identical to `sourceFingerprint()` in
 * `packages/common/src/bundles.ts`; `packages/common/tests/bundles.spec.ts`
 * runs THIS script and then asks `buildFreshness()`, so a drift between the two
 * implementations fails a test instead of silently reporting "stale".
 *
 * Deliberately no timestamp in the stamp: the stamp is hashed into the
 * package's content fingerprint, so an unchanged rebuild must produce the same
 * bytes or every rebuild would look like a changed bundle.
 *
 * Usage:
 *   node scripts/stamp-build.mjs            # cwd is the package root
 *   node scripts/stamp-build.mjs <pkg-dir>  # explicit package root
 *
 * A package without `src/` (an installed copy, a fixture) is left untouched:
 * there is nothing to stamp and no source to judge later.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'

/** Where the stamp sits, relative to the package root (inside `lib/`). */
export const STAMP_FILE = '.build-stamp.json'
/** Bumped only when the stamp's meaning changes; readers refuse other schemas. */
const SCHEMA = 1

/**
 * Every regular file under `dir`, as paths relative to `root`, posix
 * separators, sorted by code unit — the same order `walkFiles(...).sort()` in
 * `bundles.ts` produces.
 */
function filesUnder(root, dir) {
  const out = []
  const visit = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const absolute = join(current, entry.name)
      if (entry.isDirectory()) {
        visit(absolute)
        continue
      }
      if (!entry.isFile()) continue
      out.push(relative(root, absolute).split(sep).join('/'))
    }
  }
  visit(dir)
  return out.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

/** Content fingerprint of `src/**`: path + bytes + separator, sha256, 32 hex. */
export function sourceFingerprint(root) {
  const source = join(root, 'src')
  if (!existsSync(source)) return null
  const hash = createHash('sha256')
  for (const label of filesUnder(root, source)) {
    hash.update(label)
    hash.update('\0')
    hash.update(readFileSync(join(root, label)))
    hash.update('\0')
  }
  return `sha256:${hash.digest('hex').slice(0, 32)}`
}

function main() {
  const root = process.argv[2] === undefined ? process.cwd() : resolve(process.argv[2])
  const sourceHash = sourceFingerprint(root)
  if (sourceHash === null) return // installed copy: no src/, nothing to record
  const lib = join(root, 'lib')
  if (!existsSync(lib)) mkdirSync(lib, { recursive: true })
  const stamp = { schema: SCHEMA, sourceHash }
  writeFileSync(join(lib, STAMP_FILE), JSON.stringify(stamp, null, 2) + '\n')
  process.stdout.write(`stamp ${root}: ${sourceHash}\n`)
}

// Only run when executed, not when imported by a test.
if (process.argv[1] !== undefined && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  main()
}
