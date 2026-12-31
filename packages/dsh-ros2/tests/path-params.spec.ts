import { mkdtempSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { resolveWorkingDirectory } from 'dsh-ros2-common'

/**
 * Composition invariant for explicit path parameters (round 42, §46.10 #8).
 *
 * Round 41 made every explicit path input resolve ONCE: expand a leading `~`
 * (only `~` / `~/…`), then `path.resolve` against the plugin process's cwd —
 * so the approval prompt, the child argv and the returned value all name the
 * same absolute file, and `~/x` is never a literal directory called `~`.
 *
 * That fix was a set of per-tool edits with per-tool tests. Nothing made the
 * RULE structural: the next `path` / `dir` / `out` parameter a tool grows can
 * bypass `resolveInputPath` and every existing test stays green. This file is
 * that structural half: it drives EVERY explicit path parameter through its
 * tool with a `~/dsh-r42-…` sentinel and asserts that what reaches the child,
 * the approval prompt, the GUI spawner or the vision provider is
 *
 *   - the `~`-expanded ABSOLUTE path (one string, not a relative one), and
 *   - never a literal `~/…` / `<cwd>/~/…` (the pre-round-41 shape).
 *
 * It is falsifiable in the direction that matters: reverting any single
 * `resolveInputPath` call to its raw parameter turns its row red (the round-41
 * falsification log does exactly that per package).
 *
 * `packages/dsh-ros2` is the aggregate, so importing every bundle's BUILT
 * `lib/tools.js` from here is the same surface the running plugin exposes —
 * the tool factories are not part of a package's public exports map.
 */

type Bundle = 'core' | 'moveit' | 'profile' | 'safety' | 'vision'

/** Only these two resolve the path AFTER the approval prompt (helper argv). */
type ApprovalMode = 'deny' | 'allow'

interface PathParamCase {
  pkg: Bundle
  tool: string
  param: string
  /** Required params besides the path one; `sentinel` replaces `param`. */
  args: (sentinel: string) => Record<string, unknown>
  suffix?: string
  approval?: ApprovalMode
}

/**
 * Every explicit filesystem path parameter of the 81 tools.
 *
 * Known exceptions, both deliberate and documented in `docs/safety.md` §4
 * (round 41):
 *  - `ros2_rosdep_check/install {paths}` keeps `cwd`-relative semantics (it is
 *    the workspace-relative path list rosdep itself expects; the prompt names
 *    the resolved `cwd`). It is a multi-path string, so `~` expansion would
 *    need a separator rule first.
 *  - `cwd` parameters are resolved by the RUN SEAM (`resolveWorkingDirectory`
 *    in `runCommand`), not by the tool — modelled below by wrapping the stub
 *    exactly as `makeRun` does. Tools that ALSO show the cwd in a prompt
 *    (`ros2_colcon_build`, `ros2_bag_record`, `ros2_launch`, …) are included.
 *  - `moveit_move {frame}` is a TF frame ("ee" | "world"); `ros2_tf_echo
 *    {source, target}` are frame ids; `ros2_topic_echo {field}` is a YAML path.
 *    None of those is a filesystem path.
 */
const CASES: readonly PathParamCase[] = [
  // ── core ────────────────────────────────────────────────────────────────
  { pkg: 'core', tool: 'ros2_bag_info', param: 'path', args: (v) => ({ path: v }) },
  { pkg: 'core', tool: 'ros2_bag_play', param: 'path', args: (v) => ({ path: v }) },
  { pkg: 'core', tool: 'ros2_bag_record', param: 'output', args: (v) => ({ topics: '/a', output: v }) },
  { pkg: 'core', tool: 'ros2_bag_record', param: 'cwd', args: (v) => ({ topics: '/a', cwd: v }) },
  { pkg: 'core', tool: 'ros2_colcon_build', param: 'cwd', args: (v) => ({ cwd: v }) },
  { pkg: 'core', tool: 'ros2_colcon_list', param: 'cwd', args: (v) => ({ cwd: v }) },
  { pkg: 'core', tool: 'ros2_gui_observe', param: 'output', args: (v) => ({ output: v + '.png' }), suffix: '.png' },
  { pkg: 'core', tool: 'ros2_gui_start', param: 'configFile', args: (v) => ({ configFile: v }) },
  { pkg: 'core', tool: 'ros2_install', param: 'installer', args: (v) => ({ action: 'start', installer: v + '.sh' }), suffix: '.sh' },
  { pkg: 'core', tool: 'ros2_interface_create', param: 'outputRoot', args: (v) => ({ package: 'p', kind: 'msg', name: 'N', fields: 'bool a', outputRoot: v }) },
  { pkg: 'core', tool: 'ros2_launch', param: 'cwd', args: (v) => ({ package: 'p', launch: 'l.launch.py', cwd: v }) },
  { pkg: 'core', tool: 'ros2_rosdep_check', param: 'cwd', args: (v) => ({ cwd: v }) },
  { pkg: 'core', tool: 'ros2_rosdep_install', param: 'cwd', args: (v) => ({ cwd: v }) },
  { pkg: 'core', tool: 'ros2_screenshot', param: 'output', args: (v) => ({ output: v + '.png' }), suffix: '.png' },
  { pkg: 'core', tool: 'ros2_workspace', param: 'path', args: (v) => ({ action: 'use', path: v }) },
  // ── moveit ──────────────────────────────────────────────────────────────
  { pkg: 'moveit', tool: 'motion_validate', param: 'trajectory', args: (v) => ({ trajectory: v }) },
  { pkg: 'moveit', tool: 'moveit_discover', param: 'srdf', args: (v) => ({ srdf: v }) },
  { pkg: 'moveit', tool: 'moveit_status', param: 'srdf', args: (v) => ({ srdf: v }) },
  { pkg: 'moveit', tool: 'moveit_move', param: 'srdf', args: (v) => ({ mode: 'joint_abs', group: 'g', joints: 'a:=0', srdf: v }) },
  { pkg: 'moveit', tool: 'moveit_move', param: 'trajectory', args: (v) => ({ mode: 'trajectory', group: 'g', trajectory: v }) },
  // `srdf` is needed to get past resolveSrdf() and reach the trajectoryOut gate.
  { pkg: 'moveit', tool: 'moveit_move', param: 'trajectoryOut', suffix: '.json', args: (v) => ({ mode: 'joint_abs', group: 'g', joints: 'a:=0', srdf: '/nonexistent/r42.srdf', planOnly: true, trajectoryOut: v + '.json' }) },
  // ── profile ─────────────────────────────────────────────────────────────
  { pkg: 'profile', tool: 'robot_load', param: 'dir', args: (v) => ({ name: 'x', dir: v }) },
  { pkg: 'profile', tool: 'robot_register', param: 'dir', args: (v) => ({ name: 'r42probe', dir: v }) },
  { pkg: 'profile', tool: 'robot_register', param: 'urdf', args: (v) => ({ name: 'r42probe', urdf: v, startSafety: false }), approval: 'allow' },
  { pkg: 'profile', tool: 'robot_register', param: 'srdf', args: (v) => ({ name: 'r42probe', srdf: v, startSafety: false }), approval: 'allow' },
  { pkg: 'profile', tool: 'ros2_zero_pose_semantics', param: 'out', args: (v) => ({ action: 'confirm', arm: 'a', elbow: 'e', palm: 'p', out: v }) },
  { pkg: 'profile', tool: 'ros2_zero_pose_semantics', param: 'urdf', args: (v) => ({ action: 'analyze', urdf: v }), approval: 'allow' },
  // ── safety ──────────────────────────────────────────────────────────────
  { pkg: 'safety', tool: 'robot_safety_arbitrate', param: 'frame', args: (v) => ({ frame: v }) },
  { pkg: 'safety', tool: 'robot_safety_start', param: 'profile', args: (v) => ({ robot: 'x', profile: v }) },
  // ── vision ──────────────────────────────────────────────────────────────
  { pkg: 'vision', tool: 'ros2_vision_describe', param: 'imagePath', args: (v) => ({ imagePath: v }) },
  { pkg: 'vision', tool: 'ros2_vlm_analyze', param: 'imagePath', args: (v) => ({ imagePath: v }) },
  { pkg: 'vision', tool: 'ros2_image_snapshot', param: 'output', args: (v) => ({ output: v + '.jpg' }), suffix: '.jpg' },
]

/** `~/dsh-r42-…` sentinel root; flat under home so its parent always exists. */
const SENTINEL_ROOT = 'dsh-r42-'
const sentinelFor = (key: string, suffix = ''): string => `~/${SENTINEL_ROOT}${key}${suffix}`
const expectedFor = (key: string, suffix = '', home = homedir()): string => path.join(home, `${SENTINEL_ROOT}${key}${suffix}`)

interface Observation {
  run: Array<{ bin: string; args: string[]; cwd?: string }>
  prompts: string[]
  gui: Array<{ bin: string; args: string[] }>
  provider: string[]
}

/**
 * Stub deps that observe instead of doing.
 *
 * `approval` records the prompt and DENIES by default: every state-changing
 * path is resolved before its prompt (that is the point of the prompt), and a
 * denial means no child is ever spawned for real. The two `approval: 'allow'`
 * rows (paths resolved after the prompt) are still safe: their helpers go
 * through the stubbed `run`, which records argv and fails.
 */
function makeDeps(mode: ApprovalMode, captureDir: string): { deps: Record<string, unknown>; observed: Observation } {
  const observed: Observation = { run: [], prompts: [], gui: [], provider: [] }
  const run = async (bin: string, args: string[], opts?: { cwd?: string }) => {
    // Model the run seam (makeRun → resolveWorkingDirectory): a `cwd` handed to
    // `deps.run` is the ONE place a cwd parameter is expanded/resolved.
    const cwd = opts && 'cwd' in opts ? resolveWorkingDirectory(opts.cwd, undefined) : undefined
    observed.run.push({ bin, args: [...args], ...(cwd ? { cwd } : {}) })
    return { ok: false, command: `${bin} ${args.join(' ')}`, stdout: '', stderr: '', exitCode: 1, timedOut: false, durationMs: 1, error: 'stub' }
  }
  const approval = async (req: { reason: string }) => {
    observed.prompts.push(req.reason)
    return mode === 'allow' ? 'allowed-once' : 'denied'
  }
  const jobs = { start: () => 'job-1', list: () => [], get: () => undefined }
  const gui = {
    captureDir,
    start: async (spec: { bin: string; args: string[] }) => {
      observed.gui.push({ bin: spec.bin, args: [...spec.args] })
      return { ok: false, error: 'stub' }
    },
    list: () => [],
    capture: async () => ({ ok: false, error: 'stub' }),
  }
  const vision = {
    describe: async (imagePath: string) => {
      observed.provider.push(imagePath)
      return 'stub description'
    },
  }
  return { deps: { run, approval, jobs, gui, vision }, observed }
}

type ToolLike = { name: string; execute: (args: unknown, exec: unknown) => Promise<unknown> }
type Factory = (deps: Record<string, unknown>) => ToolLike[]

const factories = new Map<Bundle, Factory>()
async function factoryFor(bundle: Bundle): Promise<Factory> {
  const cached = factories.get(bundle)
  if (cached) return cached
  // Built lib: `pnpm run test` builds first, and this mirrors what the running
  // plugin loads. A variable specifier keeps tsc/vite from trying to type-check
  // a path that is not part of this package's exports map.
  const url = new URL(`../../${bundle}/lib/tools.js`, import.meta.url).href
  const mod = await import(/* @vite-ignore */ url) as { createRos2Tools: Factory }
  factories.set(bundle, mod.createRos2Tools)
  return mod.createRos2Tools
}

/** Everything the invocation made visible to a human / a child / a provider. */
function observedText(observed: Observation, result: unknown): string {
  const parts: string[] = []
  for (const call of observed.run) parts.push(call.bin, ...call.args, call.cwd ?? '')
  parts.push(...observed.prompts)
  for (const call of observed.gui) parts.push(call.bin, ...call.args)
  parts.push(...observed.provider)
  parts.push(JSON.stringify(result ?? null))
  return parts.filter((p): p is string => typeof p === 'string').join('\n')
}

// A private TMPDIR so the tools' runtime directories ($TMPDIR/dsh-ros2,
// $TMPDIR/dsh-ros2-moveit) never touch the shared /tmp — the round-31 lesson
// about one test cleaning up what another is using.
let tmp: string
let home: string
const savedEnv: Record<string, string | undefined> = {}

beforeAll(() => {
  tmp = mkdtempSync(path.join(tmpdir(), 'dsh-r42-path-params-'))
  home = mkdtempSync(path.join(tmp, 'home-'))
  for (const k of ['TMPDIR', 'HOME']) savedEnv[k] = process.env[k]
  process.env.TMPDIR = tmp
  process.env.HOME = home
})

afterAll(() => {
  for (const [k, v] of Object.entries(savedEnv)) {
    if (v === undefined) delete process.env[k]
    else process.env[k] = v
  }
  rmSync(tmp, { recursive: true, force: true })
})

describe('every explicit path parameter resolves once and expands ~', () => {
  // The scan must actually find the parameters it claims to cover: a renamed
  // tool or a renamed parameter would otherwise shrink this file silently.
  it('covers all 32 explicit path parameters of the 81 tools', () => {
    expect(CASES.length).toBe(32)
    const keys = CASES.map((c) => `${c.pkg}/${c.tool}.${c.param}`)
    expect(new Set(keys).size, 'duplicate case').toBe(keys.length)
  })

  it.each(CASES.map((c) => [`${c.pkg}/${c.tool}.${c.param}`, c] as const))('%s', async (key, c) => {
    const factory = await factoryFor(c.pkg)
    const { deps, observed } = makeDeps(c.approval ?? 'deny', path.join(tmp, 'capture'))
    const tool = factory(deps).find((t) => t.name === c.tool)
    expect(tool, `${c.tool} is registered by ${c.pkg}`).toBeDefined()
    if (!tool) return

    const shortKey = `${c.pkg}-${c.tool}-${c.param}`
    const sentinel = sentinelFor(shortKey, c.suffix ?? '')
    const expected = expectedFor(shortKey, c.suffix ?? '', home)
    const result = await tool.execute(c.args(sentinel), { agent: { id: 'path-params-test' } })
    const text = observedText(observed, result)

    // What reached the child / prompt / spawner / provider is the expanded
    // ABSOLUTE path — the same one string everywhere (round 41).
    expect(text, `${key}: the resolved absolute path must reach the child/prompt/provider`).toContain(expected)
    // …and never the literal-tilde shape (`~/x` or `<cwd>/~/x`) that round 41
    // removed: it names a different file than the caller meant.
    expect(text, `${key}: a literal "~/…" leaked into the observable path`).not.toContain(`~/${SENTINEL_ROOT}`)
    expect(text, `${key}: a literal "~" path segment leaked`).not.toContain(`${path.sep}~${path.sep}`)
  })

  it('a bare ~ expands to the home directory', async () => {
    const factory = await factoryFor('core')
    const { deps, observed } = makeDeps('deny', path.join(tmp, 'capture'))
    const tool = factory(deps).find((t) => t.name === 'ros2_bag_info')
    if (!tool) throw new Error('ros2_bag_info not registered')
    await tool.execute({ path: '~' }, { agent: { id: 'path-params-test' } })
    const call = observed.run[0]
    expect(call?.args.at(-1)).toBe(home)
  })

  // Guard the guard: the harness must be able to SEE a leak. If `resolveInputPath`
  // silently became the identity, the sentinel would arrive raw and the rows
  // above would fail — this pins that the sentinel IS a tilde form, that its
  // expectation is absolute, and that `os.homedir()` really follows the HOME
  // this file points at (otherwise the rows would "pass" against a stale base).
  it('the sentinel is a tilde form, its expectation is absolute, and ~ means this test home', () => {
    const s = sentinelFor('k', '.png')
    expect(s.startsWith('~/')).toBe(true)
    const expected = expectedFor('k', '.png', home)
    expect(path.isAbsolute(expected)).toBe(true)
    expect(expected.startsWith(home)).toBe(true)
    expect(homedir()).toBe(home)
  })
})
