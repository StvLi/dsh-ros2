/**
 * dsh-ros2-core tools — diagnostics (L1) + management (L2) + GUI (L3)
 * Factories extracted from the dsh-ros2 monolith (v0.15.0), grouped by
 * responsibility domain. Tool names are globally unique and unchanged.
 */
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { access, mkdir, writeFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { type ParameterSchemaSpec } from '@deepseek-ai/dsh-tools'
import {
  type ToolDeps,
  type ToolResult,
  type JsonValue,
  type RunFn,
  type RosToolSpec,
  okResult,
  toolError,
  deniedResult,
  safetyDenied,
  strOrUndefined,
  numOrUndefined,
  requestApproval,
  enforceSafetyLock,
  readSafetyState,
  ros2Tool,
  parseJsonOrRaw,
  parseLines,
  parseNodeInfo,
  parseTopicList,
  foldGraph,
  commonScriptPath,
  resultSchema,
  renderResult,
  resolveProfilePath,
  loadRobotProfile,
  type ProfileSafetyView,
  type VisionProvider,
  type JobSnapshot,
  type NodeInfo,
  tail,
  boundToolData,
  jsonOf,
  setSessionRosSetup,
  assessCaptureOutput,
  ensurePrivateRuntimeDir,
  getSessionRosSetup,
  resolveSetup,
  resolveWorkingDirectory,
  shq,
  isSafePathComponent,
  bundleDriftReport,
  formatBundleStartupReport,
  defineRos2Tool,
  spawnRosJob,
  settleJobStart,
  prepareChildEnv,
  type JobHooks,
  type PreparedChildEnv,
  childEnvFor,
  seamOptionsFor,
  captureSourcedEnv,
  noteEnvObservation,
  resolveInputPath,
  expandUserPath,
} from 'dsh-ros2-common'

/** Path to a helper script shipped with THIS package (scripts/). */
function scriptPath(name: string): string {
  return fileURLToPath(new URL(`../scripts/${name}`, import.meta.url))
}

/**
 * The only variable a GUI child needs from the judged child environment: the
 * (possibly tightened, possibly refused) ROS log directory. `undefined` means
 * "add nothing" — the GUI manager must not hold a raw copy of the configured
 * value, which is what round 31 found it was handing to rviz2.
 */
function guiLogDirEnv(childEnv: PreparedChildEnv): { ROS_LOG_DIR: string } | undefined {
  const dir = childEnv.env.ROS_LOG_DIR
  return dir !== undefined && dir.length > 0 ? { ROS_LOG_DIR: dir } : undefined
}

/**
 * The environment a GUI child is spawned with. ONE definition, because there are
 * two call sites (`ros2_gui_start`, and `ros2_gui_observe` launching a window for
 * its capture) and the next one must not be able to miss it.
 *
 * A GUI child is a child like any other, and it was the last one that was not:
 * round 31 judged its `ROS_LOG_DIR` but left it on the plugin's own `process.env`,
 * so `rviz2` / `rqt_graph` were exec'd against a PATH that does not contain them
 * whenever the host's ROS lives behind a workspace setup (measured on the
 * maintenance host: `bash -lc 'command -v rviz2'` empty, `/opt/ros/jazzy/bin/rviz2`
 * after sourcing the deployment's `install/setup.bash`).
 *
 * Precedence is deliberate: the sourced environment first, then the judged
 * `ROS_LOG_DIR` over it. The capture came out of a shell whose ROS_LOG_DIR was
 * already judged by the same seam, but the judgement that is in force for THIS
 * invocation is the one from `prepareChildEnv`, and it gets the last word.
 */
async function guiChildEnv(deps: CoreToolDeps): Promise<Record<string, string>> {
  const childEnv = await childEnvFor(deps)
  if (childEnv.note !== undefined) noteEnvObservation(childEnv.note)
  const sourced = await captureSourcedEnv(deps)
  if (sourced.note !== undefined) noteEnvObservation(sourced.note)
  const judged = guiLogDirEnv(childEnv)
  return { ...sourced.env, ...(judged ?? {}) }
}

import type { GuiManager } from './gui.js'

/**
 * Minimal structural view of the harness skill catalogue. Only the fields the
 * reconciliation reads are named, so this compiles against any harness whose
 * `skills` service exposes `snapshot()` — and stays honest when one does not.
 */
export interface SkillCatalogueEntry {
  readonly name: string
}

export interface SkillCatalogueSnapshot {
  readonly skills: readonly SkillCatalogueEntry[]
  /** False while discovery is still running: an incomplete view proves nothing. */
  readonly complete: boolean
}

/**
 * Read the skill catalogue as one agent sees it. Supplied only when the harness
 * exposes `skills.snapshot()`; an older harness leaves it absent, and the
 * reconciliation then reports itself unavailable instead of inventing a verdict.
 */
export type SkillCatalogueProbe = (options: { scope?: object }) => Promise<SkillCatalogueSnapshot>

/** Core deps: gui lifecycle manager (concrete type from ./gui.js). */
export type CoreToolDeps = ToolDeps & { gui?: GuiManager; skillCatalogue?: SkillCatalogueProbe }

const INTERFACE_KINDS = ['msg', 'srv', 'action'] as const

const FISHROS_INSTALL_URL = 'http://fishros.com/install'

interface GuiPreset {
  bin: string
  args: (configFile: string | undefined, extra: string[]) => string[]
  windowTitle: string
}

const GUI_PRESETS: Record<string, GuiPreset> = {
  rviz2: {
    bin: 'ros2',
    args: (configFile, extra) => ['run', 'rviz2', 'rviz2', ...(configFile ? ['-d', configFile] : []), ...extra],
    windowTitle: 'rviz2',
  },
  rqt_graph: {
    bin: 'ros2',
    args: (_configFile, extra) => ['run', 'rqt_graph', 'rqt_graph', ...extra],
    windowTitle: 'rqt_graph',
  },
  rqt: {
    bin: 'ros2',
    args: (_configFile, extra) => ['run', 'rqt', 'rqt', ...extra],
    windowTitle: 'rqt',
  },
}

/**
 * One TF edge as reported by `scripts/ros2_topology.py`, which samples `/tf`
 * and the latched `/tf_static` in the same process.
 */
interface TfFrame {
  parent: string
  child: string
  static?: boolean
  translation?: JsonValue
  rotation?: JsonValue
}

/** Pull the TF frames out of a `ros2_topology.py` snapshot. */
function tfFramesOf(value: JsonValue): TfFrame[] {
  const tf = (value as { tf?: { frames?: unknown } } | null)?.tf
  const frames = tf?.frames
  return Array.isArray(frames) ? (frames as TfFrame[]) : []
}

/** The public shape of one listed TF edge. */
function framePair(frame: TfFrame): { parent: string; child: string; static: boolean } {
  return { parent: frame.parent, child: frame.child, static: frame.static === true }
}

function buildInterfaceContent(kind: string, fields: string): { ok: true; content: string } | { ok: false; error: string } {
  const body = fields.trim()
  if (kind === 'msg') {
    if (body.length === 0) return { ok: true, content: '# TODO: define fields, one per line, e.g.\n# int32 id\nfloat64 value\n' }
    return { ok: true, content: body.endsWith('\n') ? body : `${body}\n` }
  }
  if (kind === 'srv') {
    if (!body.includes('---')) return { ok: false, error: 'srv 内容需包含一行 --- 分隔（上半=请求，下半=响应）' }
    return { ok: true, content: body.endsWith('\n') ? body : `${body}\n` }
  }
  // action: goal --- result --- feedback
  const separators = body.split('\n').filter((line) => line.trim() === '---').length
  if (separators < 2) return { ok: false, error: 'action 内容需包含两行 ---（goal/result/feedback 三段）' }
  return { ok: true, content: body.endsWith('\n') ? body : `${body}\n` }
}

function typedParamValue(raw: string): string {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed === null || typeof parsed === 'number' || typeof parsed === 'boolean') return String(parsed)
    return raw
  } catch {
    return raw
  }
}

function toJobJson(job: JobSnapshot): JsonValue {
  return {
    id: job.id,
    kind: job.kind,
    label: job.label,
    status: job.status,
    ...(job.detail !== undefined ? { detail: job.detail } : {}),
    ...(job.startedAt !== undefined ? { startedAt: job.startedAt } : {}),
    ...(job.finishedAt !== undefined ? { finishedAt: job.finishedAt } : {}),
  }
}

/**
 * Run a helper for the `ros2_install` bootstrap path, OUTSIDE the run seam — and
 * the reason is written down here because it is the fourth spawn point, and the
 * previous three each taught the same lesson: a criterion that lives in one
 * function is a criterion the next spawn point does not have.
 *
 * This one is deliberately unseamed: the tool exists for the case where ROS2 is
 * missing, so a `<workspace>/install/setup.bash` prefix cannot be the thing that
 * makes the helper work. It also must not inherit a judged `ROS_LOG_DIR` — it
 * runs `python3` and `bash`, not ROS. What it does take from the plugin is
 * `TMPDIR` (with `/tmp` only as the last resort, matching the installer's own
 * default), because the PTY helper and the fetched installer both need a
 * writable temporary root on a host that has no ROS yet.
 */
function execFileP(bin: string, args: string[]): Promise<{ ok: boolean; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    execFile(bin, args, { timeout: 20000, env: { ...process.env, TMPDIR: process.env.TMPDIR ?? '/tmp' } }, (error, stdout, stderr) => {
      resolve({ ok: !error, stdout: String(stdout), stderr: String(stderr) })
    })
  })
}

async function probeRos2(deps: CoreToolDeps): Promise<{ installed: boolean; version?: string; note?: string }> {
  // `ros2 --version` is not a valid Jazzy CLI option; --help is distro-agnostic.
  const res = await deps.run('ros2', ['--help'], { timeoutMs: 10000 })
  if (res.ok) {
    return { installed: true, version: 'ros2 available' }
  }
  const probe = await deps.run('bash', ['-lc', 'ls -d /opt/ros/*/setup.bash 2>/dev/null | head -1'], { timeoutMs: 10000 })
  const found = probe.stdout.trim()
  if (found) {
    return {
      installed: false,
      note: `检测到 ${found}（ROS2 已安装但未 source）。请配置 rosSetup（如 "source ${path.dirname(found)} && "）或先 source 该环境；若确认无法使用再 start 安装。`,
    }
  }
  return { installed: false }
}

function ptyHelperPath(): string {
  return fileURLToPath(new URL('../scripts/pty_session.py', import.meta.url))
}

/**
 * One-process ROS2 topology snapshot (`scripts/ros2_topology.py`).
 *
 * Every `ros2 <verb>` spawns a fresh process and re-discovers the graph, so a
 * whole-system survey through the CLI costs N+1 spawns and N+1 agent
 * round-trips. This helper does the survey once, in a single rclpy process.
 */
function topologyHelperPath(): string {
  return fileURLToPath(new URL('../scripts/ros2_topology.py', import.meta.url))
}

/** Seconds to listen for TF while taking a snapshot. */
const TF_LISTEN_SECONDS = '4'

function ptyDir(): string {
  return path.join(process.env.TMPDIR ?? '/tmp', 'dsh-ros2', 'pty')
}

function sessionToJson(session: { label: string; pid: number; command: string; startedAt: number; windowTitle?: string }): JsonValue {
  return {
    label: session.label,
    pid: session.pid,
    command: session.command,
    startedAt: session.startedAt,
    ...(session.windowTitle ? { windowTitle: session.windowTitle } : {}),
  }
}

function windowToJson(window: { id: string; x: number; y: number; width: number; height: number; title: string }): JsonValue {
  return { id: window.id, x: window.x, y: window.y, width: window.width, height: window.height, title: window.title }
}

function makeGraphTool(deps: CoreToolDeps) {
  return defineRos2Tool({
  name: 'ros2_graph',
  description: 'Aggregate communication topology: enumerate nodes and fold each node\'s publishers/subscribers/services/actions into a JSON graph. `ros2_topology` supersedes this (same shape plus topics/services/actions/TF in one call for the whole system) — reach for that first.',
  parameters: {
    maxNodes: { type: 'number', default: 8, description: 'Upper bound of nodes to sample (node info is slow).' },
  },
  output: {
    schema: resultSchema,
    render: (_args, value) => [{ type: 'text' as const, text: JSON.stringify(value) }],
  },
  async execute(args) {
    const params = args as Record<string, unknown>
    const maxNodes = Math.max(1, Math.min(50, numOrUndefined(params.maxNodes) ?? 8))
    const list = await deps.run('ros2', ['node', 'list'])
    const command = 'ros2 node list; ros2 node info <sampled>'
    if (!list.ok) {
      const value: ToolResult = {
        ok: false,
        tool: 'ros2_graph',
        command,
        data: null,
        error: { code: list.timedOut ? 'TIMEOUT' : 'COMMAND_FAILED', message: list.error ?? `exit code ${list.exitCode ?? 'unknown'}` },
      }
      return value
    }
    const names = parseLines(list.stdout)
    const sampled = names.slice(0, maxNodes)
    const infos: NodeInfo[] = []
    const failedNodes: string[] = []
    for (const name of sampled) {
      const infoRes = await deps.run('ros2', ['node', 'info', name])
      if (infoRes.ok) infos.push(parseNodeInfo(infoRes.stdout, name))
      else failedNodes.push(name)
    }
    const graph = foldGraph(infos)
    const value: ToolResult = {
      ok: true,
      tool: 'ros2_graph',
      command,
      data: {
        nodes: graph.nodes,
        topics: graph.topics,
        nodeCount: graph.nodeCount,
        totalNodes: names.length,
        sampledNodes: sampled.length,
        failedNodes,
      },
    }
    return value
  },
  })
}

function makeBuildTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_colcon_build',
    description: 'Build a colcon workspace (optionally selected packages) as a background job. Requires approval; track progress with ros2_job_status and stop with the DSH job controls.',
    parameters: {
      cwd: { type: 'string', default: '', description: 'Workspace root (default: plugin workspaceRoot, else this process\'s cwd; the prompt names the resolved directory).' },
      packages: { type: 'string', default: '', description: 'Space-separated package names (empty = whole workspace).' },
      symlinkInstall: { type: 'boolean', default: true, description: 'Pass --symlink-install.' },
      parallel: { type: 'number', default: 4, description: 'Parallel workers (--parallel-workers).' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const packages = strOrUndefined(params.packages)
      const buildArgs = [
        'build',
        ...(packages ? ['--packages-select', ...packages.split(/\s+/).filter(Boolean)] : []),
        ...(params.symlinkInstall === false ? [] : ['--symlink-install']),
        '--parallel-workers',
        String(numOrUndefined(params.parallel) ?? 4),
      ]
      const command = `colcon ${buildArgs.join(' ')}`
      // `colcon build` writes build/install/log into `cwd`: the prompt must name
      // the directory, not the word "default" (round 39 — the background seam
      // did not even use workspaceRoot, so "default" was the host's cwd).
      const cwd = resolveWorkingDirectory(strOrUndefined(params.cwd), deps.workspaceRoot)
      const approval = await requestApproval(deps, exec, 'ros2_colcon_build', `${command}（cwd: ${cwd}）`)
      if (!approval.allowed) return deniedResult('ros2_colcon_build', command, approval.outcome)
      if (!deps.jobs) return toolError('ros2_colcon_build', command, 'JOBS_UNAVAILABLE', '后台任务服务不可用（需要 DSH jobs 支持）')
      const label = `colcon build${packages ? ` (${packages})` : ''}`
      const childEnv = await childEnvFor(deps)
      let jobId: string
      let hooks: JobHooks | undefined
      try {
        jobId = deps.jobs.start({
          owner: exec.agent,
          kind: 'colcon-build',
          label,
          outputLimitBytes: 16 * 1024 * 1024,
          run: () => (hooks = spawnRosJob('colcon', buildArgs, {
            childEnv,
            ...seamOptionsFor(deps),
            cwd,
            outputLimitBytes: 16 * 1024 * 1024,
          })),
        })
      } catch (error) {
        return toolError('ros2_colcon_build', command, 'JOB_START_FAILED', error instanceof Error ? error.message : String(error))
      }
      const start = await settleJobStart(hooks)
      if (start.status !== 'started') {
        return toolError('ros2_colcon_build', command, 'JOB_EXITED_EARLY',
          `后台任务在启动窗口内已结束（${start.detail ?? start.status}）` +
          (start.outputTail !== undefined ? `；已捕获输出（已净化控制/方向字符）：\n${start.outputTail}` : ''))
      }
      const value: ToolResult = {
        ok: true,
        tool: 'ros2_colcon_build',
        command,
        data: {
          jobId,
          kind: 'colcon-build',
          label,
          status: start.status,
          ...(start.pid !== undefined ? { pid: start.pid } : {}),
          note: '查询进度用 ros2_job_status',
        },
      }
      return value
    },
  })
}

function makeRosdepInstallTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_rosdep_install',
    description: 'Install package dependencies with rosdep (`rosdep install --from-paths <paths> --ignore-src -y`). Writes to the system — requires approval. Use dryRun to preview.',
    parameters: {
      paths: { type: 'string', default: 'src', description: 'Paths to scan (default: src).' },
      rosdistro: { type: 'string', default: '', description: 'Optional --rosdistro override.' },
      cwd: { type: 'string', default: '', description: 'Workspace root directory.' },
      dryRun: { type: 'boolean', default: false, description: 'Preview only (--simulate), no system changes.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const dryRun = params.dryRun === true
      const installArgs = [
        'install',
        '--from-paths', strOrUndefined(params.paths) ?? 'src',
        '--ignore-src',
        ...(strOrUndefined(params.rosdistro) ? ['--rosdistro', strOrUndefined(params.rosdistro)!] : []),
        ...(dryRun ? ['--simulate'] : ['-y']),
      ]
      const command = `rosdep ${installArgs.join(' ')}`
      // `--from-paths` is resolved against cwd, so the prompt names the real one.
      const installCwd = resolveWorkingDirectory(strOrUndefined(params.cwd), deps.workspaceRoot)
      const approval = await requestApproval(deps, exec, 'ros2_rosdep_install', `${command}${dryRun ? ' (dry-run)' : ''}（cwd: ${installCwd}）`)
      if (!approval.allowed) return deniedResult('ros2_rosdep_install', command, approval.outcome)
      const res = await deps.run('rosdep', installArgs, { cwd: installCwd, timeoutMs: 120000 })
      if (!res.ok) {
        if (res.timedOut) return toolError('ros2_rosdep_install', command, 'TIMEOUT', res.error ?? 'rosdep install 超时，可重试或拆包安装')
        const value: ToolResult = {
          ok: true,
          tool: 'ros2_rosdep_install',
          command,
          data: { installed: false, exitCode: res.exitCode, output: (res.stdout + '\n' + res.stderr).trim() },
          ...(res.stderr.trim() ? { warnings: tail(res.stderr) } : {}),
        }
        return value
      }
      const value: ToolResult = { ok: true, tool: 'ros2_rosdep_install', command, data: { installed: true, output: (res.stdout + '\n' + res.stderr).trim() } }
      return value
    },
  })
}

function makeInterfaceCreateTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_interface_create',
    description: 'Create a custom ROS2 message/service/action skeleton file under <outputRoot>/<package>/<kind>/<Name>.<kind>. Requires approval; never overwrites existing files.',
    parameters: {
      package: { type: 'string', required: true, description: 'Package name (must exist under outputRoot).' },
      kind: { type: 'string', default: 'msg', description: 'msg | srv | action.' },
      name: { type: 'string', required: true, description: 'Type name in CamelCase, e.g. JointCmd.' },
      fields: { type: 'string', default: '', description: 'Field lines, one per line. srv uses a --- separator; action uses two --- (goal/result/feedback).' },
      outputRoot: { type: 'string', default: '', description: 'Workspace src root (default: configured plugin workspaceRoot; if that is unset this parameter is required).' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const pkg = String(params.package)
      const kind = strOrUndefined(params.kind) ?? 'msg'
      const name = String(params.name)
      const fields = String(params.fields ?? '')
      const outputRoot = strOrUndefined(params.outputRoot) ?? deps.workspaceRoot ?? ''
      // Resolve ONCE, before anything is displayed: `command` is the line the
      // operator reads, so it has to name the file that is actually written.
      // Round 41 resolved the prompt and the write but left this echo reading
      // the raw parameter (`outputRoot: "~/ws"` displayed `write ~/ws/…` while
      // the file went to /home/…/ws/…). The raw form survives only in the
      // display string of the early validation failures, which never write.
      const base = outputRoot.length > 0 ? resolveInputPath(outputRoot) : ''
      const filePath = base.length > 0 ? path.resolve(base, pkg, kind, `${name}.${kind}`) : ''
      const command = `write ${filePath.length > 0 ? filePath : `${outputRoot}/${pkg}/${kind}/${name}.${kind}`}`
      if (!INTERFACE_KINDS.includes(kind as (typeof INTERFACE_KINDS)[number])) {
        return toolError('ros2_interface_create', command, 'INVALID_KIND', `kind 必须是 msg/srv/action，收到 ${kind}`)
      }
      if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) {
        return toolError('ros2_interface_create', command, 'INVALID_NAME', `name 必须是 CamelCase（如 JointCmd），收到 ${name}`)
      }
      if (!/^[a-z][a-z0-9_]*$/.test(pkg)) {
        return toolError('ros2_interface_create', command, 'INVALID_PACKAGE', `package 必须是合法 ROS2 包名（小写+下划线），收到 ${pkg}`)
      }
      if (outputRoot.length === 0) {
        return toolError('ros2_interface_create', command, 'NO_OUTPUT_ROOT', '需要 outputRoot 参数或配置 workspaceRoot')
      }
      if (filePath !== base && !filePath.startsWith(`${base}${path.sep}`)) {
        return toolError('ros2_interface_create', command, 'PATH_ESCAPE', '路径越界被拒绝')
      }
      const built = buildInterfaceContent(kind, fields)
      if (!built.ok) return toolError('ros2_interface_create', command, 'BAD_FIELDS', built.error)
      const content = built.content
      const approval = await requestApproval(deps, exec, 'ros2_interface_create', `创建消息文件：${filePath}\n${content}`)
      if (!approval.allowed) return deniedResult('ros2_interface_create', command, approval.outcome)
      try {
        await mkdir(path.dirname(filePath), { recursive: true })
        // `wx` = O_CREAT|O_EXCL: the kernel refuses when the path already
        // exists. A separate `access()` check followed by a plain write is a
        // TOCTOU — between the two, a concurrent call (or a symlink) can create
        // the path and the write then clobbers it silently, which is exactly
        // what this tool promises never to do ("文件已存在，不覆盖"). O_EXCL
        // makes the existence check and the creation one atomic step.
        await writeFile(filePath, content, { encoding: 'utf8', flag: 'wx' })
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code
        if (code === 'EEXIST') {
          return toolError('ros2_interface_create', command, 'FILE_EXISTS', `文件已存在，不覆盖：${filePath}`)
        }
        return toolError('ros2_interface_create', command, 'WRITE_FAILED', error instanceof Error ? error.message : String(error))
      }
      const value: ToolResult = {
        ok: true,
        tool: 'ros2_interface_create',
        command,
        data: { created: filePath, kind, name, package: pkg, note: '记得在 CMakeLists.txt 与 package.xml 中登记新消息（rosdep/build 时校验）' },
      }
      return value
    },
  })
}

function makeParamSetTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_param_set',
    description: 'Set a parameter on a running node (`ros2 param set <node> <param> <value>`). Mutates runtime state — requires approval.',
    parameters: {
      node: { type: 'string', required: true, description: 'Node name, e.g. /controller_manager.' },
      param: { type: 'string', required: true, description: 'Parameter name.' },
      value: { type: 'string', required: true, description: 'Value; JSON numbers/booleans are typed, otherwise treated as string.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const node = String(params.node)
      const param = String(params.param)
      const raw = String(params.value)
      const typed = typedParamValue(raw)
      const setArgs = ['param', 'set', node, param, typed]
      const command = `ros2 ${setArgs.join(' ')}`
      const approval = await requestApproval(deps, exec, 'ros2_param_set', command)
      if (!approval.allowed) return deniedResult('ros2_param_set', command, approval.outcome)
      const res = await deps.run('ros2', setArgs, { timeoutMs: 15000 })
      if (!res.ok && !res.timedOut) {
        const value: ToolResult = {
          ok: true,
          tool: 'ros2_param_set',
          command,
          data: { set: false, exitCode: res.exitCode, message: (res.stdout + '\n' + res.stderr).trim() },
          ...(res.stderr.trim() ? { warnings: tail(res.stderr) } : {}),
        }
        return value
      }
      if (res.timedOut) return toolError('ros2_param_set', command, 'TIMEOUT', res.error ?? 'param set 超时')
      const value: ToolResult = { ok: true, tool: 'ros2_param_set', command, data: { set: true, node, param, value: typed } }
      return value
    },
  })
}

function makeBagRecordTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_bag_record',
    description: 'Record topics into a rosbag for a bounded duration (`ros2 bag record ... --output <dir>`). Requires approval. Recording is stopped automatically after `duration` seconds.',
    parameters: {
      topics: { type: 'string', required: true, description: 'Space-separated topic names to record.' },
      output: { type: 'string', default: '', description: 'Bag output directory (default: rosbag2_<timestamp> under cwd).' },
      duration: { type: 'number', default: 30, description: 'Recording duration in seconds.' },
      cwd: { type: 'string', default: '', description: 'Directory for the bag output.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const topics = strOrUndefined(params.topics)?.split(/\s+/).filter(Boolean) ?? []
      const duration = Math.max(1, Math.min(3600, numOrUndefined(params.duration) ?? 30))
      // Round 41: `~/bag` is the home directory, not a literal `~` directory
      // under the record cwd. A plain relative name still lands under `cwd`
      // (that is the documented contract, and the prompt says so).
      const output = expandUserPath(strOrUndefined(params.output) ?? `rosbag2_${Date.now()}`)
      const recordArgs = ['bag', 'record', ...topics, '--output', output]
      const command = `ros2 ${recordArgs.join(' ')} (duration ${duration}s)`
      if (topics.length === 0) return toolError('ros2_bag_record', command, 'NO_TOPICS', '需要至少一个 topic')
      // `cwd` decides where `--output` (often a relative default) lands, and it
      // was missing from the prompt: `cwd=/somewhere` recorded into a directory
      // the operator was never shown. `ros2_colcon_build` and
      // `ros2_rosdep_install` already append it; this is the same convention.
      // Round 39: the default was described as "插件工作区" while the actual
      // directory is the configured workspaceRoot or, when that is unset, the
      // host process's cwd — so the prompt now shows the resolved directory.
      const recordCwd = resolveWorkingDirectory(strOrUndefined(params.cwd), deps.workspaceRoot)
      const outputIsRelative = !path.isAbsolute(output)
      const approval = await requestApproval(deps, exec, 'ros2_bag_record',
        `${command}（写入目录：${recordCwd}${outputIsRelative ? '；output 是相对路径，落在该目录下' : ''}）`)
      if (!approval.allowed) return deniedResult('ros2_bag_record', command, approval.outcome)
      // `ros2 bag record` runs until interrupted; our timeout is the stop signal.
      const res = await deps.run('ros2', recordArgs, { cwd: recordCwd, timeoutMs: duration * 1000 + 3000 })
      if (!res.ok && !res.timedOut) {
        const value: ToolResult = {
          ok: true,
          tool: 'ros2_bag_record',
          command,
          data: { recorded: false, exitCode: res.exitCode, message: (res.stdout + '\n' + res.stderr).trim() },
          ...(res.stderr.trim() ? { warnings: tail(res.stderr) } : {}),
        }
        return value
      }
      const value: ToolResult = {
        ok: true,
        tool: 'ros2_bag_record',
        command,
        data: { recorded: true, output, duration, stoppedBy: res.timedOut ? 'timeout' : 'exit', note: '用 ros2_bag_info 检查录制结果' },
      }
      return value
    },
  })
}

function makeBagPlayTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_bag_play',
    description: 'Replay a rosbag into its topics (`ros2 bag play <path> [--topics ...] [--rate X] [--loop] [--start-offset S]`). Publishes to the graph — requires approval. Runs in the foreground for timeoutMs (default 60000 ms); raise it to let longer bags finish.',
    parameters: {
      path: { type: 'string', required: true, description: 'Path to the bag directory (a relative path is resolved once against this process\'s cwd and named in the prompt).' },
      topics: { type: 'string', default: '', description: 'Space-separated topics to replay (empty = all).' },
      rate: { type: 'number', default: 0, description: 'Replay rate multiplier (0 = original timing).' },
      loop: { type: 'boolean', default: false, description: 'Loop playback.' },
      startOffset: { type: 'number', default: 0, description: 'Start offset in seconds (0 = from start).' },
      timeoutMs: { type: 'number', default: 60000, description: 'Foreground timeout in ms.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const rawPath = strOrUndefined(params.path) ?? ''
      if (!rawPath) return toolError('ros2_bag_play', 'ros2_bag_play', 'MISSING_PARAM', 'path 必填')
      // Resolve the bag path ONCE: the approval prompt names the bag that will
      // be replayed and the same absolute string goes to `ros2 bag play` (the
      // child runs with the run seam's cwd — workspaceRoot, else process cwd),
      // so a relative path cannot mean a different bag than the one displayed.
      // Round 41: the same single helper every explicit path input uses (a
      // leading `~` is expanded too).
      const bagPath = resolveInputPath(rawPath)
      const topics = strOrUndefined(params.topics)?.split(/\s+/).filter(Boolean) ?? []
      const playArgs = ['bag', 'play', bagPath, ...(topics.length ? ['--topics', ...topics] : [])]
      const rate = numOrUndefined(params.rate) ?? 0
      if (rate > 0) playArgs.push('--rate', String(rate))
      if (params.loop === true) playArgs.push('--loop')
      const startOffset = numOrUndefined(params.startOffset) ?? 0
      if (startOffset > 0) playArgs.push('--start-offset', String(startOffset))
      const command = `ros2 ${playArgs.join(' ')}`
      const approval = await requestApproval(deps, exec, 'ros2_bag_play',
        `将回放 rosbag ${bagPath} 到话题${topics.length ? `（${topics.join(', ')}）` : '（全部）'}。${params.loop ? '循环播放。' : ''}`)
      if (!approval.allowed) return deniedResult('ros2_bag_play', command, approval.outcome)
      const res = await deps.run('ros2', playArgs, { timeoutMs: Math.max(10000, numOrUndefined(params.timeoutMs) ?? 60000) })
      if (!res.ok && res.timedOut) {
        return okResult('ros2_bag_play', command, {
          ok: true, started: true, timedOut: true,
          note: '回放超时被停止（可能已发布部分数据）；可增大 timeoutMs 或改用 loop。',
        })
      }
      if (!res.ok) {
        return toolError('ros2_bag_play', command, res.error ?? 'COMMAND_FAILED', res.stderr.trim() || `exit ${res.exitCode ?? 'unknown'}`)
      }
      return okResult('ros2_bag_play', command, { ok: true, replayed: bagPath, command: 'ros2 bag play' })
    },
  })
}

function makeJobsListTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_jobs_list',
    description: 'List background jobs started by this agent (`ctx.jobs.list`), e.g. colcon builds.',
    parameters: {},
    output: { schema: resultSchema, render: renderResult },
    async execute(_args, exec) {
      const command = 'jobs list'
      if (!deps.jobs) {
        const value: ToolResult = { ok: true, tool: 'ros2_jobs_list', command, data: { jobs: [], note: '后台任务服务不可用' } }
        return value
      }
      const jobs = deps.jobs.list(exec.agent).map(toJobJson)
      const value: ToolResult = { ok: true, tool: 'ros2_jobs_list', command, data: { jobs } }
      return value
    },
  })
}

function makeJobStatusTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_job_status',
    description: 'Status of one background job by id (e.g. colcon-build-1).',
    parameters: {
      jobId: { type: 'string', required: true, description: 'Job id returned by ros2_colcon_build.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const jobId = String(params.jobId)
      const command = `job status ${jobId}`
      if (!deps.jobs) {
        const value: ToolResult = { ok: true, tool: 'ros2_job_status', command, data: { found: false, note: '后台任务服务不可用' } }
        return value
      }
      const job = deps.jobs.get(jobId, exec.agent)
      const value: ToolResult = {
        ok: true,
        tool: 'ros2_job_status',
        command,
        data: job ? { found: true, job: toJobJson(job) } : { found: false },
      }
      return value
    },
  })
}

/**
 * Build the `bash -lc` bootstrap-download command for `ros2_install {action:start}`.
 *
 * Every user/path-derived value (`installer`, `bootDir`, `boot`, and the local
 * `src` for `file://`/absolute paths) is wrapped as a single `shq()` shell word
 * so a shell metacharacter in the installer (e.g. `;`/`&`/`$(...)`) or a blank
 * path can NOT break out of the command string — it stays a literal curl/cp
 * argument. Exported for direct unit testing of the quoting.
 *
 * `shq()` stops the SHELL from reinterpreting the value, but the shell strips
 * the quotes before curl/wget/cp ever see it, so a value that starts with `-`
 * was still parsed as an OPTION: `installer = "--config=/tmp/x"` made curl read
 * that file as its config (which can name both a URL and an output path). `--`
 * terminates option parsing, so the operand is always an operand. It costs
 * nothing legitimate: no mirror URL or path begins with `-`.
 *
 * It also creates the fetched script owner-only (see the note inside): the file
 * is executed, so its mode is part of its safety, not a detail.
 */
export function buildRos2InstallDownloadCommand(installer: string, bootDir: string, boot: string): string {
  // The downloaded script is EXECUTED by the PTY as this user, so a
  // group-writable copy is a swap-the-script window between fetch and run.
  // `umask 077` covers everything the chain creates (mkdir/curl/cp all inherit
  // it), the directory is pinned explicitly so a pre-existing 0775 one is
  // tightened, and the script is made owner-only-executable — plain `chmod +x`
  // would leave it group/other-readable under the ambient umask.
  const header = `umask 077 && mkdir -p ${shq(bootDir)} && chmod 700 ${shq(bootDir)}`
  if (installer.startsWith('file://') || installer.startsWith('/')) {
    const src = installer.startsWith('file://') ? installer.slice('file://'.length) : installer
    return `${header} && cp -- ${shq(src)} ${shq(boot)} && chmod 700 ${shq(boot)}`
  }
  return `${header} && (curl -fsSL -o ${shq(boot)} -- ${shq(installer)} || wget -q -O ${shq(boot)} -- ${shq(installer)}) && test -s ${shq(boot)} && chmod 700 ${shq(boot)}`
}

function makeRos2InstallTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_install',
    description:
      'One-click ROS2 install via the FishROS installer (http://fishros.com/install) when ROS2 is missing on the host. ' +
      'Interactive flow: action=start launches the installer in a PTY session (system write — requires approval), ' +
      'then action=send drives its menus (numbers + Enter) and action=status reads the session output, ' +
      'action=stop cancels. action=check reports whether ROS2 is already installed.',
    parameters: {
      action: {
        type: 'string',
        enum: ['check', 'start', 'send', 'status', 'stop'],
        description: 'check: is ROS2 installed? | start: launch the FishROS installer (approval required) | send: send keyboard input to the session | status: read the session output | stop: cancel the session.',
      },
      session: { type: 'string', default: '', description: 'Session id returned by start; required for send/status/stop.' },
      input: { type: 'string', default: '', description: 'Text to send (action=send); a newline is appended automatically.' },
      installer: { type: 'string', default: '', description: 'Optional installer URL/path override (default: http://fishros.com/install). Local paths or file:// are copied directly (useful for mirrors/tests).' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const action = String(params.action ?? '')
      const session = String(params.session ?? '')
      const command = `ros2_install action=${action}${session ? ` session=${session}` : ''}`

      if (action === 'check' || action === '') {
        const probe = await probeRos2(deps)
        return okResult('ros2_install', `${command} --version`, {
          installed: probe.installed,
          ...(probe.version ? { version: probe.version } : {}),
          ...(probe.note ? { note: probe.note } : {}),
          action,
          hint: probe.installed
            ? 'ROS2 已安装，无需一键安装。可直接使用 ros2_* 工具。'
            : probe.note
              ? 'ROS2 已检测到但未 source——请先配置 rosSetup 或 source 环境；只有确认未安装才用 action=start。'
              : 'ROS2 未安装。使用 action=start 拉起鱼香ROS一键安装（交互式，需审批）。',
        })
      }

      if (action === 'start') {
        // Refuse when ROS2 is present (usable OR installed-but-not-sourced):
        // protects this machine from an accidental re-install.
        const probe = await probeRos2(deps)
        if (probe.installed) {
          return okResult('ros2_install', command, {
            started: false, reason: 'already-installed',
            ...(probe.version ? { version: probe.version } : {}),
            hint: 'ROS2 已安装，跳过一键安装。',
          })
        }
        if (probe.note) {
          return okResult('ros2_install', command, {
            started: false, reason: 'installed-not-sourced', note: probe.note,
            hint: '检测到已安装的 ROS2 但未 source——请配置 rosSetup（如 "source /opt/ros/<distro>/setup.bash && "）后重试，避免重复安装。',
          })
        }
        // Resolve WHAT will run BEFORE asking, and let the prompt name that.
        //
        // `installer` is a caller-supplied override (any http(s) URL, any local
        // path, copied and then executed `bash boot` inside a PTY). A prompt
        // that hard-codes "http://fishros.com/install" while the executed bytes
        // come from somewhere else asks the operator to approve a target that
        // is not the target: the one thing an approval prompt must not do.
        // Measured before this change: `installer=/tmp/anything.sh` produced the
        // fishros sentence verbatim. Both the source and the landing path are
        // therefore derived from the same two values the download uses.
        // Round 41: `~/x.sh` is a local path too. Before this it fell into the
        // URL branch and became `curl '~/x.sh'` (a literal `~` URL). Expansion
        // happens BEFORE the local-vs-URL decision and BEFORE the prompt, so
        // the prompt and the `cp` name the same absolute file.
        const installer = expandUserPath(strOrUndefined(params.installer) ?? FISHROS_INSTALL_URL)
        const bootDir = path.join(process.env.TMPDIR ?? '/tmp', 'dsh-ros2')
        const boot = path.join(bootDir, 'fishros-install')
        // The source is user input rendered into a human prompt: bound it and
        // drop control/direction characters, so a crafted URL cannot redraw the
        // prompt it appears in.
        const installerShown = String(boundToolData(installer, { stringLimit: 200 }).value ?? '')
        const reason = installer === FISHROS_INSTALL_URL
          ? `将下载并运行鱼香ROS一键安装脚本（${installerShown}，交互式菜单，需 sudo 权限），` +
            `保存为 ${boot} 后在该 PTY 会话里以本用户身份执行。是否继续？ ` +
            '/ Will download & run the FishROS one-click installer (interactive, needs sudo) to install ROS2.'
          : `将获取并执行【调用方指定的自定义安装脚本】：来源 ${installerShown} ——` +
            `这不是鱼香ROS默认地址（${FISHROS_INSTALL_URL}），脚本内容由该来源决定。` +
            `保存为 ${boot} 后在该 PTY 会话里以本用户身份执行（交互式，通常需要 sudo 权限）。是否继续？ ` +
            '/ Will fetch and EXECUTE a caller-supplied installer from the source above (NOT the FishROS default), interactive, needs sudo.'
        const approval = await requestApproval(deps, exec, 'ros2_install', reason)
        if (!approval.allowed) return deniedResult('ros2_install', command, approval.outcome)

        // Obtain the bootstrap script (default FishROS URL; local paths /
        // file:// copied directly for mirrors/tests). Execution happens in the PTY.
        // The installer script is downloaded here and then EXECUTED (`bash boot`
        // inside the PTY). A pre-created directory, or a symlink at `boot`,
        // would redirect that write; the directory must be ours and private
        // before the download runs.
        const bootDirOk = await ensurePrivateRuntimeDir(bootDir, { label: '安装脚本目录' })
        if (!bootDirOk.ok) return toolError('ros2_install', command, bootDirOk.code, bootDirOk.reason)
        let dl: { ok: boolean; stderr: string }
        dl = await execFileP('bash', ['-lc', buildRos2InstallDownloadCommand(installer, bootDir, boot)])
        if (!dl.ok || dl.stderr.includes('not found')) {
          return toolError('ros2_install', command, 'DOWNLOAD_FAILED', `无法获取一键安装脚本（${installer}；需要 curl/wget，本地路径需存在）`)
        }
        const sid = `ros2install-${Date.now()}`
        const dir = ptyDir()
        const ptyDirOk = await ensurePrivateRuntimeDir(dir, { label: 'PTY 会话目录' })
        if (!ptyDirOk.ok) return toolError('ros2_install', command, ptyDirOk.code, ptyDirOk.reason)
        const helper = ptyHelperPath()
        const start = await execFileP('python3', [helper, '--dir', dir, 'start', sid, 'bash', boot])
        if (!start.ok) {
          // The helper separates "this host cannot give us a pty at all" (exit
          // 3 + a machine-readable marker) from every other start failure: the
          // two need different fixes — one is the environment, the other is
          // python3 or the script itself. Reporting a start that silently did
          // nothing as success is what this branch exists to prevent.
          const detail = start.stderr.trim()
          if (detail.includes('PTY_UNAVAILABLE')) {
            return toolError('ros2_install', command, 'PTY_UNAVAILABLE',
              `无法分配伪终端（pty），未启动任何会话：${detail.replace(/^PTY_UNAVAILABLE:\s*/, '')}。` +
              '该环境下交互式安装不可用——请换一台可分配 pty 的机器/容器，或直接在终端运行安装脚本。')
          }
          return toolError('ros2_install', command, 'SESSION_START_FAILED', detail || 'PTY 会话启动失败（需要 python3）')
        }
        return okResult('ros2_install', command, {
          started: true, session: sid, action,
          next: '使用 send 发送菜单数字（如 "1" 选择一键安装ROS），status 查看输出，stop 取消。',
          fishros: FISHROS_INSTALL_URL,
        })
      }

      if (!session) {
        return toolError('ros2_install', command, 'SESSION_REQUIRED', 'send/status/stop 需要 session（start 返回的会话 id）')
      }
      // A session id becomes `$TMPDIR/dsh-ros2/pty/<sid>.{in,out,meta}`, so it
      // must be ONE safe path component: an unvalidated `../..` (or an absolute
      // path, which `os.path.join` returns verbatim) escaped the session
      // directory and let send/status/stop append to, truncate or read any
      // path ending in those three suffixes. Rejected here so the helper is
      // never spawned; `pty_session.py` re-checks at the filesystem call.
      if (!isSafePathComponent(session)) {
        return toolError('ros2_install', command, 'INVALID_SESSION',
          `非法会话 id ${session}：只允许字母/数字/._-，且不得含路径分隔符或 ..`)
      }
      const helper = ptyHelperPath()
      const dir = ptyDir()
      // `<sid>.in` is the stdin of the process being driven, so the directory
      // holding it is a command channel: a fixed name under the temp root may
      // have been created by someone else, and then read/replace is theirs.
      const ptyDirOk = await ensurePrivateRuntimeDir(dir, { label: 'PTY 会话目录' })
      if (!ptyDirOk.ok) return toolError('ros2_install', command, ptyDirOk.code, ptyDirOk.reason)
      if (action === 'send') {
        const input = String(params.input ?? '')
        // `--dir` must precede the action: the helper's `rest` is a REMAINDER,
        // so a flag written after the session id is captured verbatim. Written
        // after, `--dir` was delivered to the installer as an argument instead
        // of selecting the directory.
        const r = await execFileP('python3', [helper, '--dir', dir, 'send', session, '--', input])
        if (!r.ok) return toolError('ros2_install', command, 'SEND_FAILED', r.stderr.trim())
        return okResult('ros2_install', command, { session, action, sent: input, hint: '继续用 status 查看菜单响应' })
      }
      if (action === 'status') {
        const r = await execFileP('python3', [helper, '--dir', dir, 'status', session])
        // A helper that refuses its own arguments (exit 2) must not be read as
        // "state unknown": that would turn a wiring regression into a silent
        // no-output session.
        if (!r.ok) return toolError('ros2_install', command, 'STATUS_FAILED', r.stderr.trim() || '读取 PTY 会话状态失败')
        const lines = r.stdout.split('\n').filter((l) => l.length > 0)
        const stateLine = lines.find((l) => l.startsWith('STATE '))
        const state = stateLine ? stateLine.replace('STATE ', '') : 'unknown'
        const output = lines.filter((l) => !l.startsWith('STATE ')).slice(-20).join('\n')
        return okResult('ros2_install', command, { session, action, state, output })
      }
      if (action === 'stop') {
        const r = await execFileP('python3', [helper, '--dir', dir, 'stop', session])
        if (!r.ok) return toolError('ros2_install', command, 'STOP_FAILED', r.stderr.trim() || '停止 PTY 会话失败')
        return okResult('ros2_install', command, { session, action, stopped: true })
      }
      return toolError('ros2_install', command, 'BAD_ACTION', `未知 action: ${action}`)
    },
  })
}

function makeLaunchTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_launch',
    description: 'Launch a ROS2 launch file as a background job (`ros2 launch <package> <launch_file> [extra args]`). Long-running: starts a background job (returns jobId), track with ros2_job_status and stop with the DSH job controls. Requires approval.',
    parameters: {
      package: { type: 'string', required: true, description: 'Launch package name (e.g. lite_moveit2).' },
      launch: { type: 'string', required: true, description: 'Launch file name (e.g. demo.launch.py).' },
      args: { type: 'string', default: '', description: 'Extra arguments appended after the launch file.' },
      cwd: { type: 'string', default: '', description: 'Working directory (default: plugin workspaceRoot, else this process\'s cwd; the prompt names the resolved directory).' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const pkg = strOrUndefined(params.package) ?? ''
      const launch = strOrUndefined(params.launch) ?? ''
      if (!pkg || !launch) return toolError('ros2_launch', 'ros2_launch', 'MISSING_PARAM', 'package 与 launch 必填')
      const extra = strOrUndefined(params.args)?.split(/\s+/).filter(Boolean) ?? []
      const launchArgs = ['launch', pkg, launch, ...extra]
      const command = `ros2 ${launchArgs.join(' ')}`
      // `cwd` decides where the launch process runs, and `args` routinely carry
      // relative paths that only mean something from there — so the prompt must
      // name it, exactly as `ros2_bag_record` and `ros2_colcon_build` do.
      // Round 35 measured this gap and left it open on purpose; round 36 closes
      // it rather than leaving a known inconsistency in the same sentence.
      // Round 39: the claim "默认工作目录（插件 workspaceRoot）" was false — the
      // background seam ignored workspaceRoot and used the host's cwd — so the
      // resolved directory is named, and the same string is passed to the child.
      const launchCwd = resolveWorkingDirectory(strOrUndefined(params.cwd), deps.workspaceRoot)
      const approval = await requestApproval(deps, exec, 'ros2_launch',
        `将以后台任务启动 launch：${command}（cwd: ${launchCwd}；持续运行，用 DSH job 控制停止）`)
      if (!approval.allowed) return deniedResult('ros2_launch', command, approval.outcome)
      if (!deps.jobs) return toolError('ros2_launch', command, 'JOBS_UNAVAILABLE', '后台任务服务不可用（需要 DSH jobs 支持）')
      const childEnv = await childEnvFor(deps)
      let jobId: string
      let hooks: JobHooks | undefined
      try {
        jobId = deps.jobs.start({
          owner: exec.agent,
          kind: 'ros2-launch',
          label: `${pkg}/${launch}`,
          outputLimitBytes: 16 * 1024 * 1024,
          run: () => (hooks = spawnRosJob('ros2', launchArgs, {
            childEnv,
            ...seamOptionsFor(deps),
            cwd: launchCwd,
            outputLimitBytes: 16 * 1024 * 1024,
          })),
        })
      } catch (error) {
        return toolError('ros2_launch', command, 'JOB_START_FAILED', error instanceof Error ? error.message : String(error))
      }
      const start = await settleJobStart(hooks)
      if (start.status !== 'started') {
        return toolError('ros2_launch', command, 'JOB_EXITED_EARLY',
          `launch 在启动窗口内已结束（${start.detail ?? start.status}）——通常意味着 setup 链在子进程里没生效或包不可见` +
          (start.outputTail !== undefined ? `；已捕获输出（已净化控制/方向字符）：\n${start.outputTail}` : ''))
      }
      return okResult('ros2_launch', command, {
        jobId,
        kind: 'ros2-launch',
        label: `${pkg}/${launch}`,
        status: start.status,
        ...(start.pid !== undefined ? { pid: start.pid } : {}),
        note: '查询用 ros2_job_status，停止用 DSH job 控制',
      })
    },
  })
}

function makeGuiStartTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_gui_start',
    description: 'Launch a ROS2 GUI app on the host display (RViz2 with optional -d config, rqt_graph, rqt). Sessions are tracked; close with ros2_gui_close.',
    parameters: {
      app: { type: 'string', default: 'rviz2', description: 'Preset: rviz2 | rqt_graph | rqt.' },
      label: { type: 'string', default: '', description: 'Session label (default: app name).' },
      configFile: { type: 'string', default: '', description: 'RViz2 config file (-d); a relative path is resolved once against this process\'s cwd and a leading ~ is expanded.' },
      args: { type: 'string', default: '', description: 'Extra arguments, space-separated.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args) {
      const params = args as Record<string, unknown>
      const app = strOrUndefined(params.app) ?? 'rviz2'
      const command = `gui start ${app}`
      if (!deps.gui) return toolError('ros2_gui_start', command, 'GUI_UNAVAILABLE', 'GUI 管理器未启用（插件配置缺失）')
      const preset = GUI_PRESETS[app]
      if (!preset) return toolError('ros2_gui_start', command, 'UNKNOWN_APP', `未知 app：${app}（支持 rviz2/rqt_graph/rqt）`)
      // Round 41: resolve the config path once, the same way every explicit
      // path input is resolved (the GUI child inherits this process's cwd, so
      // a relative path is unambiguous here — and `~` was never expanded).
      const configFileRaw = strOrUndefined(params.configFile)
      const configFile = configFileRaw ? resolveInputPath(configFileRaw) : undefined
      const extra = strOrUndefined(params.args)?.split(/\s+/).filter(Boolean) ?? []
      const label = strOrUndefined(params.label) ?? app
      // A GUI child is a child like any other: it gets the setup chain the run
      // seam applies plus the judged ROS_LOG_DIR (rounds 31/33 — the manager used
      // to receive `config.rosLogDir` verbatim and to be exec'd on bare PATH).
      const guiEnv = await guiChildEnv(deps)
      const result = await deps.gui.start({
        label,
        bin: preset.bin,
        args: preset.args(configFile, extra),
        windowTitle: preset.windowTitle,
        env: guiEnv,
      })
      if (!result.ok) return toolError('ros2_gui_start', command, 'START_FAILED', result.error)
      const value: ToolResult = {
        ok: true,
        tool: 'ros2_gui_start',
        command,
        data: { started: true, session: sessionToJson(result.session) },
      }
      return value
    },
  })
}

function makeGuiListTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_gui_list',
    description: 'List tracked GUI sessions and, optionally, all X11 windows (wmctrl -lG).',
    parameters: {
      windows: { type: 'boolean', default: true, description: 'Also list X11 windows.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args) {
      const params = args as Record<string, unknown>
      const command = 'gui list'
      const withWindows = params.windows !== false
      const sessions = deps.gui ? deps.gui.list().map(sessionToJson) : []
      const windows = deps.gui && withWindows ? (await deps.gui.listWindows()).map(windowToJson) : []
      const value: ToolResult = { ok: true, tool: 'ros2_gui_list', command, data: { sessions, ...(withWindows ? { windows } : {}) } }
      return value
    },
  })
}

function makeGuiCloseTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_gui_close',
    description: 'Close a tracked GUI session by label (SIGTERM to the whole process group, SIGKILL fallback after a grace period — some Qt apps ignore SIGTERM). List labels with ros2_gui_list.',
    parameters: {
      label: { type: 'string', required: true, description: 'Session label, e.g. rviz2.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args) {
      const params = args as Record<string, unknown>
      const label = String(params.label)
      const command = `gui close ${label}`
      if (!deps.gui) return toolError('ros2_gui_close', command, 'GUI_UNAVAILABLE', 'GUI 管理器未启用')
      const closed = await deps.gui.close(label)
      const value: ToolResult = { ok: true, tool: 'ros2_gui_close', command, data: { closed, label } }
      return value
    },
  })
}

/**
 * Decide where a capture may be written, asking for approval when it leaves
 * the capture directory.
 *
 * The write itself stays unapproved in the common case (a filename under the
 * screenshot dir, which is where every screenshot has always gone). Absolute
 * paths elsewhere are what needed a gate: measured against the old code,
 * `output: '/home/<user>/…/index.html'` was accepted verbatim and overwritten
 * with PNG bytes, and `output: '../../etc/evil.png'` escaped the directory.
 * Symlinks, directories, hardlinked files, a missing parent and a non-image
 * extension are refused outright — an approval cannot make those safe, because
 * the link (or the inode) can be swapped after the check.
 */
async function gateCaptureOutput(
  deps: CoreToolDeps,
  exec: { agent?: unknown; signal?: AbortSignal },
  toolName: string,
  command: string,
  dir: string,
  output: string,
): Promise<{ ok: true; path: string } | { ok: false; result: ToolResult }> {
  const decision = await assessCaptureOutput(output, { captureDir: dir, extensions: ['.png'] })
  if (!decision.ok) return { ok: false, result: toolError(toolName, command, decision.code, decision.reason) }
  if (decision.confined) return { ok: true, path: decision.path }
  const overwrite = decision.notes.length > 0 ? `（${decision.notes.join('；')}）` : ''
  const approval = await requestApproval(
    deps,
    exec,
    toolName,
    `将把 PNG 写到截图目录 ${dir} 之外的路径 ${decision.path}${overwrite}。图片字节会创建/覆盖该文件——无审批的任意路径写入正是这道门要拦的事。是否继续？`,
  )
  if (!approval.allowed) return { ok: false, result: deniedResult(toolName, command, approval.outcome) }
  return { ok: true, path: decision.path }
}

function makeScreenshotTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_screenshot',
    description: 'Capture the X11 screen (or a window whose title contains windowTitle) to a PNG file. Returns the image path for ros2_vision_describe or attachments.',
    parameters: {
      windowTitle: { type: 'string', default: '', description: 'Optional window title substring; empty = full screen.' },
      output: { type: 'string', default: '', description: 'Output path (absolute, or filename under the screenshot dir); a leading ~ is expanded to the home directory.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const command = 'screenshot'
      if (!deps.gui) return toolError('ros2_screenshot', command, 'GUI_UNAVAILABLE', 'GUI 管理器未启用')
      const gate = await gateCaptureOutput(
        deps, exec, 'ros2_screenshot', command, deps.gui.captureDir,
        strOrUndefined(params.output) ?? `screen_${Date.now()}.png`,
      )
      if (!gate.ok) return gate.result
      const result = await deps.gui.capture({ windowTitle: strOrUndefined(params.windowTitle), output: gate.path })
      if (!result.ok) return toolError('ros2_screenshot', command, 'CAPTURE_FAILED', result.error ?? '截图失败')
      const value: ToolResult = { ok: true, tool: 'ros2_screenshot', command, data: { path: result.path, note: '可传给 ros2_vision_describe 读取，或在对话中引用图片路径' } }
      return value
    },
  })
}

function makeGuiObserveTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_gui_observe',
    description: 'Observe a GUI app: ensure it is running (start if needed), capture a screenshot, and return the multimodal description of what is on screen.',
    parameters: {
      app: { type: 'string', default: 'rviz2', description: 'Preset: rviz2 | rqt_graph | rqt.' },
      label: { type: 'string', default: '', description: 'Session label (default: app name).' },
      windowTitle: { type: 'string', default: '', description: 'Window title substring to capture (default: label).' },
      prompt: { type: 'string', default: '', description: 'Optional instruction for the vision model.' },
      output: { type: 'string', default: '', description: 'Screenshot output path (optional); a leading ~ is expanded to the home directory.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const app = strOrUndefined(params.app) ?? 'rviz2'
      const label = strOrUndefined(params.label) ?? app
      const command = `gui observe ${app}`
      if (!deps.gui) return toolError('ros2_gui_observe', command, 'GUI_UNAVAILABLE', 'GUI 管理器未启用')
      const preset = GUI_PRESETS[app]
      if (!preset) return toolError('ros2_gui_observe', command, 'UNKNOWN_APP', `未知 app：${app}`)
      // Decide the destination BEFORE launching a window for it.
      const gate = await gateCaptureOutput(
        deps, exec, 'ros2_gui_observe', command, deps.gui.captureDir,
        strOrUndefined(params.output) ?? `screen_${Date.now()}.png`,
      )
      if (!gate.ok) return gate.result
      if (deps.gui.list().every((s) => s.label !== label)) {
        const guiEnv = await guiChildEnv(deps)
        const started = await deps.gui.start({
          label,
          bin: preset.bin,
          args: preset.args(undefined, []),
          windowTitle: preset.windowTitle,
          env: guiEnv,
        })
        if (!started.ok) return toolError('ros2_gui_observe', command, 'START_FAILED', started.error)
      }
      // Wait briefly for the window to map, then capture.
      await new Promise((resolve) => setTimeout(resolve, 500))
      const windowTitle = strOrUndefined(params.windowTitle) ?? label
      const captured = await deps.gui.capture({ windowTitle, output: gate.path })
      if (!captured.ok) {
        // Fall back to a full-screen capture so observation still works.
        const full = await deps.gui.capture({ output: gate.path })
        if (!full.ok) return toolError('ros2_gui_observe', command, 'CAPTURE_FAILED', captured.error ?? full.error ?? '截图失败')
        const value: ToolResult = { ok: true, tool: 'ros2_gui_observe', command, data: { label, imagePath: full.path, warning: captured.error ?? '窗口未匹配，已截全屏' } }
        return value
      }
      if (!deps.vision) {
        const value: ToolResult = { ok: true, tool: 'ros2_gui_observe', command, data: { label, imagePath: captured.path, note: '视觉服务未启用，仅完成截图' } }
        return value
      }
      const prompt = strOrUndefined(params.prompt) ?? 'Describe what is shown in this GUI: transforms, robot state, graph topology, warnings or errors.'
      try {
        const description = await deps.vision.describe(captured.path, prompt, { signal: exec.signal })
        const value: ToolResult = { ok: true, tool: 'ros2_gui_observe', command, data: { label, imagePath: captured.path, description } }
        return value
      } catch (error) {
        const value: ToolResult = {
          ok: true,
          tool: 'ros2_gui_observe',
          command,
          data: { label, imagePath: captured.path, note: '截图成功但视觉描述失败', error: error instanceof Error ? error.message : String(error) },
        }
        return value
      }
    },
  })
}

function makeGuiInteractTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_gui_interact',
    description: 'Unified xdotool interaction on the host display: action=click (mouse click/scroll: button 1 left, 2 middle, 3 right, 4 scroll up, 5 scroll down; count repeats), action=drag (press-drag-release: RViz2 view control, left-drag orbit / middle-drag pan / right-drag zoom), action=key (key combos like "ctrl+shift+r" or typed text). With windowTitle the pointer/coordinates are relative to that window (default: its center); without it they are absolute (drag start defaults to the current pointer). Confined to allowlisted application windows (default rviz2/rqt/rqt_graph, see `guiAllowedApplications`); interaction outside that allowlist — including omitting windowTitle — requires approval. Requires xdotool.',
    parameters: {
      action: { type: 'string', enum: ['click', 'drag', 'key'], description: 'Interaction kind: click | drag | key.' },
      windowTitle: { type: 'string', default: '', description: 'Optional window title substring; activates it first and makes coordinates window-relative.' },
      // click
      x: { type: 'number', default: 0, description: 'Click X (window-relative when windowTitle set, else absolute). Empty = window center.' },
      y: { type: 'number', default: 0, description: 'Click Y (see x).' },
      button: { type: 'number', default: 1, description: 'Mouse button: 1 left, 2 middle, 3 right, 4 scroll up, 5 scroll down.' },
      count: { type: 'number', default: 1, description: 'Click repeat count (scroll notches for buttons 4/5).' },
      // drag
      fromX: { type: 'number', default: 0, description: 'Drag start X (default: window center / current pointer).' },
      fromY: { type: 'number', default: 0, description: 'Drag start Y.' },
      toX: { type: 'number', default: 0, description: 'Drag end X (window-relative or absolute, matching fromX).' },
      toY: { type: 'number', default: 0, description: 'Drag end Y.' },
      steps: { type: 'number', default: 10, description: 'Drag intermediate moves (default 10).' },
      pauseMs: { type: 'number', default: 20, description: 'Drag pause between steps in ms.' },
      // key
      keys: { type: 'string', default: '', description: 'Key or combo, e.g. ctrl+shift+r; multiple combos space-separated (action=key, exclusive with text).' },
      text: { type: 'string', default: '', description: 'Literal text to type (action=key, exclusive with keys).' },
      delayMs: { type: 'number', default: 0, description: 'Key delay between keys in ms.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const action = String(params.action ?? '')
      if (!deps.gui) return toolError('ros2_gui_interact', `xdotool ${action}`, 'GUI_UNAVAILABLE', 'GUI 管理器未启用')
      // Confine interaction to allowlisted application windows. xdotool can type
      // arbitrary text into whatever window is focused, so an unconfined target
      // is a host-level input-injection path (a terminal receives keystrokes) —
      // it must not run silently. Anything outside the allowlist asks the user
      // first; with no approval service that is a denial (`requestApproval` is
      // fail-closed), so this can never widen the surface on its own.
      const windowTitle = strOrUndefined(params.windowTitle)
      const target = await deps.gui.classifyInteraction(windowTitle)
      if (target.kind === 'not-found') {
        return toolError('ros2_gui_interact', `xdotool ${action}`, 'INTERACT_FAILED', target.reason)
      }
      if (target.kind === 'unconfined') {
        const approval = await requestApproval(
          deps,
          exec,
          'ros2_gui_interact',
          `将向非白名单目标发送 X11 输入（${target.reason}）。动作：${action}。` +
            '注意：按键/文本会进入目标窗口，若为终端等同于在该主机执行命令。是否继续？',
        )
        if (!approval.allowed) return deniedResult('ros2_gui_interact', `xdotool ${action}`, approval.outcome)
      }
      if (action === 'click') {
        const button = numOrUndefined(params.button) ?? 1
        const command = `xdotool click ${button}`
        const result = await deps.gui.click({
          windowTitle,
          x: numOrUndefined(params.x),
          y: numOrUndefined(params.y),
          button,
          count: numOrUndefined(params.count) ?? 1,
        })
        if (!result.ok) return toolError('ros2_gui_interact', command, 'INTERACT_FAILED', result.error)
        return { ok: true, tool: 'ros2_gui_interact', command, data: jsonOf(result.data) }
      }
      if (action === 'drag') {
        const toX = numOrUndefined(params.toX)
        const toY = numOrUndefined(params.toY)
        const command = 'xdotool drag'
        if (toX === undefined || toY === undefined) {
          return toolError('ros2_gui_interact', command, 'INVALID_INPUT', '需要 toX/toY 终点坐标')
        }
        const result = await deps.gui.drag({
          windowTitle,
          fromX: numOrUndefined(params.fromX),
          fromY: numOrUndefined(params.fromY),
          toX,
          toY,
          steps: numOrUndefined(params.steps),
          button: numOrUndefined(params.button),
          pauseMs: numOrUndefined(params.pauseMs),
        })
        if (!result.ok) return toolError('ros2_gui_interact', command, 'INTERACT_FAILED', result.error)
        return { ok: true, tool: 'ros2_gui_interact', command, data: jsonOf(result.data) }
      }
      if (action === 'key') {
        const keys = strOrUndefined(params.keys)
        const text = typeof params.text === 'string' && params.text.length > 0 ? params.text : undefined
        const command = keys ? `xdotool key ${keys}` : text !== undefined ? `xdotool type ${text}` : 'xdotool key/type'
        if (keys && text !== undefined) {
          return toolError('ros2_gui_interact', command, 'INVALID_INPUT', 'keys 与 text 只能二选一')
        }
        if (!keys && text === undefined) {
          return toolError('ros2_gui_interact', command, 'INVALID_INPUT', '需要 keys 或 text')
        }
        const result = await deps.gui.key({
          windowTitle,
          keys,
          text,
          delayMs: numOrUndefined(params.delayMs),
        })
        if (!result.ok) return toolError('ros2_gui_interact', command, 'INTERACT_FAILED', result.error)
        return { ok: true, tool: 'ros2_gui_interact', command, data: jsonOf(result.data) }
      }
      return toolError('ros2_gui_interact', 'xdotool', 'INVALID_INPUT', `action 必须为 click|drag|key，收到 "${action}"`)
    },
  })
}

export function createRos2Tools(deps: ToolDeps) {
  const coreDeps = deps as CoreToolDeps
  const tools = [
    ros2Tool(deps, {
      name: 'ros2_pkg_list',
      description: 'List installed ROS2 packages (`ros2 pkg list`), optionally filtered by substring.',
      parameters: {
        search: { type: 'string', default: '', description: 'Optional substring filter applied client-side.' },
      },
      buildArgs: () => ['pkg', 'list'],
      parse: (res, params) => {
        const all = parseLines(res.stdout)
        const search = typeof params.search === 'string' ? params.search.trim() : ''
        const packages = search.length > 0 ? all.filter((name) => name.includes(search)) : all
        return { packages, count: packages.length, total: all.length }
      },
    }),
    ros2Tool(deps, {
      name: 'ros2_colcon_list',
      description: 'List packages in a colcon workspace (`colcon list`). Use cwd to point at the workspace root.',
      bin: 'colcon',
      parameters: {
        cwd: { type: 'string', default: '', description: 'Workspace root directory (default: plugin workspaceRoot, else this process\'s cwd).' },
      },
      buildArgs: () => ['list'],
      runOpts: (params) => ({ cwd: strOrUndefined(params.cwd) }),
      parse: (res) => {
        const packages = parseLines(res.stdout)
        return { packages, count: packages.length }
      },
    }),
    ros2Tool(deps, {
      name: 'ros2_rosdep_check',
      description: 'Check package dependencies with rosdep (`rosdep check --from-paths <paths> --ignore-src`). Exit 1 with a report means missing dependencies — returned as a finding, not an error.',
      bin: 'rosdep',
      parameters: {
        paths: { type: 'string', default: 'src', description: 'Paths to scan (default: src).' },
        rosdistro: { type: 'string', default: '', description: 'Optional --rosdistro override.' },
        cwd: { type: 'string', default: '', description: 'Workspace root directory.' },
      },
      buildArgs: (params) => [
        'check', '--from-paths', strOrUndefined(params.paths) ?? 'src', '--ignore-src',
        ...(strOrUndefined(params.rosdistro) ? ['--rosdistro', strOrUndefined(params.rosdistro)!] : []),
      ],
      runOpts: (params) => ({ cwd: strOrUndefined(params.cwd) }),
      parse: (res) => ({ status: 'ok', report: res.stdout.trim() }),
      onNonZero: (res) => ({ status: 'missing', exitCode: res.exitCode, report: (res.stdout + '\n' + res.stderr).trim() }),
    }),
    ros2Tool(deps, {
      name: 'ros2_node_list',
      description: 'List running ROS2 node names (`ros2 node list`). For more than names, use `ros2_topology` — one call returns every node with its pub/sub/services.',
      buildArgs: () => ['node', 'list'],
      parse: (res) => {
        const nodes = parseLines(res.stdout)
        return { nodes, count: nodes.length }
      },
    }),
    ros2Tool(deps, {
      name: 'ros2_node_info',
      description: 'Inspect ONE node in detail: subscribers, publishers, services and actions (`ros2 node info <node>`). For several nodes, prefer `ros2_topology` with node: "a,b" — one call instead of one per node.',
      parameters: {
        node: { type: 'string', required: true, description: 'Node name, e.g. /controller_manager.' },
        verbose: { type: 'boolean', default: false, description: 'Include full interface types (-v).' },
      },
      buildArgs: (params) => ['node', 'info', String(params.node), ...(params.verbose ? ['-v'] : [])],
      parse: (res, params) => parseNodeInfo(res.stdout, String(params.node)),
    }),
    ros2Tool(deps, {
      name: 'ros2_topic_list',
      description: 'List ROS2 topics with types (`ros2 topic list -t`). `ros2_topology` also carries pub/sub counts and live rates for every topic in one call.',
      buildArgs: () => ['topic', 'list', '-t'],
      parse: (res) => {
        const topics = parseTopicList(res.stdout)
        return { topics, count: topics.length }
      },
    }),
    ros2Tool(deps, {
      name: 'ros2_topic_find',
      description: 'Find topics by message type (`ros2 topic find <type>`), e.g. sensor_msgs/msg/Image.',
      parameters: {
        type: { type: 'string', required: true, description: 'Message type, e.g. sensor_msgs/msg/Image.' },
      },
      buildArgs: (params) => ['topic', 'find', String(params.type)],
      parse: (res) => {
        const topics = parseLines(res.stdout)
        return { type: '', topics, count: topics.length }
      },
    }),
    ros2Tool(deps, {
      name: 'ros2_topic_info',
      description: 'Show topic metadata: type, publisher/subscriber counts and QoS (`ros2 topic info <topic> [-v]`). `ros2_topic_sample` returns this plus a live message and its rate in one call.',
      parameters: {
        topic: { type: 'string', required: true, description: 'Topic name, e.g. /joint_states.' },
        verbose: { type: 'boolean', default: false, description: 'Detailed QoS and participant info (-v).' },
      },
      buildArgs: (params) => ['topic', 'info', String(params.topic), ...(params.verbose ? ['-v'] : [])],
      parse: (res) => ({ lines: parseLines(res.stdout) }),
    }),
    ros2Tool(deps, {
      name: 'ros2_topic_echo',
      description: 'Sample one message from a topic (`ros2 topic echo <topic> --once`). Returns parsed JSON when possible. QoS overrides (--qos-reliability / --qos-durability) let you read TRANSIENT_LOCAL latched topics that volatile subscribers would miss; `qosDurability: "transient_local"` also asks for reliable delivery, because naming only the durability leaves reliability at BEST_EFFORT and TRANSIENT_LOCAL + BEST_EFFORT matches no publisher. For message + rate + pub/sub counts together, use `ros2_topic_sample`.',
      parameters: {
        topic: { type: 'string', required: true, description: 'Topic name, e.g. /joint_states.' },
        field: { type: 'string', default: '', description: 'Optional YAML field path to print, e.g. position.' },
        timeoutMs: { type: 'number', default: 8000, description: 'How long to wait for one message (ms).' },
        qosReliability: { type: 'string', default: '', description: 'QoS reliability override: reliable | best_effort (empty = ros2 default, or reliable when qosDurability is transient_local).' },
        qosDurability: { type: 'string', default: '', description: 'QoS durability override: transient_local | volatile (empty = ros2 default). Use transient_local to read latched topics — reliability is then set to reliable for you, because that pairing is the one DDS will match.' },
      },
      buildArgs: (params) => {
        const reliability = strOrUndefined(params.qosReliability)
        const durability = strOrUndefined(params.qosDurability)
        return [
          'topic', 'echo', String(params.topic),
          ...(strOrUndefined(params.field) ? ['--field', strOrUndefined(params.field)!] : []),
          // Round 37, measured on Jazzy with a latched publisher that publishes
          // once and stays alive (the documented shape of /safety/state and
          // /tf_static): `--once` alone reads it, `--qos-durability
          // transient_local` alone times out. Reason: naming one QoS dimension
          // leaves the other at the CLI's system default, and the resulting
          // request is BEST_EFFORT + TRANSIENT_LOCAL (`ros2 topic info -v`
          // shows exactly that profile for the waiting reader), which DDS never
          // matches — transient-local delivery requires RELIABLE. So the
          // documented recipe "use transient_local to read latched topics" did
          // not work, and the skills handed it to agents for /tf_static.
          // Asking for RELIABLE only in the transient_local case keeps the
          // deliberate `volatile` case alone: a caller reading a best-effort
          // sensor topic with `qosDurability: "volatile"` still matches it.
          ...(reliability !== undefined
            ? ['--qos-reliability', reliability]
            : durability === 'transient_local' ? ['--qos-reliability', 'reliable'] : []),
          ...(durability !== undefined ? ['--qos-durability', durability] : []),
          '--once',
        ]
      },
      runOpts: (params) => ({ timeoutMs: numOrUndefined(params.timeoutMs) ?? 8000 }),
      parse: (res) => parseJsonOrRaw(res.stdout),
      onNonZero: (res) => ({ message: 'no sample received', detail: res.stderr.trim() || res.stdout.trim() }),
    }),
    ros2Tool(deps, {
      name: 'ros2_service_list',
      description: 'List ROS2 services with types (`ros2 service list -t`).',
      buildArgs: () => ['service', 'list', '-t'],
      parse: (res) => {
        const services = parseTopicList(res.stdout)
        return { services, count: services.length }
      },
    }),
    ros2Tool(deps, {
      name: 'ros2_action_list',
      description: 'List ROS2 actions with types (`ros2 action list -t`).',
      buildArgs: () => ['action', 'list', '-t'],
      parse: (res) => {
        const actions = parseTopicList(res.stdout)
        return { actions, count: actions.length }
      },
    }),
    ros2Tool(deps, {
      name: 'ros2_action_info',
      description: 'Show the type and status of an action (`ros2 action info <action>`).',
      parameters: {
        action: { type: 'string', required: true, description: 'Action name, e.g. /move.' },
      },
      buildArgs: (params) => ['action', 'info', String(params.action)],
      parse: (res) => ({ output: res.stdout.trim() }),
    }),
    ros2Tool(deps, {
      name: 'ros2_service_type',
      description: 'Show the type of a service (`ros2 service type <service>`).',
      parameters: {
        service: { type: 'string', required: true, description: 'Service name, e.g. /clear.' },
      },
      buildArgs: (params) => ['service', 'type', String(params.service)],
      parse: (res) => ({ type: res.stdout.trim() }),
    }),
    ros2Tool(deps, {
      name: 'ros2_service_find',
      description: 'Find services by type (`ros2 service find <type>`), e.g. std_srvs/srv/Empty.',
      parameters: {
        type: { type: 'string', required: true, description: 'Service type.' },
      },
      buildArgs: (params) => ['service', 'find', String(params.type)],
      parse: (res) => {
        const services = parseLines(res.stdout)
        return { services, count: services.length }
      },
    }),
    ros2Tool(deps, {
      name: 'ros2_action_type',
      description: 'Show the type of an action (`ros2 action type <action>`).',
      parameters: {
        action: { type: 'string', required: true, description: 'Action name, e.g. /move.' },
      },
      buildArgs: (params) => ['action', 'type', String(params.action)],
      parse: (res) => ({ type: res.stdout.trim() }),
    }),
    ros2Tool(deps, {
      name: 'ros2_pkg_prefix',
      description: 'Show the install prefix of a package (`ros2 pkg prefix <pkg>`).',
      parameters: {
        package: { type: 'string', required: true, description: 'Package name.' },
      },
      buildArgs: (params) => ['pkg', 'prefix', String(params.package)],
      parse: (res) => ({ prefix: res.stdout.trim() }),
    }),
    ros2Tool(deps, {
      name: 'ros2_pkg_executables',
      description: 'List executables of a package (or all packages) (`ros2 pkg executables [pkg]`).',
      parameters: {
        package: { type: 'string', default: '', description: 'Package name (empty = all packages).' },
      },
      buildArgs: (params) => ['pkg', 'executables', ...(strOrUndefined(params.package) ? [strOrUndefined(params.package)!] : [])],
      parse: (res) => {
        const executables = []
        for (const line of parseLines(res.stdout)) {
          const m = /^(\S+)\s+(\S+)$/.exec(line)
          if (m && m[1] !== undefined && m[2] !== undefined) executables.push({ package: m[1], executable: m[2] })
        }
        return { executables, count: executables.length }
      },
    }),
    ros2Tool(deps, {
      name: 'ros2_param_list',
      description: 'List parameters of a node (`ros2 param list <node>`).',
      parameters: {
        node: { type: 'string', required: true, description: 'Node name, e.g. /controller_manager.' },
      },
      buildArgs: (params) => ['param', 'list', String(params.node)],
      parse: (res) => {
        const parameters = parseLines(res.stdout)
        return { parameters, count: parameters.length }
      },
    }),
    ros2Tool(deps, {
      name: 'ros2_param_get',
      description: 'Read a parameter value (`ros2 param get <node> <param>`).',
      parameters: {
        node: { type: 'string', required: true, description: 'Node name, e.g. /controller_manager.' },
        param: { type: 'string', required: true, description: 'Parameter name.' },
      },
      buildArgs: (params) => ['param', 'get', String(params.node), String(params.param)],
      parse: (res) => {
        const m = /^\w+ value is:\s*(.+)$/im.exec(res.stdout)
        return { ...(m && m[1] !== undefined ? { value: m[1].trim() } : { value: res.stdout.trim() }) }
      },
    }),
    ros2Tool(deps, {
      name: 'ros2_param_dump',
      description: 'Dump all parameters of a node (`ros2 param dump <node>`) as key/value lines.',
      parameters: {
        node: { type: 'string', required: true, description: 'Node name, e.g. /controller_manager.' },
      },
      buildArgs: (params) => ['param', 'dump', String(params.node)],
      parse: (res) => ({ parameters: res.stdout.trim(), node: '' }),
    }),
    ros2Tool(deps, {
      name: 'ros2_interface_show',
      description: 'Show the full field definition of a ROS2 interface type (`ros2 interface show <type>`), e.g. sensor_msgs/msg/JointState.',
      parameters: {
        type: { type: 'string', required: true, description: 'Interface type, e.g. sensor_msgs/msg/JointState.' },
      },
      buildArgs: (params) => ['interface', 'show', String(params.type)],
      parse: (res) => ({ definition: res.stdout.trim() }),
    }),
    ros2Tool(deps, {
      name: 'ros2_interface_list',
      description: 'List all available interface types (`ros2 interface list`).',
      buildArgs: () => ['interface', 'list'],
      parse: (res) => {
        const interfaces = parseLines(res.stdout)
        return { interfaces, count: interfaces.length }
      },
    }),
    ros2Tool(deps, {
      name: 'ros2_interface_prototype',
      description: 'Show the default-value prototype of an interface type (`ros2 interface prototype <type>`).',
      parameters: {
        type: { type: 'string', required: true, description: 'Interface type, e.g. sensor_msgs/msg/JointState.' },
      },
      buildArgs: (params) => ['interface', 'prototype', String(params.type)],
      parse: (res) => ({ prototype: res.stdout.trim() }),
    }),
    ros2Tool(deps, {
      name: 'ros2_interface_package',
      description: 'List interface types defined in a package (`ros2 interface package <pkg>`).',
      parameters: {
        package: { type: 'string', required: true, description: 'Package name, e.g. std_msgs.' },
      },
      buildArgs: (params) => ['interface', 'package', String(params.package)],
      parse: (res) => {
        const interfaces = parseLines(res.stdout)
        return { interfaces, count: interfaces.length }
      },
    }),
    ros2Tool(deps, {
      name: 'ros2_tf_list',
      description:
        'List TF tree edges by sampling both /tf (dynamic) and the latched /tf_static in one process, so static and dynamic frames are reported together.',
      bin: 'python3',
      buildArgs: () => [topologyHelperPath(), '--tf', '--tf-timeout', TF_LISTEN_SECONDS],
      runOpts: () => ({ timeoutMs: 30000 }),
      parse: (res) => {
        const frames = tfFramesOf(parseJsonOrRaw(res.stdout)).map(framePair)
        return {
          frames,
          count: frames.length,
          static: frames.filter((f) => f.static).length,
          dynamic: frames.filter((f) => !f.static).length,
        }
      },
      onNonZero: (res) => ({ frames: [], count: 0, message: 'TF snapshot failed', detail: res.stderr.trim() || res.stdout.trim() }),
    }),
    ros2Tool(deps, {
      name: 'ros2_tf_echo',
      description:
        'Look up the transform between two frames by sampling /tf and /tf_static in one process. Returns translation and rotation, and resolves the inverse edge when only that one exists.',
      parameters: {
        target: { type: 'string', required: true, description: 'Target (child) frame, e.g. /base_link.' },
        source: { type: 'string', required: true, description: 'Source (parent) frame, e.g. /map.' },
      },
      bin: 'python3',
      buildArgs: () => [topologyHelperPath(), '--tf', '--tf-timeout', TF_LISTEN_SECONDS],
      runOpts: () => ({ timeoutMs: 30000 }),
      parse: (res, params) => {
        const target = String(params.target).replace(/^\//, '')
        const source = String(params.source).replace(/^\//, '')
        const frames = tfFramesOf(parseJsonOrRaw(res.stdout))
        const direct = frames.find((f) => f.child === target && f.parent === source)
        if (direct) {
          const out: Record<string, JsonValue> = { found: true, ...framePair(direct) }
          out.translation = direct.translation ?? null
          out.rotation = direct.rotation ?? null
          return out
        }
        const inverse = frames.find((f) => f.child === source && f.parent === target)
        if (inverse) {
          const out: Record<string, JsonValue> = { found: true, ...framePair(inverse), inverted: true }
          out.translation = inverse.translation ?? null
          out.rotation = inverse.rotation ?? null
          return out
        }
        const missing: Record<string, JsonValue> = {
          found: false, target, source, availableFrames: frames.map(framePair),
        }
        return missing
      },
      onNonZero: (res) => ({ found: false, message: 'TF snapshot failed', detail: res.stderr.trim() || res.stdout.trim() }),
    }),
    ros2Tool(deps, {
      name: 'ros2_topology',
      description:
        'Whole-system topology snapshot in ONE call: nodes with their publishers/subscribers/services, topics with message types and pub/sub counts, services, action servers, plus optional TF frames, live publish rates and node parameters. Prefer this over several narrower calls when the question is "what does this system look like" or "what is alive".',
      bin: 'python3',
      parameters: {
        tf: { type: 'boolean', description: 'Include TF frames (samples /tf and /tf_static).' },
        rates: { type: 'boolean', description: 'Include publish rates for live topics (shares the TF listen window).' },
        params: { type: 'boolean', description: 'Include node parameters (opt-in: costs a service round-trip per node).' },
        tfTimeout: { type: 'number', description: 'Seconds to listen for TF and rates (default 4).' },
        node: { type: 'string', description: 'Comma-separated node names to report instead of every node.' },
      },
      buildArgs: (params) => {
        const args = [topologyHelperPath()]
        const window = String(params.tfTimeout ?? TF_LISTEN_SECONDS)
        if (params.tf) args.push('--tf', '--tf-timeout', window)
        if (params.rates) args.push('--rates', '--rates-window', window)
        if (params.params) args.push('--params')
        const node = typeof params.node === 'string' ? params.node.trim() : ''
        if (node) args.push('--node', node)
        return args
      },
      runOpts: () => ({ timeoutMs: 60000 }),
      parse: (res) => parseJsonOrRaw(res.stdout),
      onNonZero: (res) => ({ ok: false, message: 'topology snapshot failed', detail: res.stderr.trim() || res.stdout.trim() }),
    }),
    ros2Tool(deps, {
      name: 'ros2_topic_sample',
      description:
        'Sample one or more topics in ONE call: message type, publisher/subscriber counts, measured publish rate and the latest message payload. This is `ros2_topic_info` + `ros2_topic_echo` + `ros2_topic_hz` in a single round-trip; call those separately when you only need one of the three.',
      bin: 'python3',
      parameters: {
        topic: { type: 'string', required: true, description: 'Topic name, or several comma-separated, e.g. "/chatter,/cmd_vel".' },
        windowS: { type: 'number', description: 'Seconds to listen for messages (default 4).' },
      },
      buildArgs: (params) => [
        topologyHelperPath(),
        '--sample', String(params.topic),
        '--sample-window', String(params.windowS ?? '4'),
      ],
      runOpts: () => ({ timeoutMs: 60000 }),
      parse: (res) => {
        const value = parseJsonOrRaw(res.stdout)
        const samples = (value as { samples?: unknown } | null)?.samples
        if (samples === undefined || samples === null) return value
        const out: Record<string, JsonValue> = { samples: samples as JsonValue }
        out.count = Object.keys(samples as Record<string, unknown>).length
        return out
      },
      onNonZero: (res) => {
        const out: Record<string, JsonValue> = {
          message: 'topic sampling failed',
          detail: res.stderr.trim() || res.stdout.trim(),
        }
        out.samples = {}
        return out
      },
    }),
    ros2Tool(deps, {
      name: 'ros2_doctor',
      description: 'Run `ros2 doctor` and return its report. Non-zero exit means issues were found — returned as a finding.',
      buildArgs: () => ['doctor'],
      // doctor performs network-backed package version checks and can exceed
      // the default timeout; give it a generous budget.
      runOpts: () => ({ timeoutMs: 60000 }),
      parse: (res) => ({ report: res.stdout.trim() }),
      onNonZero: (res) => ({ issues: true, exitCode: res.exitCode, report: (res.stdout + '\n' + res.stderr).trim() }),
    }),
    ros2Tool(deps, {
      name: 'ros2_bag_info',
      description: 'Summarize a rosbag (`ros2 bag info <path>`): duration, message counts, topics and types.',
      parameters: {
        path: { type: 'string', required: true, description: 'Path to the bag directory (a relative path is resolved once against this process\'s cwd; a leading ~ is expanded).' },
      },
      // Round 41: same resolution as ros2_bag_play {path}. Before this the raw
      // string went to the child, whose cwd is the run seam default
      // (workspaceRoot when configured) — so the same relative name meant a
      // different bag in the two bag tools.
      buildArgs: (params) => ['bag', 'info', resolveInputPath(String(params.path))],
      parse: (res) => ({ info: res.stdout.trim() }),
    }),
  ]
    tools.push(makeGraphTool(coreDeps))
    tools.push(makeBuildTool(coreDeps))
    tools.push(makeRosdepInstallTool(coreDeps))
    tools.push(makeInterfaceCreateTool(coreDeps))
    tools.push(makeParamSetTool(coreDeps))
    tools.push(makeBagRecordTool(coreDeps))
    tools.push(makeBagPlayTool(coreDeps))
    tools.push(makeJobsListTool(coreDeps))
    tools.push(makeJobStatusTool(coreDeps))
    tools.push(makeRos2InstallTool(coreDeps))
    tools.push(makeLaunchTool(coreDeps))
    tools.push(makeGuiStartTool(coreDeps))
    tools.push(makeGuiListTool(coreDeps))
    tools.push(makeGuiCloseTool(coreDeps))
    tools.push(makeScreenshotTool(coreDeps))
    tools.push(makeGuiObserveTool(coreDeps))
    tools.push(makeGuiInteractTool(coreDeps))
    // Measurement / publishing / generic-execution / process-cleanup tools
    // (the "run/measure/publish" gap — previously only reachable via bash).
    tools.push(makeTopicHzTool(coreDeps))
    tools.push(makeTopicPubTool(coreDeps))
    tools.push(makeRunTool(coreDeps))
    tools.push(makeProcessCleanupTool(coreDeps))
    // 0.1.2: everyday-debugging batch 2 (measure / interact / graph control).
    tools.push(makeTopicBwTool(coreDeps))
    tools.push(makeTopicDelayTool(coreDeps))
    tools.push(makeServiceCallTool(coreDeps))
    tools.push(makeActionSendGoalTool(coreDeps))
    tools.push(makeDaemonTool(coreDeps))
    // 0.1.3: everyday-debugging batch 3 (param delete / lifecycle / components).
    tools.push(makeParamDeleteTool(coreDeps))
    tools.push(makeLifecycleTool(coreDeps))
    tools.push(makeComponentTool(coreDeps))
    // 0.1.5: environment self-healing (env_check + session workspace switch).
    tools.push(makeEnvCheckTool(coreDeps))
    tools.push(makeWorkspaceTool(coreDeps))
  return tools
}

/**
 * Reconcile the skills the mounted bundles registered against the catalogue the
 * session actually sees (issue #22, item 2).
 *
 * The bundle surface says "this process registered these names"; the catalogue
 * says which of them a session can reach. A name in the first set but not the
 * second is the exact symptom the issue reported — registered, yet absent from
 * the session's skill directory — and it is invisible from either side alone.
 *
 * Every unanswerable case is reported as unavailable *with its reason*, never as
 * a finding: a diagnostic that turns "I could not look" into "something is
 * broken" is worse than no diagnostic.
 */
async function reconcileSkillCatalogue(
  deps: CoreToolDeps,
  exec: { readonly agent?: unknown },
  registered: readonly string[],
): Promise<Record<string, unknown>> {
  const names = [...new Set(registered)].sort()
  const probe = deps.skillCatalogue
  if (probe === undefined) {
    return { available: false, reason: '该 harness 的 skills 服务没有 snapshot()，无法读取技能目录', registered: names }
  }
  if (exec.agent === undefined) {
    return { available: false, reason: '本次调用没有 agent 上下文，无法确定目录的 scope', registered: names }
  }
  try {
    // `scope` is the agent itself: the catalogue merges the global layer with
    // the viewing agent's chain, which is exactly the set that agent can invoke.
    const snapshot = await probe({ scope: exec.agent as object })
    const visible = snapshot.skills.map((skill) => skill.name)
    return {
      available: true,
      complete: snapshot.complete,
      registered: names,
      visibleCount: visible.length,
      // Only presence is compared. The catalogue legitimately holds more than
      // the bundles register (project/user skills), so counts are not evidence.
      missing: names.filter((name) => !visible.includes(name)),
    }
  } catch (error) {
    return {
      available: false,
      reason: `读取技能目录失败：${error instanceof Error ? error.message : String(error)}`,
      registered: names,
    }
  }
}

/**
 * L1: self-check the ROS2 environment resolution — which setup is sourced
 * (session override / config / auto-detected), path existence, and visible
 * packages/nodes. Read-only, no approval.
 */
function makeEnvCheckTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_env_check',
    description:
      'Self-check the ROS2 environment resolution: which setup is sourced (session override / configured rosSetup / auto-detected), whether paths exist, and what packages/nodes are visible. Also reports what each loaded dsh-ros2 bundle registered against what is now on disk — by version AND by content fingerprint (its own `lib/` plus the shared dsh-ros2-common library it loads), so a rebuild that changes no version number still shows up as stale. Read-only, no approval.',
    parameters: {},
    output: { schema: resultSchema, render: renderResult },
    async execute(_args, exec) {
      // Resolve the setup with the SAME inputs the run seam uses: `makeRun`
      // injects the configured `rosSetup` into every call, so resolving with
      // bare options here reported an auto-detected prefix while the command
      // actually ran under the configured one.
      const setup = resolveSetup({ workspaceRoot: deps.workspaceRoot, rosSetup: deps.rosSetup })
      // The probe string carries NO prefix: `deps.run` already applies the one
      // effective prefix, and baking it in here applied it a second time around
      // this command — two `source` chains, with the outer one deciding the
      // outcome while the reported `setup` described the inner one.
      const probe = 'echo "__AMENT=$AMENT_PREFIX_PATH"; echo "__COLCON=$COLCON_PREFIX_PATH"; echo "__PKGS=$(ros2 pkg list 2>/dev/null | wc -l)"; echo "__NODES=$(ros2 node list 2>/dev/null | wc -l)"'
      const res = await deps.run('bash', ['-lc', probe], { timeoutMs: 20000, workspaceRoot: deps.workspaceRoot })
      const out: Record<string, unknown> = {
        setup: {
          prefix: setup.prefix || '(无 source，直接调用 ros2，依赖宿主 PATH)',
          sourcePath: setup.sourcePath,
          explicit: setup.explicit,
          sessionOverride: getSessionRosSetup(),
          // Every configured segment is existence-checked (not just the first),
          // so a chain whose tail was deleted shows up as data, not as a
          // mysterious probe failure.
          ...(setup.missingSources.length > 0 ? { missingSources: setup.missingSources } : {}),
        },
        // The probe's own outcome. Without this a probe that never finished was
        // indistinguishable from an unsourced environment, and the tool blamed
        // the environment for its own failure.
        probe: {
          exitCode: res.exitCode,
          timedOut: res.timedOut,
          durationMs: res.durationMs,
          stdoutBytes: res.stdout.length,
          stderrTail: tail(res.stderr).join(' | '),
        },
      }
      const grab = (key: string) => {
        const m = new RegExp(`__${key}=(.*)`).exec(res.stdout)
        if (m && m[1] !== undefined) out[key === 'PKGS' ? 'visiblePackages' : key === 'NODES' ? 'visibleNodes' : key === 'AMENT' ? 'amentPrefixPath' : 'colconPrefixPath'] = key === 'PKGS' || key === 'NODES' ? Number(m[1]) : m[1]
      }
      grab('AMENT'); grab('COLCON'); grab('PKGS'); grab('NODES')

      // Loaded vs installed bundle versions + the surface each bundle actually
      // registered in this process (issue #22). Each mounted bundle recorded the
      // package.json it was loaded from; re-reading those files shows whether
      // the disk moved on without the process, and the per-bundle tool/skill
      // surface makes a session catalogue that disagrees directly comparable
      // instead of inferred.
      const bundles = bundleDriftReport()
      out.bundles = {
        loaded: bundles.loaded,
        drift: bundles.drift,
        stale: bundles.stale,
        unresolved: bundles.unresolved,
        surface: bundles.surface,
        unreported: bundles.unreported,
        totalTools: bundles.totalTools,
        totalSkills: bundles.totalSkills,
        expected: bundles.expected,
        declaredBy: bundles.declaredBy,
        missing: bundles.missing,
        undeclared: bundles.undeclared,
        // Round 37: which mounted bundles were edited after the last build.
        // Separate from `stale` on purpose — there the process and the disk
        // agree on the same stale build, so a restart cannot fix it; the action
        // is `pnpm run build` (which is also why it must never be folded in).
        buildStale: bundles.buildStale,
      }

      // Issue #22, item 2: what the bundles registered is only half the answer;
      // what the session can actually invoke is the other half.
      const catalogue = await reconcileSkillCatalogue(
        deps, exec, bundles.surface.flatMap((entry) => entry.skills))
      out.skillCatalogue = catalogue
      if (setup.note) out.note = setup.note

      const result = okResult('ros2_env_check', 'ros2 env probe', out as JsonValue)
      // One wording for the stale/missing/unreported signals, shared with the
      // startup probe: a diagnostic that says something different depending on
      // how you ask is worse than no diagnostic.
      const warnings: string[] = [...formatBundleStartupReport(bundles).warnings]
      const pkgs = out.visiblePackages as number | undefined
      // A probe that never finished / failed says nothing about whether the
      // environment is sourced, so it must not be reported as "not sourced".
      if (res.timedOut) {
        warnings.push(
          `ROS2 环境探针在 ${res.durationMs}ms 后超时（上限 20000ms），没有取得任何结果——` +
          '这不代表环境未 source，而是探针本身没跑完（常见于 `ros2 pkg list` 在该进程环境里挂住）。' +
          `可先用 ros2_workspace show 或在登录 shell 里手工复核。stderr 末尾：${tail(res.stderr).join(' | ') || '(空)'}`)
      } else if (res.stdout.trim() === '' || res.exitCode !== 0) {
        // A misconfigured chain is a fact about the configuration, and the
        // resolution knows it. Saying "the path is fine, it must be the probe"
        // is only correct when no configured segment is missing — otherwise the
        // tool contradicts its own diagnostic (a live deployment hit exactly
        // this: stderr named the deleted setup file while the warning denied it).
        const setupHint = setup.missingSources.length > 0
          ? `其中配置的 rosSetup source 路径不存在（${setup.missingSources.join('、')}）——` +
            (setup.prefix
              ? '该段已按策略剔除，失败原因仍以 stderr 为准。'
              : '且没有可用的回退 setup，失败点是配置本身。')
          : '这通常说明探针命令在该进程环境里失败，而非 rosSetup 路径无效。'
        warnings.push(
          `ROS2 环境探针未返回可解析的结果（退出码 ${res.exitCode}、stdout ${res.stdout.length} 字节），` +
          `因此下面的可见包/节点数字不可用；${setupHint}` +
          `stderr 末尾：${tail(res.stderr).join(' | ') || '(空)'}`)
      } else if (pkgs === undefined) {
        // The probe exited cleanly but no `__PKGS=` marker came back, so the
        // result is unusable — still not evidence about sourcing. This is the
        // shape a live session hit: a demonstrably sourced environment was
        // reported as "未检测到可见 ROS2 包".
        warnings.push(
          `ROS2 环境探针有输出（${res.stdout.length} 字节）但缺少可解析的包计数标记，可见包/节点数字不可用；` +
          `stderr 末尾：${tail(res.stderr).join(' | ') || '(空)'}`)
      } else if (pkgs === 0) {
        warnings.push('未检测到可见 ROS2 包——环境可能未 source 或 rosSetup 路径无效；可用 ros2_workspace use <workspace> 切换')
      }
      // A registered skill the session cannot reach is the #22 symptom itself —
      // but only when discovery finished. An incomplete catalogue is reported in
      // the data, never as a warning: absence of evidence is not evidence.
      const missingSkills = Array.isArray(catalogue.missing) ? (catalogue.missing as string[]) : []
      if (catalogue.available === true && catalogue.complete === true && missingSkills.length > 0) {
        warnings.push(
          `以下技能已由 dsh-ros2 bundle 注册，但当前会话的技能目录看不到：${missingSkills.join('、')}。` +
          '这正是「实际注册数与会话技能目录不一致」的表现；若磁盘代码已更新，重启 harness 后重试。')
      }
      if (bundles.loaded.length === 0) {
        warnings.push('未记录到任何已加载的 dsh-ros2 bundle——bundle 未挂载，或版本早于本诊断功能（重启 harness 后可自证）。')
      }
      if (warnings.length > 0) result.warnings = warnings
      return result
    },
  })
}

/**
 * L1 read-only for `show`/`reset`; the `use` action is a WRITE and is
 * approval-gated.
 *
 * `use` sets the process-wide in-memory override WITHOUT editing config or
 * restarting DSH. Note that "in-memory" is not the same as "per session": the
 * override lives in one module-level slot (`runner.ts`), so it applies to every
 * session served by this DSH process, not just the caller's. `show` reports it.
 */
function makeWorkspaceTool(deps: CoreToolDeps) {
  return defineRos2Tool({
    name: 'ros2_workspace',
    description:
      'Switch or show the ROS2 workspace for subsequent tool calls WITHOUT editing config or restarting (in-memory; process-wide for this DSH run). ' +
      'use <path>: validate <path>/install/setup.bash and set it as the source prefix — this EXECUTES that file, so it requires approval; ' +
      'show: report the effective setup (override / configured rosSetup / auto-detected); ' +
      'reset: clear the override and return to the configured fallback chain.',
    parameters: {
      action: { type: 'string', enum: ['use', 'show', 'reset'], default: 'show', description: 'use | show | reset.' },
      path: { type: 'string', default: '', description: 'use: workspace root whose install/setup.bash will be sourced.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const action = String(params.action ?? 'show')
      if (action === 'use') {
        const p = strOrUndefined(params.path) ?? ''
        if (!p) return toolError('ros2_workspace', 'ros2_workspace', 'MISSING_PARAM', 'use 需要 path（工作区根目录）')
        // Resolve once (round 39): the prefix is stored for the whole session
        // and every later `bash -lc` runs in its own cwd, so a relative
        // workspace path would name a different file (or none) depending on
        // which tool ran next — and the prompt would show a relative path
        // instead of the file bash will actually execute.
        const root = resolveInputPath(p)
        const setup = path.join(root, 'install', 'setup.bash')
        let exists = false
        try {
          await access(setup)
          exists = true
        } catch {
          exists = false
        }
        if (!exists) {
          return toolError('ros2_workspace', 'ros2_workspace', 'SETUP_NOT_FOUND',
            `未找到 ${setup}。请确认该工作区已 colcon build；或检查路径下是否有 install/setup.bash。当前会话覆盖：${getSessionRosSetup() ?? '（无）'}。`)
        }
        // Sourcing a setup.bash EXECUTES it: bash runs whatever the file
        // contains, with this process's privileges, and the override then
        // applies to every later tool call. That is strictly more powerful
        // than `ros2_run` — which is approval-gated — so an ungated path here
        // is arbitrary host code execution with no prompt at all. The check
        // above only proves the file EXISTS, never what it does.
        const approval = await requestApproval(deps, exec, 'ros2_workspace',
          `将把 ROS2 命令前缀切换为 source ${setup} —— bash 会执行该文件（等价于运行其中的代码），`
          + `且本进程内所有会话后续的工具调用都会先 source 它。`)
        if (!approval.allowed) return deniedResult('ros2_workspace', 'ros2_workspace', approval.outcome)
        // Quote the source path so a path containing spaces or shell
        // metacharacters is one safe shell word — never raw-interpolated into
        // `bash -lc` (injection + path-with-space correctness hardening).
        setSessionRosSetup(`source ${shq(setup)} && `)
        return okResult('ros2_workspace', 'ros2_workspace', {
          action: 'use', path: root, setup,
          sessionRosSetup: getSessionRosSetup(),
          note: '后续工具调用将使用该工作区（无需重启 DSH）',
        })
      }
      if (action === 'reset') {
        setSessionRosSetup(null)
        return okResult('ros2_workspace', 'ros2_workspace', {
          action: 'reset', sessionRosSetup: null,
          note: '会话覆盖已清除——恢复配置的 rosSetup 与自动回退链',
        })
      }
      const setup = resolveSetup({ workspaceRoot: deps.workspaceRoot, rosSetup: deps.rosSetup })
      return okResult('ros2_workspace', 'ros2_workspace', {
        action: 'show',
        sessionOverride: getSessionRosSetup() ?? null,
        effective: { prefix: setup.prefix || '(无 source)', sourcePath: setup.sourcePath, explicit: setup.explicit },
        ...(setup.missingSources.length > 0 ? { missingSources: setup.missingSources } : {}),
        ...(setup.note ? { note: setup.note } : {}),
      })
    },
  })
}

/**
 * L2: delete a parameter (`ros2 param delete`). Approval-gated — mutates a
 * node's parameters.
 */
function makeParamDeleteTool(deps: ToolDeps) {
  return defineRos2Tool({
    name: 'ros2_param_delete',
    description: 'Delete a parameter of a node (`ros2 param delete <node> <param>`). Approval-gated (mutates the node).',
    parameters: {
      node: { type: 'string', required: true, description: 'Node name.' },
      param: { type: 'string', required: true, description: 'Parameter name.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const node = String(params.node ?? '')
      const param = String(params.param ?? '')
      if (!node || !param) return toolError('ros2_param_delete', 'ros2_param_delete', 'MISSING_PARAM', 'node 与 param 必填')
      const command = `ros2 param delete ${node} ${param}`
      const approval = await requestApproval(deps, exec, 'ros2_param_delete', `将删除节点 ${node} 的参数 ${param}。`)
      if (!approval.allowed) return deniedResult('ros2_param_delete', command, approval.outcome)
      const res = await deps.run('ros2', ['param', 'delete', node, param], { timeoutMs: 10000 })
      if (!res.ok && res.stdout.trim().length === 0) {
        return toolError('ros2_param_delete', command, res.error ?? 'COMMAND_FAILED', res.stderr.trim() || `exit ${res.exitCode ?? 'unknown'}`)
      }
      return okResult('ros2_param_delete', command, { node, param, output: res.stdout.trim() })
    },
  })
}

/**
 * L2: manage node lifecycle (`ros2 lifecycle get|list|set`). get/list are
 * read-only; set changes state (approval-gated).
 */
function makeLifecycleTool(deps: ToolDeps) {
  return defineRos2Tool({
    name: 'ros2_lifecycle',
    description:
      'Manage a lifecycle node (`ros2 lifecycle get|list|set <node> [state]`). get (current state) and list (available transitions) are read-only; set <state> changes the node state (approval-gated).',
    parameters: {
      node: { type: 'string', required: true, description: 'Lifecycle node name, e.g. /controller_manager.' },
      action: { type: 'string', enum: ['get', 'list', 'set'], default: 'get', description: 'get (L1) | list (L1) | set (L2).' },
      state: { type: 'string', default: '', description: 'set: target state, e.g. configure | activate.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const node = String(params.node ?? '')
      const action = String(params.action ?? 'get')
      if (!node) return toolError('ros2_lifecycle', 'ros2_lifecycle', 'MISSING_PARAM', 'node 必填')
      const state = strOrUndefined(params.state) ?? ''
      if (action === 'set' && !state) return toolError('ros2_lifecycle', 'ros2_lifecycle', 'MISSING_PARAM', 'set 需要 state')
      const command = `ros2 lifecycle ${action} ${node}${state ? ` ${state}` : ''}`
      if (action === 'set') {
        const approval = await requestApproval(deps, exec, 'ros2_lifecycle', `将把生命周期节点 ${node} 切换到 ${state} 状态。`)
        if (!approval.allowed) return deniedResult('ros2_lifecycle', command, approval.outcome)
      }
      const lcArgs = ['lifecycle', action, node, ...(state ? [state] : [])]
      const res = await deps.run('ros2', lcArgs, { timeoutMs: 10000 })
      if (!res.ok && res.stdout.trim().length === 0) {
        return toolError('ros2_lifecycle', command, res.error ?? 'COMMAND_FAILED', res.stderr.trim() || `exit ${res.exitCode ?? 'unknown'}`)
      }
      return okResult('ros2_lifecycle', command, { node, action, ...(state ? { state } : {}), output: res.stdout.trim() })
    },
  })
}

/**
 * L2: inspect/manage component containers (`ros2 component list|load`).
 * list is read-only; load creates a component (approval-gated).
 */
function makeComponentTool(deps: ToolDeps) {
  return defineRos2Tool({
    name: 'ros2_component',
    description:
      'Inspect/manage component containers (`ros2 component list` / `ros2 component load <container> <pkg> <type>`). list is read-only; load loads a component into a container (approval-gated).',
    parameters: {
      action: { type: 'string', enum: ['list', 'load'], default: 'list', description: 'list (L1) | load (L2).' },
      container: { type: 'string', default: '', description: 'load: container node name, e.g. /component_container.' },
      package: { type: 'string', default: '', description: 'load: package name, e.g. composition.' },
      componentType: { type: 'string', default: '', description: 'load: component class, e.g. composition::Talker.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const action = String(params.action ?? 'list')
      const container = strOrUndefined(params.container) ?? ''
      const pkg = strOrUndefined(params.package) ?? ''
      const type = strOrUndefined(params.componentType) ?? ''
      const command = `ros2 component ${action}${container ? ` ${container}` : ''}`
      if (action === 'load') {
        if (!container || !pkg || !type) {
          return toolError('ros2_component', 'ros2_component', 'MISSING_PARAM', 'load 需要 container/package/componentType')
        }
        const approval = await requestApproval(deps, exec, 'ros2_component', `将向容器 ${container} 加载组件 ${pkg}::${type}。`)
        if (!approval.allowed) return deniedResult('ros2_component', command, approval.outcome)
      }
      const cArgs = action === 'load' ? ['component', 'load', container, pkg, type] : ['component', 'list']
      const res = await deps.run('ros2', cArgs, { timeoutMs: 15000 })
      if (!res.ok && res.stdout.trim().length === 0) {
        return toolError('ros2_component', command, res.error ?? 'COMMAND_FAILED', res.stderr.trim() || `exit ${res.exitCode ?? 'unknown'}`)
      }
      return okResult('ros2_component', command, { action, output: res.stdout.trim() })
    },
  })
}

/** Parse a `ros2 service call` response repr like Response(x=1, y='a'). */
function parseServiceRepr(stdout: string): Record<string, JsonValue> {
  const out: Record<string, JsonValue> = {}
  const m = /(?:Response|response)\(([^)]*)\)/.exec(stdout)
  if (m && m[1] !== undefined) {
    for (const part of m[1].split(',')) {
      const kv = /^(\w+)=(.+)$/.exec(part.trim())
      if (kv && kv[1] !== undefined && kv[2] !== undefined) {
        let value: JsonValue = kv[2]
        if (kv[2] === 'True') value = true
        else if (kv[2] === 'False') value = false
        else if (kv[2].length >= 2 && ((kv[2].startsWith("'") && kv[2].endsWith("'")) || (kv[2].startsWith('"') && kv[2].endsWith('"')))) value = kv[2].slice(1, -1)
        else {
          const n = Number(kv[2])
          if (Number.isFinite(n)) value = n
        }
        out[kv[1]] = value
      }
    }
  }
  return out
}

/**
 * L1: measure a topic's bandwidth (`ros2 topic bw`). Timeout-terminated,
 * reported as a successful measurement.
 */
function makeTopicBwTool(deps: ToolDeps) {
  return defineRos2Tool({
    name: 'ros2_topic_bw',
    description:
      'Measure the bandwidth of a topic (`ros2 topic bw <topic>`). Runs for `timeoutMs` (default 8s) and returns the measured bandwidth (average/mean/min/max over the window). Read-only, no approval.',
    parameters: {
      topic: { type: 'string', required: true, description: 'Topic name, e.g. /camera/image.' },
      window: { type: 'number', default: 0, description: 'Sliding window size (0 = no window).' },
      timeoutMs: { type: 'number', default: 8000, description: 'Measurement duration in ms (default 8000).' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args) {
      const params = args as Record<string, unknown>
      const topic = String(params.topic ?? '')
      if (!topic) return toolError('ros2_topic_bw', 'ros2_topic_bw', 'MISSING_PARAM', 'topic 必填')
      const bwArgs = ['topic', 'bw', topic]
      const window = numOrUndefined(params.window) ?? 0
      if (window > 0) bwArgs.push('--window', String(window))
      const timeoutMs = Math.max(1000, numOrUndefined(params.timeoutMs) ?? 8000)
      const command = `ros2 topic bw ${topic}`
      const res = await deps.run('ros2', bwArgs, { timeoutMs: timeoutMs + 2000 })
      const stdout = res.stdout
      const out: Record<string, unknown> = { topic, raw: stdout.trim().slice(-600) }
      const grab = (re: RegExp, key: string) => {
        const m = re.exec(stdout)
        if (m && m[1] !== undefined) out[key] = Number(m[1])
      }
      grab(/average bandwidth:\s*([\d.]+)/, 'average')
      grab(/mean:\s*([\d.]+)/, 'mean')
      grab(/min:\s*([\d.]+)/, 'min')
      grab(/max:\s*([\d.]+)/, 'max')
      grab(/window:\s*(\d+)/, 'window')
      const result = okResult('ros2_topic_bw', command, out as JsonValue)
      if (out.average === undefined) result.warnings = ['未采集到消息（可能无发布者或话题不存在）']
      return result
    },
  })
}

/**
 * L1: measure a topic's end-to-end delay (`ros2 topic delay`).
 * Timeout-terminated, reported as a successful measurement.
 */
function makeTopicDelayTool(deps: ToolDeps) {
  return defineRos2Tool({
    name: 'ros2_topic_delay',
    description:
      'Measure the end-to-end delay of a topic (`ros2 topic delay <topic>`). Runs for `timeoutMs` (default 8s) and returns average/mean/min/max delay in seconds. Read-only, no approval.',
    parameters: {
      topic: { type: 'string', required: true, description: 'Topic name.' },
      timeoutMs: { type: 'number', default: 8000, description: 'Measurement duration in ms (default 8000).' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args) {
      const params = args as Record<string, unknown>
      const topic = String(params.topic ?? '')
      if (!topic) return toolError('ros2_topic_delay', 'ros2_topic_delay', 'MISSING_PARAM', 'topic 必填')
      const timeoutMs = Math.max(1000, numOrUndefined(params.timeoutMs) ?? 8000)
      const command = `ros2 topic delay ${topic}`
      const res = await deps.run('ros2', ['topic', 'delay', topic], { timeoutMs: timeoutMs + 2000 })
      const stdout = res.stdout
      const out: Record<string, unknown> = { topic, raw: stdout.trim().slice(-600) }
      const grab = (re: RegExp, key: string) => {
        const m = re.exec(stdout)
        if (m && m[1] !== undefined) out[key] = Number(m[1])
      }
      grab(/average delay:\s*([\d.]+)/, 'average')
      grab(/mean:\s*([\d.]+)/, 'mean')
      grab(/min:\s*([\d.]+)/, 'min')
      grab(/max:\s*([\d.]+)/, 'max')
      const result = okResult('ros2_topic_delay', command, out as JsonValue)
      if (out.average === undefined) result.warnings = ['未采集到消息（可能无发布者或话题不存在）']
      return result
    },
  })
}

/**
 * L2: call a ROS2 service (`ros2 service call`). Approval-gated — invokes a
 * service, which may mutate system/robot state.
 */
function makeServiceCallTool(deps: ToolDeps) {
  return defineRos2Tool({
    name: 'ros2_service_call',
    description:
      'Call a ROS2 service (`ros2 service call <service> <type> "<request yaml>"`). Approval-gated (invokes a service; may mutate state). Response parsed from the repr.',
    parameters: {
      service: { type: 'string', required: true, description: 'Service name, e.g. /clear.' },
      type: { type: 'string', required: true, description: 'Service type, e.g. std_srvs/srv/Empty.' },
      request: { type: 'string', default: '{}', description: 'Request as YAML, e.g. {} or {data: 1}.' },
      timeoutMs: { type: 'number', default: 10000, description: 'Call timeout in ms.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const service = String(params.service ?? '')
      const type = String(params.type ?? '')
      if (!service || !type) return toolError('ros2_service_call', 'ros2_service_call', 'MISSING_PARAM', 'service 与 type 必填')
      const request = String(params.request ?? '{}')
      const timeoutMs = Math.max(3000, numOrUndefined(params.timeoutMs) ?? 10000)
      const callArgs = ['service', 'call', service, type, request, '--timeout', String(Math.max(3, Math.floor(timeoutMs / 1000)))]
      const command = `ros2 service call ${service} ${type} ...`
      const approval = await requestApproval(deps, exec, 'ros2_service_call', `将调用服务 ${service}（${type}，request=${request}）。`)
      if (!approval.allowed) return deniedResult('ros2_service_call', command, approval.outcome)
      const res = await deps.run('ros2', callArgs, { timeoutMs: timeoutMs + 3000 })
      if (!res.ok && res.stdout.trim().length === 0) {
        return toolError('ros2_service_call', command, res.error ?? 'COMMAND_FAILED', res.stderr.trim() || `exit ${res.exitCode ?? 'unknown'}`)
      }
      return okResult('ros2_service_call', command, {
        service, type, response: parseServiceRepr(res.stdout), raw: res.stdout.trim().slice(-1000),
      })
    },
  })
}

/**
 * L2: send an action goal (`ros2 action send_goal`). Approval-gated —
 * triggers robot/task behavior.
 */
function makeActionSendGoalTool(deps: ToolDeps) {
  return defineRos2Tool({
    name: 'ros2_action_send_goal',
    description:
      'Send an action goal (`ros2 action send_goal <action> <type> "<goal yaml>"`). Approval-gated (triggers robot/task behavior). Returns the goal id and final status; --feedback shows progress.',
    parameters: {
      action: { type: 'string', required: true, description: 'Action name, e.g. /move.' },
      type: { type: 'string', required: true, description: 'Action type, e.g. nav2_msgs/action/NavigateToPose.' },
      goal: { type: 'string', required: true, description: 'Goal as YAML, e.g. {pose: {...}}.' },
      feedback: { type: 'boolean', default: false, description: 'Show feedback while running (--feedback).' },
      timeoutMs: { type: 'number', default: 30000, description: 'Goal timeout in ms.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const action = String(params.action ?? '')
      const type = String(params.type ?? '')
      const goal = String(params.goal ?? '')
      if (!action || !type || !goal) return toolError('ros2_action_send_goal', 'ros2_action_send_goal', 'MISSING_PARAM', 'action/type/goal 必填')
      const timeoutMs = Math.max(5000, numOrUndefined(params.timeoutMs) ?? 30000)
      const goalArgs = ['action', 'send_goal', action, type, goal]
      if (params.feedback === true) goalArgs.push('--feedback')
      const command = `ros2 action send_goal ${action} ${type} ...`
      const approval = await requestApproval(deps, exec, 'ros2_action_send_goal', `将向动作 ${action} 发送目标（${type}，goal=${goal}）。`)
      if (!approval.allowed) return deniedResult('ros2_action_send_goal', command, approval.outcome)
      const res = await deps.run('ros2', goalArgs, { timeoutMs: timeoutMs + 5000 })
      if (!res.ok && res.stdout.trim().length === 0) {
        return toolError('ros2_action_send_goal', command, res.error ?? 'COMMAND_FAILED', res.stderr.trim() || `exit ${res.exitCode ?? 'unknown'}`)
      }
      const out: Record<string, unknown> = { action, type, raw: res.stdout.trim().slice(-1200) }
      const id = /Goal accepted with ID: (\S+)/.exec(res.stdout)
      if (id && id[1] !== undefined) out.goalId = id[1]
      const status = /Status: (\w+)/.exec(res.stdout)
      if (status && status[1] !== undefined) out.status = status[1]
      return okResult('ros2_action_send_goal', command, out as JsonValue)
    },
  })
}

/**
 * L2: manage the ROS2 daemon (`ros2 daemon status|stop|start`). status is
 * read-only; stop/start are approval-gated (affect whole-graph discovery).
 */
function makeDaemonTool(deps: ToolDeps) {
  return defineRos2Tool({
    name: 'ros2_daemon',
    description:
      'Manage the ROS2 daemon (`ros2 daemon status|stop|start`). status is read-only; stop/start are approval-gated (restarting the daemon re-discovers the graph — useful when discovery is stale).',
    parameters: {
      action: { type: 'string', enum: ['status', 'stop', 'start'], default: 'status', description: 'status (L1) | stop (L2) | start (L2).' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const action = String(params.action ?? 'status')
      const command = `ros2 daemon ${action}`
      if (action !== 'status') {
        const approval = await requestApproval(deps, exec, 'ros2_daemon', `将执行 ros2 daemon ${action}（影响整个 ROS2 图的发现）。`)
        if (!approval.allowed) return deniedResult('ros2_daemon', command, approval.outcome)
      }
      const res = await deps.run('ros2', ['daemon', action], { timeoutMs: 20000 })
      if (!res.ok && res.stdout.trim().length === 0) {
        return toolError('ros2_daemon', command, res.error ?? 'COMMAND_FAILED', res.stderr.trim() || `exit ${res.exitCode ?? 'unknown'}`)
      }
      return okResult('ros2_daemon', command, { action, output: (res.stdout + (res.stderr ? `\n${res.stderr}` : '')).trim() })
    },
  })
}

/**
 * L1: measure a topic's publish frequency (`ros2 topic hz`). The natural
 * termination is the measurement timeout — reported as a successful result.
 */
function makeTopicHzTool(deps: ToolDeps) {
  return defineRos2Tool({
    name: 'ros2_topic_hz',
    description:
      'Measure the publish frequency of a topic (`ros2 topic hz <topic>`). Runs for `timeoutMs` (default 8s) and returns the measured rate (average/min/max/std dev/messages over the window) — the natural termination is the timeout, reported as a successful measurement. Read-only, no approval. When you also want a sample message and the pub/sub counts, `ros2_topic_sample` gets all of it in one call.',
    parameters: {
      topic: { type: 'string', required: true, description: 'Topic name, e.g. /joint_states.' },
      window: { type: 'number', default: 0, description: 'Sliding window size (0 = no window).' },
      timeoutMs: { type: 'number', default: 8000, description: 'Measurement duration in ms (default 8000).' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args) {
      const params = args as Record<string, unknown>
      const topic = String(params.topic ?? '')
      if (!topic) return toolError('ros2_topic_hz', 'ros2_topic_hz', 'MISSING_PARAM', 'topic 必填')
      const hzArgs = ['topic', 'hz', topic]
      const window = numOrUndefined(params.window) ?? 0
      if (window > 0) hzArgs.push('--window', String(window))
      const timeoutMs = Math.max(1000, numOrUndefined(params.timeoutMs) ?? 8000)
      const command = `ros2 topic hz ${topic}`
      const res = await deps.run('ros2', hzArgs, { timeoutMs: timeoutMs + 2000 })
      const stdout = res.stdout
      const out: Record<string, unknown> = { topic, raw: stdout.trim().slice(-800) }
      const grab = (re: RegExp, key: string) => {
        const m = re.exec(stdout)
        if (m && m[1] !== undefined) out[key] = Number(m[1])
      }
      grab(/average rate:\s*([\d.]+)/, 'rate')
      grab(/min:\s*([\d.]+)/, 'min')
      grab(/max:\s*([\d.]+)/, 'max')
      grab(/std dev:\s*([\d.]+)/, 'stddev')
      grab(/window:\s*(\d+)/, 'window')
      grab(/messages:\s*(\d+)/, 'messages')
      const result = okResult('ros2_topic_hz', command, out as JsonValue)
      if (out.rate === undefined) result.warnings = ['未采集到消息（可能无发布者或话题不存在）']
      return result
    },
  })
}

/**
 * L2: publish messages to a topic (`ros2 topic pub`). Approval-gated —
 * publishing mutates the graph. Bounded via --once / -n count / -t duration;
 * QoS overrides let you reach TRANSIENT_LOCAL (latched) topics.
 */
function makeTopicPubTool(deps: ToolDeps) {
  return defineRos2Tool({
    name: 'ros2_topic_pub',
    description:
      'Publish messages to a topic (`ros2 topic pub <topic> <type> "<yaml>"`). Approval-gated (publishes to the graph). Bounded: --once, or -n count, or -t duration; rate via -r. QoS overrides (--qos-reliability / --qos-durability) reach TRANSIENT_LOCAL latched topics.',
    parameters: {
      topic: { type: 'string', required: true, description: 'Topic name, e.g. /chatter.' },
      type: { type: 'string', required: true, description: 'Message type, e.g. std_msgs/msg/String.' },
      message: { type: 'string', required: true, description: 'Message as YAML, e.g. {data: hello}.' },
      rate: { type: 'number', default: 1, description: 'Publish rate in Hz (default 1).' },
      count: { type: 'number', default: 0, description: 'Publish N messages then exit (0 = run until timeout).' },
      timeoutMs: { type: 'number', default: 5000, description: 'Bounded duration (-t) in ms when count=0 (default 5000).' },
      once: { type: 'boolean', default: false, description: 'Publish one message then exit (--once).' },
      qosReliability: { type: 'string', default: '', description: 'QoS reliability override: reliable | best_effort.' },
      qosDurability: { type: 'string', default: '', description: 'QoS durability override: transient_local | volatile.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const topic = String(params.topic ?? '')
      const type = String(params.type ?? '')
      const message = String(params.message ?? '')
      if (!topic || !type || !message) return toolError('ros2_topic_pub', 'ros2_topic_pub', 'MISSING_PARAM', 'topic/type/message 必填')
      const rate = Math.max(0.1, numOrUndefined(params.rate) ?? 1)
      const count = Math.max(0, Math.floor(numOrUndefined(params.count) ?? 0))
      const once = params.once === true
      const timeoutMs = Math.max(1000, numOrUndefined(params.timeoutMs) ?? 5000)
      const pubArgs = ['topic', 'pub', topic, type, message, '-r', String(rate)]
      if (once) pubArgs.push('--once')
      else if (count > 0) pubArgs.push('-n', String(count))
      else pubArgs.push('-t', String(Math.max(1, Math.floor(timeoutMs / 1000))))
      const qRel = strOrUndefined(params.qosReliability)
      if (qRel) pubArgs.push('--qos-reliability', qRel)
      const qDur = strOrUndefined(params.qosDurability)
      if (qDur) pubArgs.push('--qos-durability', qDur)
      const command = `ros2 topic pub ${topic} ${type} ...`
      const approval = await requestApproval(deps, exec, 'ros2_topic_pub',
        // The PAYLOAD is what gets published — approving "a message" without
        // seeing it approves a shape, not the bytes that reach every subscriber
        // (a latched command topic included). `command` deliberately elides it
        // with `...`; the prompt does not. Bounded and character-judged, like
        // every other user string rendered into a human prompt.
        `将向话题 ${topic} 发布 ${type} 消息（rate=${rate}Hz，${once ? '一次' : count > 0 ? `${count} 条` : `约 ${Math.floor(timeoutMs / 1000)}s`}${qRel ? `，reliability=${qRel}` : ''}${qDur ? `，durability=${qDur}` : ''}）。` +
        `消息内容：${String(boundToolData(message, { stringLimit: 400 }).value ?? '')}`)
      if (!approval.allowed) return deniedResult('ros2_topic_pub', command, approval.outcome)
      const res = await deps.run('ros2', pubArgs, { timeoutMs: timeoutMs + 5000 })
      const published = (res.stdout.match(/publishing #/g) ?? []).length
      const data: Record<string, unknown> = {
        topic, type, published, rate,
        mode: once ? 'once' : count > 0 ? 'count' : 'duration',
        stdout: res.stdout.trim().slice(-500),
      }
      if (count > 0) data.count = count
      if (!res.ok && published === 0) {
        return toolError('ros2_topic_pub', command, res.error ?? 'COMMAND_FAILED', res.stderr.trim() || res.stdout.trim())
      }
      return okResult('ros2_topic_pub', command, data as JsonValue)
    },
  })
}

/**
 * L2: run any installed ROS2 executable (`ros2 run`). Approval-gated.
 * Foreground (default, bounded by timeoutMs) or background job for
 * long-running nodes.
 */
function makeRunTool(deps: ToolDeps) {
  return defineRos2Tool({
    name: 'ros2_run',
    description:
      'Run any installed ROS2 executable (`ros2 run <package> <executable> [args]`). Approval-gated. Foreground (default, stops at timeoutMs) or a background job (background=true, returns jobId, stop with DSH job controls) for long-running nodes.',
    parameters: {
      package: { type: 'string', required: true, description: 'Package name, e.g. demo_nodes_cpp.' },
      executable: { type: 'string', required: true, description: 'Executable name, e.g. talker.' },
      args: { type: 'string', default: '', description: 'Space-separated extra arguments.' },
      background: { type: 'boolean', default: false, description: 'Run as a background job (long-running).' },
      timeoutMs: { type: 'number', default: 15000, description: 'Foreground timeout in ms.' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const pkg = strOrUndefined(params.package) ?? ''
      const exe = strOrUndefined(params.executable) ?? ''
      if (!pkg || !exe) return toolError('ros2_run', 'ros2_run', 'MISSING_PARAM', 'package 与 executable 必填')
      const extra = strOrUndefined(params.args)?.split(/\s+/).filter(Boolean) ?? []
      const runArgs = ['run', pkg, exe, ...extra]
      const command = `ros2 ${runArgs.join(' ')}`
      const approval = await requestApproval(deps, exec, 'ros2_run',
        `将执行 ROS2 可执行文件：${command}${params.background === true ? '（后台任务，用 DSH job 控制停止）' : '（前台，超时后停止）'}。`)
      if (!approval.allowed) return deniedResult('ros2_run', command, approval.outcome)
      if (params.background === true) {
        if (!deps.jobs) return toolError('ros2_run', command, 'JOBS_UNAVAILABLE', '后台任务服务不可用（需要 DSH jobs 支持）')
        const childEnv = await childEnvFor(deps)
        let jobId: string
        let hooks: JobHooks | undefined
        try {
          jobId = deps.jobs.start({
            owner: exec.agent,
            kind: 'ros2-run',
            label: `${pkg}/${exe}`,
            outputLimitBytes: 16 * 1024 * 1024,
            run: () => (hooks = spawnRosJob('ros2', runArgs, {
              childEnv,
              ...seamOptionsFor(deps),
              outputLimitBytes: 16 * 1024 * 1024,
            })),
          })
        } catch (error) {
          return toolError('ros2_run', command, 'JOB_START_FAILED', error instanceof Error ? error.message : String(error))
        }
        const start = await settleJobStart(hooks)
        if (start.status !== 'started') {
          return toolError('ros2_run', command, 'JOB_EXITED_EARLY',
            `后台任务在启动窗口内已结束（${start.detail ?? start.status}）` +
            (start.outputTail !== undefined ? `；已捕获输出（已净化控制/方向字符）：\n${start.outputTail}` : ''))
        }
        return okResult('ros2_run', command, {
          jobId,
          kind: 'ros2-run',
          label: `${pkg}/${exe}`,
          status: start.status,
          ...(start.pid !== undefined ? { pid: start.pid } : {}),
          note: '查询用 ros2_job_status，停止用 DSH job 控制',
        })
      }
      const timeoutMs = Math.max(2000, numOrUndefined(params.timeoutMs) ?? 15000)
      const res = await deps.run('ros2', runArgs, { timeoutMs })
      if (!res.ok && res.stdout.trim().length === 0) {
        return toolError('ros2_run', command, res.error ?? 'COMMAND_FAILED', res.stderr.trim() || `exit ${res.exitCode ?? 'unknown'}`)
      }
      return okResult('ros2_run', command, {
        ok: true,
        package: pkg,
        executable: exe,
        output: (res.stdout + (res.stderr ? `\n${res.stderr}` : '')).trim().slice(-2000),
      })
    },
  })
}

/**
 * L2: kill leftover ROS2 processes matching a pattern. Uses pgrep by PID
 * with the "[p]attern" trick so the tool never kills its own process.
 */
/**
 * kill(1) signal spec accepted by `ros2_process_cleanup`: a signal name
 * (`TERM` / `SIGKILL` / …) or a 1–2 digit number. The value is interpolated
 * into a `bash -lc` script, so anything else (shell metacharacters, `;`,
 * `$(...)`) is rejected before the approval prompt; the accepted value is
 * still `shq()`-quoted at the call site (defense in depth).
 */
const KILL_SIGNAL_RE = /^(?:SIG)?[A-Za-z][A-Za-z0-9]{0,7}$|^\d{1,2}$/

function makeProcessCleanupTool(deps: ToolDeps) {
  return defineRos2Tool({
    name: 'ros2_process_cleanup',
    description:
      'Kill leftover ROS2 processes matching a pattern (pgrep + kill by PID; self-safe via the [p]attern trick — the tool never kills its own process). Approval-gated (kills processes).',
    parameters: {
      pattern: { type: 'string', required: true, description: 'Process pattern (regex against the full command line), e.g. "ros2 topic pub".' },
      signal: { type: 'string', default: 'TERM', description: 'Signal to send (default TERM).' },
    },
    output: { schema: resultSchema, render: renderResult },
    async execute(args, exec) {
      const params = args as Record<string, unknown>
      const pattern = strOrUndefined(params.pattern) ?? ''
      const signal = strOrUndefined(params.signal) ?? 'TERM'
      const command = `ros2_process_cleanup pattern=${pattern} signal=${signal}`
      if (!pattern) return toolError('ros2_process_cleanup', command, 'MISSING_PARAM', 'pattern 必填')
      if (!KILL_SIGNAL_RE.test(signal)) {
        return toolError('ros2_process_cleanup', command, 'INVALID_PARAM',
          `signal 必须是信号名（TERM/KILL/SIGTERM…）或 1–2 位数字，收到 ${JSON.stringify(signal)}`)
      }
      const approval = await requestApproval(deps, exec, 'ros2_process_cleanup',
        `将终止匹配 "${pattern}" 的进程（信号 ${signal}）。`)
      if (!approval.allowed) return deniedResult('ros2_process_cleanup', command, approval.outcome)
      // [p]attern trick: pgrep -f '[p]attern' matches "pattern" in targets but
      // its own command line contains "[p]attern" — never self-matches.
      const bracket = `[${pattern[0] ?? ''}]${pattern.slice(1)}`.replace(/'/g, `'\\''`)
      const script = `pids=$(pgrep -af '${bracket}' | awk '{print $1}'); if [ -n "$pids" ]; then kill -s ${shq(signal)} $pids 2>/dev/null; echo "killed: $pids"; else echo "no match"; fi`
      const res = await deps.run('bash', ['-lc', script], { timeoutMs: 15000 })
      if (!res.ok) return toolError('ros2_process_cleanup', command, res.error ?? 'COMMAND_FAILED', res.stderr.trim())
      return okResult('ros2_process_cleanup', command, { pattern, signal, result: res.stdout.trim() })
    },
  })
}
