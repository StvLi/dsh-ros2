import { execFile, spawn, type ExecFileOptions } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { accessSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { expandShellWord, parseSourceWord, resolveSourcePath } from './shellword.js'
import { resolveInputPath } from './paths.js'
import { ensurePrivateRuntimeDir, isUnderTempRoot } from './runtime-dir.js'
import { ingressWarning, newIngressReport, sanitizeText, type IngressReport } from './ingress.js'
import { noteEnvObservation } from './env-notes.js'

export interface RosResult {
  ok: boolean
  /** Display form of the command that ran. */
  command: string
  stdout: string
  stderr: string
  /** Exit code when the process terminated normally, otherwise null. */
  exitCode: number | null
  timedOut: boolean
  durationMs: number
  error?: string
  /** Whether the environment (ros setup) resolved cleanly (P1 error contract). */
  sourceOk?: boolean
  /** Human-readable environment diagnostics (missing paths, fallback used). */
  envNote?: string
}

export interface RunOptions {
  timeoutMs?: number
  cwd?: string
  rosLogDir?: string
  rosSetup?: string
  /** Workspace root used for the `workspaceRoot/install/setup.bash` fallback. */
  workspaceRoot?: string
  env?: Record<string, string>
}

/**
 * The environment one child process is about to receive, after the ROS_LOG_DIR
 * judgement. Produced by `prepareChildEnv()` and required by the job seam, so a
 * caller cannot hand a child the raw configured value.
 */
export interface PreparedChildEnv {
  env: Record<string, string>
  /** One-shot note (tightened / refused / fallback used), if the judgement spoke. */
  note?: string
}

const DEFAULT_TIMEOUT_MS = 15000
const MAX_BUFFER = 16 * 1024 * 1024

function execFileP(bin: string, args: string[], options: ExecFileOptions): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    execFile(bin, args, options, (error, stdout, stderr) => {
      const toText = (value: string | Buffer): string => (typeof value === 'string' ? value : value.toString('utf8'))
      if (error) {
        const e = error as NodeJS.ErrnoException & { stdout?: string | Buffer; stderr?: string | Buffer }
        e.stdout = toText(stdout)
        e.stderr = toText(stderr)
        reject(error)
        return
      }
      resolve({ stdout: toText(stdout), stderr: toText(stderr) })
    })
  })
}

/**
 * POSIX single-quote escape for embedding one argument into a shell string.
 * Wraps the value in single quotes and escapes embedded single quotes; the
 * result is a single, safe shell word (no metacharacter can break out).
 * Exported so callers that build a `source <path> && ` prefix from user
 * input (e.g. the `ros2_workspace use <path>` tool) can quote the path.
 */
export function shq(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`
}

/**
 * The `safety_monitor` argv for a robot profile.
 *
 * Shared by `robot_register` (auto-start) and `robot_safety_start`, so both
 * name the profile identically. `profilePath` derives from user/agent input
 * (explicit `--profile`, or the path written by `robot_register`), and it is
 * returned as ONE argv element — never as a pre-joined shell string.
 *
 * Round 32: this used to be `buildSafetyMonitorCommand(): string`, and the only
 * thing between a hostile profile path and `bash -lc` was this function
 * remembering to call `shq()`. CodeQL read the exported `spawnRosShellJob()`
 * parameter straight into `bash -lc` and reported
 * `js/shell-command-constructed-from-input` on `joinSetupPrefix` (medium): the
 * quoting criterion lived in the CALLER, which is exactly the shape round 31
 * named ("the criterion hangs on one function while three paths spawn
 * children"). Returning argv moves the quoting into `renderCommand()`, where
 * every caller — present and future — gets it without having to remember.
 */
export function buildSafetyMonitorArgv(profilePath: string): string[] {
  return ['run', 'dsh_ros2_safety', 'safety_monitor', '--profile', profilePath]
}

// ── session-scoped workspace override + ros setup fallback chain ──────────
// "装好即用、用错自纠、切环境不重启": a mutable per-session override (set by the
// ros2_workspace tool) beats the configured rosSetup; an empty/missing setup
// falls back through workspaceRoot/install/setup.bash -> /opt/ros/<distro>/setup.bash
// -> no source; failures carry actionable diagnostics (sourceOk / envNote).

let sessionRosSetup: string | null = null

/** Set/clear the session-level ros setup prefix (ros2_workspace use/reset). */
export function setSessionRosSetup(prefix: string | null): void {
  sessionRosSetup = prefix
}

/** Current session-level ros setup prefix (null = not overridden). */
export function getSessionRosSetup(): string | null {
  return sessionRosSetup
}

/**
 * Extract the source path from ONE `&&`-separated segment of a shell prefix
 * (`source <path>`), where <path> may be bare, single-quoted (shq), or
 * double-quoted. Returns the word's text with the outer quotes removed — the
 * path as WRITTEN, which is what a report should quote back to the operator.
 *
 * This is the display/prefixed form, NOT a filesystem path: word splitting and
 * quoting rules live in `shellword.ts`, and `~/ws` or `$HOME/ws` name real
 * directories that this text does not. Expand with `expandShellWord` before
 * touching the filesystem.
 */
function extractSourcePath(prefix: string): string | undefined {
  return parseSourceWord(prefix)?.text
}

/** First existing candidate for `/opt/ros/<distro>/setup.bash`. */
function globFirstRosSetup(): string | null {
  try {
    const entries = readdirSync('/opt/ros').sort()
    for (const e of entries) {
      const cand = path.join('/opt/ros', e, 'setup.bash')
      if (existsSync(cand)) return cand
    }
  } catch {
    /* /opt/ros missing */
  }
  return null
}

/**
 * Auto-detect: workspaceRoot/install/setup.bash, then /opt/ros/<distro>/setup.bash.
 *
 * Returns a PATH, not a shell fragment. Every caller that splices it into a
 * `source <path> && ` prefix must run it through `shq()`: `workspaceRoot` comes
 * from configuration, and an unquoted path containing a space or a shell
 * metacharacter would otherwise be interpolated straight into the `bash -lc`
 * string that prefix is prepended to. The `ros2_workspace use` path already
 * quotes for exactly this reason — the two disagreed until CodeQL's
 * `js/shell-command-constructed-from-input` pointed at this one.
 */
function autoDetectSetup(opts: RunOptions): string | null {
  if (opts.workspaceRoot) {
    const cand = path.join(opts.workspaceRoot, 'install', 'setup.bash')
    if (existsSync(cand)) return cand
  }
  return globFirstRosSetup()
}

export interface SetupResolution {
  /** Final shell prefix ('' = no source). */
  prefix: string
  /** The source path used, if any. */
  sourcePath: string | null
  /** Whether an explicit rosSetup/session override was configured. */
  explicit: boolean
  /** The auto-detected path that would work (when the explicit one is wrong). */
  autoCandidate: string | null
  /** Human note (fallback used / misconfiguration) — becomes envNote on errors. */
  note: string
  /** Configured `source` paths that do not exist on disk ([] = healthy). */
  missingSources: string[]
}

/**
 * Split `source A && source B && ` into its `&&`-separated segments, keeping
 * each segment's text verbatim so a rebuild cannot change its quoting. A
 * trailing `&&` only produces an empty last part, which is a separator.
 */
function splitSourceChain(prefix: string): string[] {
  const parts = prefix.split('&&')
  if (parts.length > 1 && parts[parts.length - 1]!.trim() === '') parts.pop()
  return parts
}

/**
 * Every `source` path of a setup chain, in order, resolved for the filesystem
 * (`~/ws` and `$HOME/ws` expand to real directories).
 *
 * A chain may name more than one workspace (`source A && source B && `), so a
 * caller that needs the workspaces behind the prefix has to read all of them —
 * `extractSourcePath` is deliberately the single-path helper. Segments that
 * carry no `source` (e.g. `export FOO=1`) contribute nothing. Consumers stat
 * these paths, so they must be expanded: the raw `~/…` form would answer
 * "not built" for a workspace that is.
 */
export function setupSourcePaths(prefix: string): string[] {
  const paths: string[] = []
  for (const segment of splitSourceChain(prefix)) {
    const resolved = resolveSourcePath(segment)
    if (resolved) paths.push(resolved.path)
  }
  return paths
}

/**
 * Resolve the effective setup prefix (session override -> config -> auto).
 *
 * EVERY `source` segment is existence-checked, not just the first one: a chain
 * whose tail points at a since-deleted workspace makes each call fail on the
 * tail while the head still looks healthy, so a first-segment-only check
 * reported a healthy explicit setup and left the failure to stderr. When a
 * segment is missing it is dropped and the remaining ones are kept — the chain
 * was written to build *this* environment, so replacing it wholesale with an
 * auto-detected setup would quietly source something else. If nothing usable
 * remains, the original auto-detect fallback applies.
 *
 * The check runs against the SHELL's reading of the word, not its raw text
 * (`~/ws` and `$HOME/ws` are expanded; see `shellword.ts`), because a raw
 * comparison calls a healthy `~/ws` missing — and then swaps the environment
 * for an auto-detected one, the very outcome this function exists to avoid.
 * A word that cannot be resolved (`~user`, unset variable, `$(…)`) is kept and
 * left to the shell: dropping it would be a guess.
 */
export function resolveSetup(opts: RunOptions): SetupResolution {
  const explicit = sessionRosSetup ?? opts.rosSetup ?? ''
  if (explicit) {
    const missingSources: string[] = []
    const healthy: string[] = []
    for (const segment of splitSourceChain(explicit)) {
      const word = parseSourceWord(segment)
      if (!word) {
        // No `source` at all (e.g. `export FOO=1`): no path to check.
        healthy.push(segment)
        continue
      }
      const resolved = expandShellWord(word)
      if (!resolved.verified || existsSync(resolved.path)) healthy.push(segment)
      else missingSources.push(word.text)
    }
    if (missingSources.length === 0) {
      return {
        prefix: explicit,
        sourcePath: extractSourcePath(explicit) ?? null,
        explicit: true,
        autoCandidate: null,
        note: '',
        missingSources,
      }
    }
    const kept = healthy.map((segment) => segment.trim()).filter((segment) => segment.length > 0)
    if (kept.length === 0) {
      // explicit source path(s) all wrong: report + auto-correct via the chain
      const auto = autoDetectSetup(opts)
      return {
        prefix: auto ? `source ${shq(auto)} && ` : '',
        sourcePath: auto ?? null,
        explicit: true,
        autoCandidate: auto ?? null,
        note: `配置的 rosSetup source 路径不存在：${missingSources.join('、')}；已自动回退${auto ? `到 ${auto}` : '（无可用 setup，直接调用 ros2，依赖宿主 PATH）'}。建议修正配置。`,
        missingSources,
      }
    }
    const prefix = `${kept.join(' && ')} && `
    // `sourcePath` stays "the first source that will actually run": segments
    // may precede it (e.g. `export …`), so read it off the rebuilt prefix.
    const first = extractSourcePath(prefix)
    return {
      prefix,
      sourcePath: first ?? null,
      explicit: true,
      autoCandidate: null,
      note: `配置的 rosSetup 链中有 source 路径不存在：${missingSources.join('、')}；已剔除该段，改用其余 ${kept.length} 段（首个 source：${first ?? kept[0]!}）。建议修正配置。`,
      missingSources,
    }
  }
  const auto = autoDetectSetup(opts)
  return {
    prefix: auto ? `source ${shq(auto)} && ` : '',
    sourcePath: auto ?? null,
    explicit: false,
    autoCandidate: auto ?? null,
    note: auto ? '' : '未检测到 ros setup（直接调用 ros2，依赖宿主 PATH；可用 ros2_env_check 诊断）',
    missingSources: [],
  }
}

/**
 * What a command NAME may consist of.
 *
 * `renderCommand` puts the name in the FIRST position of a `bash -lc` string,
 * where no quoting is applied (quoting it would turn every reported command
 * into `'ros2' 'topic' 'echo' '…'`, which is faithful but unreadable — and the
 * reported command is operator-facing). The arguments are `shq()`-quoted; the
 * name is validated instead, because a binary name is never supposed to contain
 * shell syntax in the first place. Every call site passes a literal
 * (`ros2` / `python3` / `bash` / `rosdep`), so this rejects a contract
 * violation rather than a legitimate use.
 */
const COMMAND_NAME = /^[A-Za-z0-9_./:@+,-]+$/

/**
 * Validate a command name for the first position of a shell command.
 *
 * Round 32: `renderCommand` quoted every argument but interpolated `bin` raw,
 * so `spawnRosJob('payload; rm -rf ~', …)` — an exported library API — would
 * have reached `bash -lc` as syntax. No caller does that today; the guard is
 * here so no future one can, and so the asymmetry is impossible to reintroduce
 * silently.
 */
export function assertCommandName(bin: string): string {
  if (!COMMAND_NAME.test(bin)) {
    throw new Error(
      `INVALID_COMMAND_NAME: ${JSON.stringify(bin)} — a command name may only contain ` +
        `[A-Za-z0-9_./:@+,-]. It is interpolated unquoted into the first word of a ` +
        `\`bash -lc\` string, so shell syntax here is command injection, not a path.`,
    )
  }
  return bin
}

/** Display form of a command: the binary plus its single-quoted arguments. */
export function renderCommand(bin: string, args: string[]): string {
  return `${assertCommandName(bin)} ${args.map(shq).join(' ')}`
}

/**
 * Join a resolved `source … && ` prefix with a command.
 *
 * A configured prefix may end at `&&` with no trailing space — the live
 * deployment's did. The shell reads `&&ros2` exactly like `&& ros2`, but the
 * command echoed by every failure message did not: it read as a malformed
 * command (`… &&ros2 'node' 'list'`) and cost a reader time while diagnosing an
 * unrelated breakage. Separating them where the shell string is built keeps the
 * reported prefix faithful to the configuration; one helper for the foreground
 * and background seams keeps them from disagreeing.
 */
function joinSetupPrefix(prefix: string, command: string): string {
  if (!prefix) return command
  return /\s$/.test(prefix) ? `${prefix}${command}` : `${prefix} ${command}`
}

/**
 * Build the environment for one child process, judging a configured
 * `ROS_LOG_DIR` on the way (round 28/29: a fixed name inside a 1777 temp root
 * can be pre-created by another local user, who then owns the logs written
 * there and can pre-plant the names those processes create).
 *
 * Every surface that spawns a child uses this — the foreground run seam and the
 * background job seam — because the alternative is one function carrying the
 * criterion while another hands over the raw configured value. That is exactly
 * what happened: `runCommand` judged it, `spawnJob` (colcon build, `ros2
 * launch`, `ros2 run --background`, the safety monitor) passed only
 * `process.env`, and the GUI spawner passed `config.rosLogDir` verbatim.
 */
export async function prepareChildEnv(
  opts: { rosLogDir?: string; env?: Record<string, string> } = {},
): Promise<PreparedChildEnv> {
  const env = {
    ...process.env,
    ...(opts.rosLogDir ? { ROS_LOG_DIR: opts.rosLogDir } : {}),
    ...opts.env,
  } as Record<string, string>
  const note = await ensureWritableRosLogDir(env)
  return note === undefined ? { env } : { env, note }
}

/**
 * Run a CLI command (default binary `ros2`) and normalize the outcome.
 * Non-zero exits and timeouts are reported as `ok: false` — the caller decides
 * whether they are findings or failures.
 */
export async function runCommand(bin: string, args: string[], opts: RunOptions = {}): Promise<RosResult> {
  const startedAt = Date.now()
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const cwd = opts.cwd
  const command = renderCommand(bin, args)
  const { env, note: logDirNote } = await prepareChildEnv({
    ...(opts.rosLogDir !== undefined ? { rosLogDir: opts.rosLogDir } : {}),
    ...(opts.env !== undefined ? { env: opts.env } : {}),
  })
  const baseOptions: ExecFileOptions = {
    timeout: timeoutMs,
    killSignal: 'SIGKILL',
    maxBuffer: MAX_BUFFER,
    cwd,
    env,
  }
  const setup = resolveSetup(opts)
  const cmd = joinSetupPrefix(setup.prefix, command)
  // A judged/rewritten ROS_LOG_DIR is a diagnostic about the environment, so it
  // rides the same `envNote` channel a missing source does — visible in the
  // result instead of silently replacing what the operator configured.
  const envNote = [setup.note, logDirNote].filter((n): n is string => typeof n === 'string' && n.length > 0).join('\n')
  try {
    const { stdout, stderr } = setup.prefix
      ? await execFileP('bash', ['-lc', cmd], baseOptions)
      : await execFileP(bin, args, baseOptions)
    // Report the observation to the running tool, not only to the failure path.
    // Before round 30 a rewritten/refused ROS_LOG_DIR was invisible on every
    // SUCCESSFUL call: nothing read `res.envNote` (the L1 adapter dropped it and
    // the hand-written tools never looked). The tool factory folds whatever is
    // reported here into `warnings`, so the sentence lands next to a result that
    // worked — which is exactly when an operator needs to know the environment
    // was rewritten underneath it.
    if (envNote) noteEnvObservation(`[env] ${envNote}`)
    return {
      ok: true, command, stdout, stderr, exitCode: 0, timedOut: false, durationMs: Date.now() - startedAt,
      sourceOk: true,
      ...(envNote ? { envNote: `[env] ${envNote}` } : {}),
    }
  } catch (error) {
    const e = error as NodeJS.ErrnoException & { stdout?: string; stderr?: string; killed?: boolean; signal?: string }
    const timedOut = e.killed === true || e.signal === 'SIGKILL'
    const exitCode = typeof e.code === 'number' ? e.code : null
    // These two are read from the PLUGIN process, never from the child that just
    // failed: the setup chain is prepended inside the child's `bash -lc`, so
    // unless the operator exported them into the harness's own environment they
    // are empty here — and empty is then the NORMAL reading, not a finding.
    // Round 34 measured them permanently empty; round 35 relabelled the line,
    // because a diagnostic that calls itself "宿主环境" while describing the
    // plugin process sends the next reader looking in the wrong place (it did
    // exactly that for one round).
    const pluginEnv = `AMENT_PREFIX_PATH=${process.env.AMENT_PREFIX_PATH ?? ''} COLCON_PREFIX_PATH=${process.env.COLCON_PREFIX_PATH ?? ''}`
    const diag = [
      envNote ? `[env] ${envNote}` : '',
      setup.explicit && !setup.sourcePath ? '[env] 未检测到 source 路径（rosSetup 不含 source 或非标准格式）' : '',
      timedOut ? '' : `[env] 插件进程环境（不是子进程；setup 链只在子进程里生效，故此处为空属正常）：${pluginEnv}`,
    ].filter(Boolean).join('\n')
    const message = [
      timedOut ? `timed out after ${timeoutMs}ms` : e.message,
      diag ? `\n${diag}` : '',
    ].join('')
    return {
      ok: false,
      command,
      stdout: e.stdout ?? '',
      stderr: e.stderr ?? '',
      exitCode,
      timedOut,
      durationMs: Date.now() - startedAt,
      error: message,
      sourceOk: setup.explicit && !setup.sourcePath ? false : setup.prefix ? true : undefined,
      ...(diag ? { envNote: diag } : {}),
    }
  }
}

/** Convenience for `ros2 ...` subcommands. */
export function runRos2(args: string[], opts: RunOptions = {}): Promise<RosResult> {
  return runCommand('ros2', args, opts)
}

// ── writable ROS log dir fallback ──────────────────────────────────────
// ROS2 Python CLIs (topic echo/pub, ros2 run) abort at startup when
// ~/.ros/log is not writable. When no explicit ROS_LOG_DIR is configured,
// probe once and transparently fall back to a writable per-user dir so the
// plugin works on locked-down/headless hosts out of the box.

let rosLogProbed = false
let rosLogFallback: string | undefined

/**
 * Create the private fallback directory used when `~/.ros/log` cannot be
 * written. Unpredictable and 0700 by construction — see probeRosLogFallback for
 * why a fixed name is not acceptable. Exported so the test can pin that shape
 * without mutating HOME or resetting the module graph.
 */
export function makePrivateRosLogDir(): string | undefined {
  try {
    return mkdtempSync(path.join(tmpdir(), 'ros-log-'))
  } catch {
    return undefined
  }
}

function probeRosLogFallback(): string | undefined {
  if (rosLogProbed) return rosLogFallback
  rosLogProbed = true
  const home = process.env.HOME
  if (home) {
    const target = `${home}/.ros/log`
    try {
      mkdirSync(target, { recursive: true })
      // The probe name must be unguessable even here: `~/.ros/log` is frequently
      // group- or world-readable on shared/CI hosts, and writeFileSync follows
      // symlinks, so a fixed name lets someone else plant `<name>` -> any file
      // this user can write. Same class as the /tmp fixtures closed in round 22.
      const probe = `${target}/.dsh-writable-probe-${process.pid}-${randomUUID()}`
      writeFileSync(probe, 'ok')
      rmSync(probe)
      return undefined // writable — no fallback needed
    } catch {
      // fall through to a private temp dir
    }
  }
  // `mkdtemp`, not `/tmp/ros-log-<uid>`. The uid is guessable, so on a
  // multi-user host any local user can pre-create `/tmp/ros-log-1000` (or a
  // symlink to a directory of their choosing) before this ever runs — and then
  // they own the ROS_LOG_DIR handed to every ros2 process: they can read the
  // logs written there and pre-plant the file names those processes create.
  // mkdtemp gives an unpredictable path, created 0700, owned by this user.
  rosLogFallback = makePrivateRosLogDir()
  if (rosLogFallback !== undefined) {
    // One directory per process — that is the price of an unguessable name — so
    // it has to go when this process ends. Without this, every short-lived CLI
    // or test process leaves an empty directory in the temp root, which is the
    // regression the old reused fixed path was accidentally avoiding.
    const dir = rosLogFallback
    process.once('exit', () => {
      try {
        rmSync(dir, { recursive: true, force: true })
      } catch {
        // best effort: a locked or already-removed directory is not an error
      }
    })
  }
  return rosLogFallback
}

/**
 * Judge a CONFIGURED `ROS_LOG_DIR` by the same rule this file uses for the
 * directory it creates itself (round 28).
 *
 * The fallback above goes to `mkdtemp` 0700 and explains why a fixed name in a
 * 1777 directory is not acceptable: another local user can create that path
 * first, read the logs written into it, and pre-plant the file names the ROS
 * processes will create. A path handed to us by configuration was never judged
 * — the documented advice was `rosLogDir: /tmp/ros-log`, i.e. exactly the shape
 * the code refuses to create. Measured on the maintenance host: the deployment
 * follows that advice and `/tmp/dsh-ros2-log` was `0775` (group-writable,
 * world-readable).
 *
 * The rule is deliberately narrow: only a path INSIDE the temp root is judged
 * and tightened, because that is where a hostile pre-creation can happen.
 * `~/.ros/log` or an operator directory elsewhere keeps the mode its owner
 * chose — this function must not rewrite an operator's tree.
 */
export async function judgeConfiguredRosLogDir(
  dir: string,
): Promise<{ ok: true; dir: string; note?: string } | { ok: false; code: string; reason: string }> {
  if (!isUnderTempRoot(dir)) return { ok: true, dir }
  const ensured = await ensurePrivateRuntimeDir(dir, { label: 'ROS_LOG_DIR（配置值）' })
  if (!ensured.ok) return { ok: false, code: ensured.code, reason: ensured.reason }
  const note =
    ensured.tightened.length > 0
      ? `配置的 ROS_LOG_DIR ${ensured.path} 位于临时根目录（1777），权限宽于 0700，已收紧（同 private-runtime-dir 判据）`
      : undefined
  return note === undefined ? { ok: true, dir: ensured.path } : { ok: true, dir: ensured.path, note }
}

/**
 * Per-path memo of the judgement AND the identity of the object it judged.
 *
 * The identity half is what makes the memo safe. Remembering only the decision
 * meant the check ran once per process and then stopped: after the first
 * command, the configured path could be replaced by a symlink or widened back to
 * 0775 and nothing re-judged it — while the memo kept replaying the first
 * call's "已收紧" note (round 29 measured exactly that: the note said the
 * directory had just been tightened while `ls -ld` still showed `drwxrwxr-x`).
 * One `lstat` per command buys the re-check.
 */
interface JudgedLogDir {
  /** dev:ino:mode:kind of the object the decision was made against. */
  identity: string
  /** Where ROS_LOG_DIR ends up; `null` = remove it from the child environment. */
  dir: string | null
  /** The note describes one event, so it is shown once — not replayed forever. */
  notified: boolean
  note?: string
}
const judgedLogDirs = new Map<string, JudgedLogDir>()

/** Cheap identity of whatever sits at `p` (absent/unreadable are distinct). */
function identityOf(p: string): string {
  try {
    const st = lstatSync(p)
    const kind = st.isSymbolicLink() ? 'link' : st.isDirectory() ? 'dir' : 'other'
    return `${st.dev}:${st.ino}:${(st.mode & 0o7777).toString(8)}:${kind}`
  } catch {
    return `absent`
  }
}

/**
 * Set ROS_LOG_DIR in `env` to a writable dir when the default would fail, and
 * make sure a CONFIGURED one passes the private-directory judgement first.
 *
 * Returns an optional human note (tightened / refused) that the caller folds
 * into `envNote`, so a rewritten or discarded configuration is visible in the
 * tool result instead of silently replaced. The note is returned once per
 * judgement — a maintenance round reads it as "this just happened", so replaying
 * it on every command would make it a claim about the present that is false.
 */
export async function ensureWritableRosLogDir(env: Record<string, string>): Promise<string | undefined> {
  const configured = env.ROS_LOG_DIR !== undefined && env.ROS_LOG_DIR !== '' ? env.ROS_LOG_DIR : process.env.ROS_LOG_DIR
  if (configured === undefined || configured === '') {
    const fallback = probeRosLogFallback()
    if (fallback) env.ROS_LOG_DIR = fallback
    return undefined
  }
  const identity = identityOf(configured)
  let judged = judgedLogDirs.get(configured)
  if (judged === undefined || judged.identity !== identity) {
    const outcome = await judgeConfiguredRosLogDir(configured)
    if (outcome.ok) {
      judged = { identity: '', dir: outcome.dir, notified: false, ...(outcome.note ? { note: outcome.note } : {}) }
    } else {
      // Refusal falls back to the private directory rather than failing the
      // command: the operator's intent (a writable log dir) is preserved, and
      // the note says the configured path was not used and why.
      //
      // `null` means "remove the variable", NOT "leave it alone": a fallback is
      // only created when the default `~/.ros/log` is unwritable, so on the
      // ordinary host `probeRosLogFallback()` answers undefined — and leaving
      // the variable untouched handed the REFUSED path to every ros2 process
      // while the note claimed it had been refused. CI caught this in round 29;
      // it is invisible on a host that needs the fallback.
      const fallback = probeRosLogFallback()
      judged = {
        identity: '',
        dir: fallback ?? null,
        notified: false,
        note:
          `已拒绝配置的 ROS_LOG_DIR ${configured}（${outcome.code}: ${outcome.reason}）` +
          (fallback ? `，改用私有临时目录 ${fallback}` : '，已从环境移除（回退到 ROS 默认日志目录）'),
      }
    }
    // Identity is recorded AFTER the judgement: tightening changes the mode, so
    // recording it beforehand would look like "the object changed" on every call.
    judged.identity = identityOf(configured)
    judgedLogDirs.set(configured, judged)
  }
  if (judged.dir === null) delete env.ROS_LOG_DIR
  else if (judged.dir !== '') env.ROS_LOG_DIR = judged.dir
  if (judged.note === undefined || judged.notified) return undefined
  judged.notified = true
  return judged.note
}

/** Keep the last N lines of a stream, bounded. */
export function tailLines(text: string, n = 8): string[] {
  const lines = text.split('\n').map((line) => line.trim()).filter((line) => line.length > 0)
  return lines.slice(-n)
}

/** Background job outcome vocabulary (matches the DSH jobs registry). */
export type JobOutcomeStatus = 'completed' | 'failed' | 'killed'

export interface JobOutcome {
  status: JobOutcomeStatus
  detail?: string
}

/** Producer hooks a `ctx.jobs.start` spec must return. */
export interface JobHooks {
  cancel(): void
  readOutput?(): string
  done: Promise<JobOutcome>
  /**
   * The child's pid, or `undefined` when `spawn` failed (ENOENT and friends).
   * Exposed so a tool can say "started" only about a process that exists —
   * a job that died at spawn used to be reported as `status: 'started'`.
   */
  pid?: number
  /** The shell string actually handed to `bash -lc` (job seam only). */
  command?: string
}

export interface SpawnJobOptions {
  cwd?: string
  env?: Record<string, string>
  outputLimitBytes?: number
}

/**
 * Spawn a long-running CLI process for a background job: bounded captured
 * output, cancel via SIGTERM, settled outcome on close/error.
 *
 * This is the RAW primitive (used by the output-sanitising tests and by the job
 * seam below). Tool code must not call it directly: it takes the binary on the
 * inherited PATH and whatever environment it is handed, which is how every
 * background job ended up outside the run seam (`ros2` absent from PATH, so the
 * child died with ENOENT while the tool said "started"). Use `spawnRosJob()` /
 * `spawnRosShellJob()`.
 */
export function spawnJob(bin: string, args: string[], opts: SpawnJobOptions = {}): JobHooks {
  const child = spawn(bin, args, {
    cwd: opts.cwd,
    env: opts.env ?? process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const limit = opts.outputLimitBytes ?? 8 * 1024 * 1024
  let out = ''
  let err = ''
  let truncated = false
  const append = (chunk: Buffer, target: string): string => {
    if (truncated) return target
    const text = chunk.toString()
    if (target.length + text.length > limit) {
      truncated = true
      return `${target}${text.slice(0, Math.max(0, limit - target.length))}\n[output truncated]`
    }
    return target + text
  }
  child.stdout?.on('data', (chunk: Buffer) => { out = append(chunk, out) })
  child.stderr?.on('data', (chunk: Buffer) => { err = append(chunk, err) })
  const done = new Promise<JobOutcome>((resolve) => {
    child.on('error', (error) => resolve({ status: 'failed', detail: error.message }))
    child.on('close', (code, signal) => {
      if (signal) resolve({ status: 'killed', detail: `signal: ${signal}` })
      else resolve({ status: code === 0 ? 'completed' : 'failed', detail: `exit code: ${code ?? 'unknown'}` })
    })
  })
  return {
    cancel: () => {
      if (!child.killed) child.kill('SIGTERM')
    },    // Job output is the one stream in this plugin that reaches the model WITHOUT
    // passing a tool result: the harness jobs channel shows it directly, so the
    // ingress character rule (which rides the tool factory) never saw it. Round 30
    // measured this on this very host: a background job printing ESC + U+202E put
    // ~70 KiB of raw control and direction-override characters into the
    // conversation, no warning attached.
    //
    // Character rule only — size stays `outputLimitBytes` (8 MiB) here, because a
    // build log is genuinely long and the harness has its own spill limit. The
    // point is that "外部数据进上下文前先剥掉控制/方向字符" now also holds for
    // this channel, and that a stripped reading says so.
    readOutput: () => sanitizeJobOutput(`[stdout]\n${out}\n[stderr]\n${err}`.trim()),
    done,
    // `undefined` here is the one synchronous proof that the child was never
    // created (ENOENT/EACCES are reported on the async 'error' event, but the
    // pid is only assigned on a successful spawn).
    ...(child.pid !== undefined ? { pid: child.pid } : {}),
  }
}

/**
 * The working directory a tool will run in.
 *
 * Round 39: the two run seams disagreed about the default. `makeRun` (the
 * foreground seam) fell back to `workspaceRoot` when a tool omitted `cwd`, while
 * `spawnSeamed` (the background seam) ignored it and inherited the host
 * process's cwd — so `ros2_colcon_build`, `ros2_launch`, `ros2_run --background`
 * and the safety monitor ran somewhere other than the directory the configured
 * `workspaceRoot` names, and the approval prompt said
 * `默认工作目录（插件 workspaceRoot）` while the child started in
 * `process.cwd()` (`/home/stvli/Desktop/harness_ws` on the maintenance host,
 * measured with `ros2_colcon_list` → the host's own `dsh-ros2-v0.15.0/*`
 * packages, not the session workspace).
 *
 * One rule, both seams, and the SAME string the prompt shows: an explicit `cwd`
 * is resolved to an absolute path (so a relative one is the directory the
 * operator can read, not one only the child's cwd knows), otherwise the
 * configured `workspaceRoot`, otherwise this process's cwd.
 */
export function resolveWorkingDirectory(requested: string | undefined, workspaceRoot: string | undefined): string {
  // Round 41: `~/ws` is what an operator writes for the home directory; before
  // this it resolved to `<cwd>/~/ws`, a literal `~` directory. Both the explicit
  // `cwd` and the configured `workspaceRoot` get the same expansion + resolve.
  if (requested !== undefined && requested.length > 0) return resolveInputPath(requested)
  if (workspaceRoot !== undefined && workspaceRoot.length > 0) return resolveInputPath(workspaceRoot)
  return process.cwd()
}

/** Options for the background job seam (`spawnRosJob` / `spawnRosShellJob`). */
export interface RosJobOptions {
  /** REQUIRED: the judged child environment from `prepareChildEnv()`. */
  childEnv: PreparedChildEnv
  rosSetup?: string
  workspaceRoot?: string
  cwd?: string
  outputLimitBytes?: number
}

/**
 * Spawn a background job through the SAME seam a foreground command goes
 * through: the resolved `source … && ` prefix, the judged child environment, and
 * a shell that is replaced by the command.
 *
 * Why this exists (round 31, measured on the maintenance host): only
 * `runCommand` carried the two environment criteria. `ros2 launch`, `ros2 run
 * --background`, `colcon build` and the safety monitor were spawned as bare
 * binaries on the inherited PATH — where `ros2` is not present at all — so
 * `spawnJob('ros2', ['pkg','list'])` settled as `spawn ros2 ENOENT` while
 * `runCommand('ros2', ['pkg','list'])` in the same process listed 451 packages,
 * and the safety monitor exited 127 with `ros2: command not found` while the
 * tool reported `status: 'started'`.
 *
 * `exec` is not decoration: without it the job's SIGTERM kills the shell and
 * leaves the ROS node it started running, so `cancel()` would stop reporting on
 * a process it did not stop.
 *
 * `rendered` is ALWAYS a `renderCommand()` result — a validated name followed by
 * `shq()`-quoted arguments. Round 32 removed the one caller that passed an
 * arbitrary shell string (`spawnRosShellJob`), so this function cannot be handed
 * unquoted library input any more; the parameter name says so.
 */
function spawnSeamed(rendered: string, opts: RosJobOptions): JobHooks {
  const setup = resolveSetup({
    ...(opts.rosSetup !== undefined ? { rosSetup: opts.rosSetup } : {}),
    ...(opts.workspaceRoot !== undefined ? { workspaceRoot: opts.workspaceRoot } : {}),
  })
  const cmd = joinSetupPrefix(setup.prefix, `exec ${rendered}`)
  // The same default `makeRun` applies to foreground commands (round 39): a
  // background job is not a different world, and `workspaceRoot` means the same
  // directory in both seams.
  const cwd = resolveWorkingDirectory(opts.cwd, opts.workspaceRoot)
  const hooks = spawnJob('bash', ['-lc', cmd], {
    cwd,
    env: opts.childEnv.env,
    ...(opts.outputLimitBytes !== undefined ? { outputLimitBytes: opts.outputLimitBytes } : {}),
  })
  return { ...hooks, command: cmd }
}

/**
 * Spawn a background job for `bin args` through the run seam.
 *
 * This is the ONLY exported way to start a background ROS job (round 31 removed
 * `spawnJob` from the package surface; round 32 removed `spawnRosShellJob`,
 * which accepted a pre-joined shell string). Both removals are the same
 * principle: a new spawn point should be structurally unable to hand the shell
 * something unquoted, rather than being reminded to quote.
 */
export function spawnRosJob(bin: string, args: string[], opts: RosJobOptions): JobHooks {
  return spawnSeamed(renderCommand(bin, args), opts)
}

/** What a tool may say about a job it just asked the registry to start. */
export interface JobStartOutcome {
  /**
   * `started` — alive after the grace window (or unknowable, e.g. a mock
   * registry that never ran the factory); `failed` / `exited` — it settled
   * inside the window, which for a long-running command means it never ran.
   */
  status: 'started' | 'failed' | 'exited'
  pid?: number
  detail?: string
  /** Sanitised tail of what the job already printed (why it failed). */
  outputTail?: string
}

/**
 * Report honestly on a job that was just registered.
 *
 * The old contract was `status: 'started'` for every call, including the ones
 * whose child never existed. Two cheap facts fix that: a missing pid (spawn
 * failed outright) and a settled outcome inside `graceMs` (the classic
 * "source … && command" failure — exit 127 in ~40 ms, measured). Reading the
 * output tail is what makes the failure diagnosable instead of mysterious.
 */
export async function settleJobStart(hooks: JobHooks | undefined, graceMs = 300): Promise<JobStartOutcome> {
  if (hooks === undefined) return { status: 'started' }
  if (hooks.pid === undefined) return { status: 'failed', detail: 'spawn failed: the child process was never created' }
  let timer: ReturnType<typeof setTimeout> | undefined
  const settled = await Promise.race([
    hooks.done,
    new Promise<undefined>((resolve) => { timer = setTimeout(() => resolve(undefined), graceMs) }),
  ])
  if (timer !== undefined) clearTimeout(timer)
  const tail = hooks.readOutput?.().trim()
  const outputTail = tail !== undefined && tail.length > 0 ? tail.slice(-600) : undefined
  if (settled === undefined) {
    return { status: 'started', pid: hooks.pid, ...(outputTail !== undefined ? { outputTail } : {}) }
  }
  return {
    status: settled.status === 'completed' ? 'exited' : 'failed',
    pid: hooks.pid,
    ...(settled.detail !== undefined ? { detail: settled.detail } : {}),
    ...(outputTail !== undefined ? { outputTail } : {}),
  }
}

/** Strip the refused characters from captured job output, and say when it did. */
function sanitizeJobOutput(text: string): string {
  const report: IngressReport = newIngressReport()
  const clean = sanitizeText(text, report)
  if (clean === text) return text
  const warning = ingressWarning(report)
  return warning === undefined ? clean : `${clean}\n${warning}`
}
