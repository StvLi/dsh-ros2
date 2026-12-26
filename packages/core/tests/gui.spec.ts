import { describe, expect, it } from 'vitest'
import { GuiManager, DEFAULT_ALLOWED_APPLICATIONS, isAllowedWindowTitle, type InteractFn, type ScreenshotFn, type SpawnedProcess, type SpawnFn, type WindowCmdFn } from '../src/gui.js'
import { type VisionProvider } from 'dsh-ros2-common'
// CoreToolDeps comes from ../src/tools.js (createRos2Tools accepts plain ToolDeps)
import { createRos2Tools } from '../src/tools.js'
import { type ToolDeps, type ToolResult } from 'dsh-ros2-common'
import { mkdtemp, rm, stat, symlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

// ── fakes ────────────────────────────────────────────────────────────────

function fakeSpawn(recorder: Array<{ bin: string; args: string[]; env: Record<string, string> }>): SpawnFn {
  return (bin, args, opts) => {
    recorder.push({ bin, args, env: opts.env })
    const proc: SpawnedProcess = {
      pid: 1001 + recorder.length,
      unref() {},
      on() {},
      kill() { return true },
      // A child that never exits: the fake has no process behind it, so the
      // start window is disabled in makeManager() rather than faked here.
      done: new Promise(() => {}),
      readOutput: () => '',
    }
    return proc
  }
}

// Real `wmctrl -lG` output format: <id> <desktop> <x> <y> <w> <h> <host> <title>.
const WMCTRL_OUTPUT = [
  '0x03a00007  0 10 20 800 600 stvli-desktop rviz2 - RViz',
  '0x04b00008  0 900 100 400 300 stvli-desktop rqt_graph',
].join('\n')

// Real-world lines: sticky window (desktop -1) with variable whitespace.
const WMCTRL_REAL_OUTPUT = [
  '0x03c00008 -1 8000 0    1440 2560 stvli-desktop-ubuntu-2404 Desktop Icons 1',
  '0x00c00466  0 3012 1112 2494 1408 stvli-desktop-ubuntu-2404 具身Agent插件开发计划 — DeepSeek Harness — Mozilla Firefox',
].join('\n')

function fakeWindowCmd(): WindowCmdFn {
  return async (args) => ({ ok: true, stdout: WMCTRL_OUTPUT })
}

function fakeScreenshot(recorder: Array<{ output: string; opts: unknown }>): ScreenshotFn {
  return async (output, opts) => {
    recorder.push({ output, opts })
    return { ok: true }
  }
}

function fakeInteract(recorder: Array<{ args: string[]; display?: string }>): InteractFn {
  return async (args, opts) => {
    recorder.push({ args, ...(opts?.display ? { display: opts.display } : {}) })
    return { ok: true, stdout: '' }
  }
}

function makeManager(overrides: { spawn?: SpawnFn; windowCmd?: WindowCmdFn; screenshot?: ScreenshotFn; interact?: InteractFn; kill?: (pid: number, s: string) => boolean; allowedApplications?: string[] } = {}) {
  const spawnLog: Array<{ bin: string; args: string[]; env: Record<string, string> }> = []
  const shotLog: Array<{ output: string; opts: unknown }> = []
  const interactLog: Array<{ args: string[]; display?: string }> = []
  const killed: Array<{ pid: number; signal: string }> = []
  const manager = new GuiManager({
    spawn: overrides.spawn ?? fakeSpawn(spawnLog),
    windowCmd: overrides.windowCmd ?? fakeWindowCmd(),
    screenshot: overrides.screenshot ?? fakeScreenshot(shotLog),
    interact: overrides.interact ?? fakeInteract(interactLog),
    kill: overrides.kill ?? ((pid, signal) => { killed.push({ pid, signal }); return true }),
    screenshotDir: '/tmp/dsh-ros2-test',
    // No real process behind the fake spawn: settle immediately instead of
    // waiting out a window nothing can answer.
    startGraceMs: 0,
    ...(overrides.allowedApplications ? { allowedApplications: overrides.allowedApplications } : {}),
  })
  return { manager, spawnLog, shotLog, interactLog, killed }
}

// ── GuiManager ───────────────────────────────────────────────────────────

describe('GuiManager', () => {
  it('starts a tracked session and lists it', async () => {
    const { manager, spawnLog } = makeManager()
    const result = await manager.start({ label: 'rviz2', bin: 'ros2', args: ['run', 'rviz2', 'rviz2'], windowTitle: 'rviz2' })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.session.pid).toBeGreaterThan(0)
    expect(manager.list()).toHaveLength(1)
    expect(spawnLog[0]).toMatchObject({ bin: 'ros2', args: ['run', 'rviz2', 'rviz2'] })
  })

  it('injects the configured DISPLAY into the spawned env', async () => {
    const spawnLog: Array<{ bin: string; args: string[]; env: Record<string, string> }> = []
    const manager = new GuiManager({ spawn: fakeSpawn(spawnLog), display: ':99' })
    await manager.start({ label: 'rv', bin: 'x', args: [] })
    expect(spawnLog[0]?.env.DISPLAY).toBe(':99')
  })

  it('merges extra env (e.g. ROS_LOG_DIR) into the spawned env', async () => {
    const spawnLog: Array<{ bin: string; args: string[]; env: Record<string, string> }> = []
    const manager = new GuiManager({ spawn: fakeSpawn(spawnLog), env: { ROS_LOG_DIR: '/tmp/roslog' } })
    await manager.start({ label: 'rv', bin: 'x', args: [] })
    expect(spawnLog[0]?.env.ROS_LOG_DIR).toBe('/tmp/roslog')
    expect(spawnLog[0]?.env.PATH).toBeDefined()
  })

  it('rejects a duplicate label', async () => {
    const { manager } = makeManager()
    await manager.start({ label: 'rviz2', bin: 'ros2', args: [] })
    const second = await manager.start({ label: 'rviz2', bin: 'ros2', args: [] })
    expect(second.ok).toBe(false)
  })

  it('closes a session via process-group SIGTERM', async () => {
    const { manager, killed } = makeManager()
    await manager.start({ label: 'rviz2', bin: 'ros2', args: [] })
    const session = manager.list()[0]
    await expect(manager.close('rviz2')).resolves.toBe(true)
    // Fake pid does not exist, so the group is already gone — SIGTERM only.
    expect(killed).toContainEqual({ pid: -(session?.pid ?? 0), signal: 'SIGTERM' })
    await expect(manager.close('rviz2')).resolves.toBe(false)
  })

  it('escalates to SIGKILL when the group ignores SIGTERM', async () => {
    const pid = 4242
    const killed: Array<{ pid: number; signal: string }> = []
    // Fake group stays alive until SIGKILL so close() escalates.
    let groupAlive = true
    const manager = new GuiManager({
      spawn: () => ({ pid, unref() {}, on() {}, kill() { return true } }),
      kill: (target, signal) => {
        killed.push({ pid: target, signal })
        if (signal === 'SIGKILL') groupAlive = false
        return true
      },
      groupAlive: () => groupAlive,
    })
    await manager.start({ label: 'stubborn', bin: 'app', args: [] })
    await manager.close('stubborn', { graceMs: 50 })
    expect(killed).toContainEqual({ pid: -pid, signal: 'SIGTERM' })
    expect(killed).toContainEqual({ pid: -pid, signal: 'SIGKILL' })
    expect(manager.list()).toHaveLength(0)
  })

  // A pid only proves `spawn()` succeeded. `ros2 run` dies in under a second on
  // a host where the package is missing, the `-d` config is unreadable, or the
  // display is unreachable — and the old code reported every one of those as a
  // running session (measured: `args: "--help"` → rviz2 printed usage, exited
  // 0.37 s, tool said `started: true`).
  describe('the start window', () => {
    /**
     * A child whose exit this test controls. Each spawn gets its OWN promise:
     * reusing one would make the second `start()` look already-finished.
     */
    function controlledSpawn(recorded: { output: string }): { spawn: SpawnFn; exit: (exit: { code: number | null; signal: NodeJS.Signals | null }) => void } {
      let pids = 7330
      const settlers: Array<(value: { code: number | null; signal: NodeJS.Signals | null }) => void> = []
      const spawn: SpawnFn = () => {
        pids += 1
        const pid = pids
        const done = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => { settlers.push(resolve) })
        return { pid, unref() {}, on() {}, kill() { return true }, done, readOutput: () => recorded.output }
      }
      return { spawn, exit: (exit) => { for (const settle of settlers.splice(0)) settle(exit) } }
    }

    it('does not report a session whose child exited inside the window', async () => {
      const child = controlledSpawn({ output: "Package 'rqt_graph' not found" })
      const manager = new GuiManager({ spawn: child.spawn, startGraceMs: 50 })
      const started = manager.start({ label: 'rqt_graph', bin: 'ros2', args: ['run', 'rqt_graph', 'rqt_graph'] })
      child.exit({ code: 1, signal: null })
      const result = await started
      expect(result.ok).toBe(false)
      if (result.ok) return
      expect(result.error).toContain('exit 1')
      // The reason has to travel with the refusal: this is the only moment it exists.
      expect(result.error).toContain("Package 'rqt_graph' not found")
      // And the label must not be burned by a session that never ran.
      expect(manager.list()).toHaveLength(0)
    })

    it('names the signal when the child was killed instead of exiting', async () => {
      const child = controlledSpawn({ output: '' })
      const manager = new GuiManager({ spawn: child.spawn, startGraceMs: 50 })
      const started = manager.start({ label: 'rviz2', bin: 'rviz2', args: [] })
      child.exit({ code: null, signal: 'SIGSEGV' })
      const result = await started
      expect(result.ok).toBe(false)
      if (result.ok) return
      expect(result.error).toContain('SIGSEGV')
      // No output → no dangling "captured output:" clause.
      expect(result.error).not.toContain('已捕获输出')
    })

    it('reports the session when the child outlives the window', async () => {
      const child = controlledSpawn({ output: '' })
      const manager = new GuiManager({ spawn: child.spawn, startGraceMs: 20 })
      const result = await manager.start({ label: 'rviz2', bin: 'rviz2', args: [], windowTitle: 'rviz2' })
      expect(result.ok).toBe(true)
      expect(manager.list()).toHaveLength(1)
    })

    it('keeps reporting the session when the spawner cannot observe an exit', async () => {
      // `done` absent = no evidence either way. Inventing a verdict from no
      // evidence is what this round is fixing; saying nothing is not.
      const manager = new GuiManager({
        spawn: () => ({ pid: 99, unref() {}, on() {}, kill() { return true } }),
        startGraceMs: 20,
      })
      const result = await manager.start({ label: 'rviz2', bin: 'rviz2', args: [] })
      expect(result.ok).toBe(true)
      expect(manager.list()).toHaveLength(1)
    })

    it('forgets a session whose child exits after the window', async () => {
      const handlers: Array<() => void> = []
      const spawn: SpawnFn = () => ({
        pid: 4242,
        unref() {},
        on(event: 'error' | 'exit', cb: (...cbArgs: never[]) => void) {
          if (event === 'exit') handlers.push(cb as () => void)
        },
        kill() { return true },
        done: undefined,
        readOutput: () => '',
      })
      const manager = new GuiManager({ spawn, startGraceMs: 0 })
      await manager.start({ label: 'rviz2', bin: 'rviz2', args: [] })
      expect(manager.list()).toHaveLength(1)
      // The GUI crashed five minutes later: `started` was true then, not now.
      for (const cb of handlers) cb()
      expect(manager.list()).toHaveLength(0)
    })

    it('does not let a dead session block its own label', async () => {
      const child = controlledSpawn({ output: 'boom' })
      const manager = new GuiManager({ spawn: child.spawn, startGraceMs: 50 })
      const first = manager.start({ label: 'rviz2', bin: 'rviz2', args: [] })
      child.exit({ code: 2, signal: null })
      expect((await first).ok).toBe(false)
      // Retrying the same label is legitimate: nothing is running under it.
      const second = await manager.start({ label: 'rviz2', bin: 'rviz2', args: [] })
      expect(second.ok).toBe(true)
    })
  })

  it('lists and finds X11 windows', async () => {
    const { manager } = makeManager()
    const windows = await manager.listWindows()
    expect(windows).toHaveLength(2)
    expect(windows[0]).toMatchObject({ id: '0x03a00007', x: 10, y: 20, width: 800, height: 600 })
    const found = await manager.findWindow('rviz')
    expect(found?.title).toContain('rviz2 - RViz')
  })

  it('parses real wmctrl -lG lines (geometry before host, variable whitespace)', async () => {
    const manager = new GuiManager({ windowCmd: async () => ({ ok: true, stdout: WMCTRL_REAL_OUTPUT }) })
    const windows = await manager.listWindows()
    expect(windows).toHaveLength(2)
    expect(windows[0]).toMatchObject({ id: '0x03c00008', x: 8000, y: 0, width: 1440, height: 2560, title: 'Desktop Icons 1' })
    expect(windows[1]).toMatchObject({ x: 3012, y: 1112, width: 2494, height: 1408 })
    expect(windows[1]?.title).toContain('Mozilla Firefox')
    const found = await manager.findWindow('firefox')
    expect(found?.id).toBe('0x00c00466')
  })

  it('captures via the injected screenshot fn', async () => {
    const { manager, shotLog } = makeManager()
    const result = await manager.capture({ windowTitle: 'rviz2' })
    if (!result.ok) throw new Error(result.error)
    expect(result.path).toMatch(/screen_\d+\.png$/)
    expect(shotLog[0]).toMatchObject({ opts: { windowTitle: 'rviz2' } })
  })

  // ── xdotool interaction (P4) ───────────────────────────────────────────

  it('clicks at absolute coordinates', async () => {
    const { manager, interactLog } = makeManager()
    const result = await manager.click({ x: 100, y: 200, button: 1 })
    expect(result.ok).toBe(true)
    expect(interactLog[0]?.args).toEqual(['mousemove', '100', '200', 'click', '1'])
  })

  it('clicks at a window center after activating it', async () => {
    const { manager, interactLog } = makeManager()
    const result = await manager.click({ windowTitle: 'rviz2' })
    expect(result.ok).toBe(true)
    expect(interactLog[0]?.args).toEqual(['windowactivate', '0x03a00007'])
    expect(interactLog[1]?.args).toEqual(['mousemove', '--window', '0x03a00007', '400', '300', 'click', '1'])
  })

  it('repeats a scroll click with --repeat', async () => {
    const { manager, interactLog } = makeManager()
    const result = await manager.click({ button: 4, count: 5 })
    expect(result.ok).toBe(true)
    expect(interactLog[0]?.args).toEqual(['click', '--repeat', '5', '--delay', '100', '4'])
  })

  it('reports a missing window for window-relative clicks', async () => {
    const { manager } = makeManager()
    const result = await manager.click({ windowTitle: 'nope' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain('未找到窗口')
  })

  it('drags from the window center to an offset in steps', async () => {
    const { manager, interactLog } = makeManager()
    const result = await manager.drag({ windowTitle: 'rviz2', toX: 200, toY: 150, steps: 2 })
    expect(result.ok).toBe(true)
    expect(interactLog[0]?.args).toEqual(['windowactivate', '0x03a00007'])
    expect(interactLog[1]?.args).toEqual([
      'mousemove', '--window', '0x03a00007', '400', '300',
      'mousedown', '1',
      'mousemove_relative', '--', '-100', '-75', 'sleep', '0.02',
      'mousemove_relative', '--', '-100', '-75', 'sleep', '0.02',
      'mouseup', '1',
    ])
  })

  it('defaults the drag start to the current pointer when absolute', async () => {
    const calls: Array<{ args: string[]; display?: string }> = []
    const interact: InteractFn = async (args) => {
      calls.push({ args })
      return args[0] === 'getmouselocation'
        ? { ok: true, stdout: 'x:500 y:600 screen:0 window:123' }
        : { ok: true, stdout: '' }
    }
    const manager = new GuiManager({ interact, screenshotDir: '/tmp/dsh-ros2-test' })
    const result = await manager.drag({ toX: 100, toY: 100, steps: 1 })
    expect(result.ok).toBe(true)
    expect(calls[0]?.args).toEqual(['getmouselocation'])
    expect(calls[1]?.args).toEqual(['mousemove', '500', '600', 'mousedown', '1', 'mousemove_relative', '--', '-400', '-500', 'sleep', '0.02', 'mouseup', '1'])
  })

  it('sends key combos and types text', async () => {
    const { manager, interactLog } = makeManager()
    const combo = await manager.key({ keys: 'ctrl+shift+r' })
    expect(combo.ok).toBe(true)
    expect(interactLog[0]?.args).toEqual(['key', 'ctrl+shift+r'])
    const typed = await manager.key({ text: 'hello world', delayMs: 50 })
    expect(typed.ok).toBe(true)
    expect(interactLog[1]?.args).toEqual(['type', '--delay', '50', 'hello world'])
    const focused = await manager.key({ windowTitle: 'rqt_graph', keys: 'Return' })
    expect(focused.ok).toBe(true)
    expect(interactLog[2]?.args).toEqual(['windowactivate', '0x04b00008'])
    expect(interactLog[3]?.args).toEqual(['key', 'Return'])
  })

  it('rejects key() with neither keys nor text', async () => {
    const { manager } = makeManager()
    const result = await manager.key({})
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain('keys 或 text')
  })
})

// ── vision providers ─────────────────────────────────────────────────────



// ── L3 tools ─────────────────────────────────────────────────────────────

const execStub = { agent: { id: 'test' }, signal: new AbortController().signal } as never

class LocalMockVision implements VisionProvider {
  readonly name = 'mock'
  async describe(): Promise<string> { return '[mock vision] ok' }
}

function visualDeps(opts: { approval?: () => Promise<string>; allowedApplications?: string[] } = {}) {
  const { manager } = makeManager(opts.allowedApplications ? { allowedApplications: opts.allowedApplications } : {})
  const deps: ToolDeps = {
    run: async () => ({ ok: true, command: '', stdout: '', stderr: '', exitCode: 0, timedOut: false, durationMs: 0 }),
    gui: manager,
    vision: new LocalMockVision(),
    ...(opts.approval ? { approval: opts.approval } : {}),
  }
  return { deps, manager }
}

function tool(deps: ToolDeps, name: string) {
  const found = createRos2Tools(deps).find((t) => t.name === name)
  if (!found) throw new Error(`tool ${name} not found`)
  return found
}

/** visualDeps, plus the screenshot recorder (to assert WHERE the write went). */
function visualDeps2(opts: { approval?: () => Promise<string> } = {}) {
  const spawnLog: Array<{ bin: string; args: string[]; env: Record<string, string> }> = []
  const shotLog: Array<{ output: string; opts: unknown }> = []
  const manager = new GuiManager({
    spawn: fakeSpawn(spawnLog),
    windowCmd: fakeWindowCmd(),
    screenshot: fakeScreenshot(shotLog),
    interact: fakeInteract([]),
    screenshotDir: '/tmp/dsh-ros2-test',
    startGraceMs: 0,
  })
  const deps: ToolDeps = {
    run: async () => ({ ok: true, command: '', stdout: '', stderr: '', exitCode: 0, timedOut: false, durationMs: 0 }),
    gui: manager,
    vision: new LocalMockVision(),
    ...(opts.approval ? { approval: opts.approval } : {}),
  }
  return { deps, manager, shotLog }
}

describe('L3 visualization tools', () => {
  it('ros2_gui_start launches a preset', async () => {
    const { deps, manager } = visualDeps()
    const out = (await tool(deps, 'ros2_gui_start').execute({ app: 'rviz2' }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(out.data).toMatchObject({ started: true })
    expect(manager.list()).toHaveLength(1)
    const dup = (await tool(deps, 'ros2_gui_start').execute({ app: 'rqt_graph', label: 'rviz2' }, execStub)) as ToolResult
    expect(dup.error?.code).toBe('START_FAILED')
  })

  it('ros2_gui_list returns sessions and windows', async () => {
    const { deps } = visualDeps()
    await tool(deps, 'ros2_gui_start').execute({ app: 'rviz2' }, execStub)
    const out = (await tool(deps, 'ros2_gui_list').execute({}, execStub)) as ToolResult
    expect(out.data).toMatchObject({ sessions: [{ label: 'rviz2' }] })
    const data = out.data as { windows: Array<{ title: string }> }
    expect(data.windows).toHaveLength(2)
    expect(data.windows[0]?.title).toBe('rviz2 - RViz')
  })

  it('ros2_gui_close stops a session', async () => {
    const { deps, manager } = visualDeps()
    await tool(deps, 'ros2_gui_start').execute({ app: 'rviz2' }, execStub)
    const out = (await tool(deps, 'ros2_gui_close').execute({ label: 'rviz2' }, execStub)) as ToolResult
    expect(out.data).toMatchObject({ closed: true })
    expect(manager.list()).toHaveLength(0)
  })

  it('ros2_screenshot captures to a path', async () => {
    const { deps } = visualDeps()
    const out = (await tool(deps, 'ros2_screenshot').execute({}, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(out.data).toMatchObject({ path: expect.stringContaining('.png') })
  })

  // ── capture destination gate ───────────────────────────────────────────
  //
  // `ros2_screenshot` / `ros2_gui_observe` write image bytes to a caller-chosen
  // path. Measured against the old code with the built lib:
  //   'shot.png'                 -> /tmp/dsh-ros2/shot.png      (fine)
  //   '../../etc/evil.png'       -> /etc/evil.png               (escaped)
  //   '/home/…/index.html'       -> accepted, .html and all
  // so the destination is assessed (and gated) before anything is captured.

  it('ros2_screenshot refuses a relative output that climbs out of the capture dir', async () => {
    const { deps } = visualDeps()
    const out = (await tool(deps, 'ros2_screenshot').execute({ output: '../../../../tmp/evil.png' }, execStub)) as ToolResult
    expect(out.ok).toBe(false)
    expect(out.error?.code).toBe('OUTPUT_TRAVERSAL')
  })

  it('ros2_screenshot refuses an output that is not a PNG name', async () => {
    const { deps } = visualDeps()
    const out = (await tool(deps, 'ros2_screenshot').execute({ output: '/tmp/notes.html' }, execStub)) as ToolResult
    expect(out.ok).toBe(false)
    expect(out.error?.code).toBe('OUTPUT_WRONG_EXTENSION')
  })

  it('ros2_screenshot needs approval for a destination outside the screenshot dir', async () => {
    const outside = '/tmp/dsh-ros2-outside-shot.png'
    const denied = (await tool(visualDeps().deps, 'ros2_screenshot').execute({ output: outside }, execStub)) as ToolResult
    expect(denied.ok).toBe(false)
    expect(denied.error?.code).toBe('APPROVAL_DENIED')

    const { deps, shotLog } = visualDeps2({ approval: async () => 'allowed-once' })
    const allowed = (await tool(deps, 'ros2_screenshot').execute({ output: outside }, execStub)) as ToolResult
    expect(allowed.ok).toBe(true)
    expect(allowed.data).toMatchObject({ path: outside })
    expect(shotLog[0]?.output).toBe(outside)
  })

  it('ros2_screenshot refuses a symlinked destination', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'dsh-shot-test-'))
    try {
      const real = path.join(dir, 'real.png')
      await writeFile(real, 'x')
      const link = path.join(dir, 'link.png')
      await symlink(real, link)
      const { deps } = visualDeps2({ approval: async () => 'allowed-once' })
      const out = (await tool(deps, 'ros2_screenshot').execute({ output: link }, execStub)) as ToolResult
      expect(out.ok).toBe(false)
      expect(out.error?.code).toBe('OUTPUT_SYMLINK')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('ros2_gui_observe decides the destination BEFORE launching a window', async () => {
    const { deps, manager } = visualDeps()
    const out = (await tool(deps, 'ros2_gui_observe').execute({ app: 'rviz2', output: '/tmp/elsewhere.png' }, execStub)) as ToolResult
    expect(out.ok).toBe(false)
    expect(out.error?.code).toBe('APPROVAL_DENIED')
    expect(manager.list()).toHaveLength(0)
  })

  it('keeps the screenshot directory private (no group/other access)', async () => {
    const { deps } = visualDeps()
    await tool(deps, 'ros2_screenshot').execute({}, execStub)
    const st = await stat('/tmp/dsh-ros2-test')
    expect(st.isDirectory()).toBe(true)
    expect(st.mode & 0o077).toBe(0)
    expect(st.uid).toBe(process.getuid?.())
  })


  it('ros2_gui_observe starts, captures and describes', async () => {
    const { deps } = visualDeps()
    const out = (await tool(deps, 'ros2_gui_observe').execute({ app: 'rqt_graph' }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(out.data).toMatchObject({ label: 'rqt_graph' })
    expect((out.data as { description: string }).description).toContain('[mock vision]')
  })

  // ── L3 interaction tools (P4) ──────────────────────────────────────────

  it('ros2_gui_interact click at absolute coordinates requires approval', async () => {
    // No windowTitle = whatever is focused (e.g. a terminal): the tool must not
    // inject input silently, and with no approval service that is a denial.
    const denied = (await tool(visualDeps().deps, 'ros2_gui_interact').execute({ action: 'click', x: 100, y: 200, button: 1 }, execStub)) as ToolResult
    expect(denied.ok).toBe(false)
    expect(denied.error?.code).toBe('APPROVAL_DENIED')

    const { deps } = visualDeps({ approval: async () => 'allowed-once' })
    const out = (await tool(deps, 'ros2_gui_interact').execute({ action: 'click', x: 100, y: 200, button: 1 }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(out.data).toMatchObject({ button: 1, count: 1, x: 100, y: 200 })
  })

  it('ros2_gui_interact click activates a window and clicks its center', async () => {
    const { deps } = visualDeps()
    const out = (await tool(deps, 'ros2_gui_interact').execute({ action: 'click', windowTitle: 'rviz2' }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(out.data).toMatchObject({ button: 1, window: '0x03a00007', x: 400, y: 300 })
  })

  it('ros2_gui_interact drag inside a window and validates toX/toY', async () => {
    const { deps } = visualDeps()
    const out = (await tool(deps, 'ros2_gui_interact').execute({ action: 'drag', windowTitle: 'rviz2', toX: 300, toY: 400, steps: 2 }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(out.data).toMatchObject({ button: 1, window: '0x03a00007', fromX: 400, fromY: 300, toX: 300, toY: 400 })
    const missing = (await tool(deps, 'ros2_gui_interact').execute({ action: 'drag', windowTitle: 'rviz2' }, execStub)) as ToolResult
    expect(missing.error?.code).toBe('INVALID_INPUT')
  })

  it('ros2_gui_interact key sends combos or text, not both', async () => {
    const { deps } = visualDeps({ approval: async () => 'allowed-once' })
    const combo = (await tool(deps, 'ros2_gui_interact').execute({ action: 'key', keys: 'ctrl+shift+r' }, execStub)) as ToolResult
    expect(combo.ok).toBe(true)
    expect(combo.data).toMatchObject({ kind: 'keys', value: 'ctrl+shift+r' })
    const typed = (await tool(deps, 'ros2_gui_interact').execute({ action: 'key', text: 'hello' }, execStub)) as ToolResult
    expect(typed.data).toMatchObject({ kind: 'text', value: 'hello' })
    const both = (await tool(deps, 'ros2_gui_interact').execute({ action: 'key', keys: 'a', text: 'b' }, execStub)) as ToolResult
    expect(both.error?.code).toBe('INVALID_INPUT')
    const neither = (await tool(deps, 'ros2_gui_interact').execute({ action: 'key' }, execStub)) as ToolResult
    expect(neither.error?.code).toBe('INVALID_INPUT')
    // note: an invalid action is rejected by the parameter enum (ToolArgsError)
  })

  it('interaction tool fails closed without a GUI manager', async () => {
    const bare: ToolDeps = { run: async () => ({ ok: true, command: '', stdout: '', stderr: '', exitCode: 0, timedOut: false, durationMs: 0 }) }
    const click = (await tool(bare, 'ros2_gui_interact').execute({ action: 'click' }, execStub)) as ToolResult
    expect(click.error?.code).toBe('GUI_UNAVAILABLE')
    const key = (await tool(bare, 'ros2_gui_interact').execute({ action: 'key', keys: 'a' }, execStub)) as ToolResult
    expect(key.error?.code).toBe('GUI_UNAVAILABLE')
  })

  // ── L3 allowlist / approval gate (safety-todo §17) ─────────────────────

  it('classifies an allowlisted application window as confined', async () => {
    const { manager } = makeManager()
    await expect(manager.classifyInteraction('rviz2')).resolves.toMatchObject({
      kind: 'confined', window: { id: '0x03a00007', title: 'rviz2 - RViz' },
    })
    await expect(manager.classifyInteraction('rqt_graph')).resolves.toMatchObject({ kind: 'confined' })
  })

  it('never treats an unspecified target as confined', async () => {
    const { manager } = makeManager()
    for (const value of [undefined, '', '   ']) {
      const verdict = await manager.classifyInteraction(value)
      expect(verdict.kind).toBe('unconfined')
    }
  })

  it('separates "no such window" from "not allowlisted"', async () => {
    const { manager } = makeManager()
    expect((await manager.classifyInteraction('firefox')).kind).toBe('not-found')
    // A non-allowlisted window that DOES exist is unconfined (needs approval),
    // not not-found: the two need different handling.
    const { manager: real } = makeManager({ windowCmd: async () => ({ ok: true, stdout: WMCTRL_REAL_OUTPUT }) })
    const verdict = await real.classifyInteraction('Desktop Icons')
    expect(verdict.kind).toBe('unconfined')
    if (verdict.kind === 'unconfined') expect(verdict.reason).toContain('Desktop Icons 1')
  })

  it('does not let a caller assert its way into the allowlist', async () => {
    // Only non-allowlisted windows exist, but the caller claims "rviz2".
    // Resolution fails (not-found) — it must NOT be reported as confined.
    const { manager } = makeManager({ windowCmd: async () => ({ ok: true, stdout: WMCTRL_REAL_OUTPUT }) })
    expect((await manager.classifyInteraction('rviz2')).kind).toBe('not-found')
  })

  it('honours a configured allowlist and matches titles case-insensitively', () => {
    expect(isAllowedWindowTitle('rviz2 - RViz', DEFAULT_ALLOWED_APPLICATIONS)).toBe(true)
    expect(isAllowedWindowTitle('Firefox', DEFAULT_ALLOWED_APPLICATIONS)).toBe(false)
    expect(isAllowedWindowTitle('rqt_graph', DEFAULT_ALLOWED_APPLICATIONS)).toBe(true)
    expect(isAllowedWindowTitle('Terminal', DEFAULT_ALLOWED_APPLICATIONS)).toBe(false)
    expect(isAllowedWindowTitle('Terminal', ['terminal'])).toBe(true)
    // An empty entry must not act as a wildcard.
    expect(isAllowedWindowTitle('anything', ['', '  '])).toBe(false)
  })

  it('drives an allowlisted window without approval', async () => {
    const { deps } = visualDeps()
    const out = (await tool(deps, 'ros2_gui_interact').execute({ action: 'key', windowTitle: 'rqt_graph', keys: 'ctrl+shift+r' }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
  })

  it('gates typing into a non-allowlisted window behind approval', async () => {
    const { manager } = makeManager({ windowCmd: async () => ({ ok: true, stdout: WMCTRL_REAL_OUTPUT }) })
    const base: ToolDeps = { run: async () => ({ ok: true, command: '', stdout: '', stderr: '', exitCode: 0, timedOut: false, durationMs: 0 }), gui: manager }

    // This is the host-input-injection path: no approval service => denial.
    const denied = (await tool(base, 'ros2_gui_interact').execute({ action: 'key', windowTitle: 'Desktop Icons', text: 'rm -rf /\n' }, execStub)) as ToolResult
    expect(denied.ok).toBe(false)
    expect(denied.error?.code).toBe('APPROVAL_DENIED')

    const reasons: string[] = []
    const approved = { ...base, approval: async (req: unknown) => { reasons.push(String((req as { reason?: string }).reason ?? '')); return 'allowed-once' } }
    const out = (await tool(approved, 'ros2_gui_interact').execute({ action: 'key', windowTitle: 'Desktop Icons', text: 'rm -rf /\n' }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(reasons[0]).toContain('非白名单')
    expect(reasons[0]).toContain('Desktop Icons 1')
  })

  it('reports a missing window without asking for approval', async () => {
    let asked = 0
    const { deps } = visualDeps({ approval: async () => { asked += 1; return 'allowed-once' } })
    const out = (await tool(deps, 'ros2_gui_interact').execute({ action: 'click', windowTitle: 'firefox' }, execStub)) as ToolResult
    expect(out.ok).toBe(false)
    expect(out.error?.code).toBe('INTERACT_FAILED')
    // A window that does not exist cannot be interacted with, so prompting
    // the user would be a pointless (and misleading) approval.
    expect(asked).toBe(0)
  })

  it('lets an operator extend the allowlist through the manager', async () => {
    const { deps } = visualDeps({ allowedApplications: ['terminal'] })
    const out = (await tool(deps, 'ros2_gui_interact').execute({ action: 'key', windowTitle: 'rviz2', keys: 'a' }, execStub)) as ToolResult
    // rviz2 is no longer allowlisted, and there is no approval service.
    expect(out.error?.code).toBe('APPROVAL_DENIED')
  })
})

// ── the GUI child's environment (round 33) ───────────────────────────────
//
// Measured on the maintenance host: `command -v rviz2` in a bare login shell is
// EMPTY, and `/opt/ros/jazzy/bin/rviz2` only exists after sourcing the
// deployment's `install/setup.bash`. `ros2_gui_start` exec'd the preset on the
// plugin's own `process.env`, so on that host it could never have started a
// window. These cases assert the child receives the SOURCED environment, and
// that the judged ROS_LOG_DIR still outranks whatever the setup exported.

describe('GUI child environment', () => {
  function guiDeps(opts: { envStdout: string; rosLogDir?: string; runError?: Partial<{ ok: boolean; error: string; exitCode: number | null }> } = { envStdout: '' }) {
    const spawnLog: Array<{ bin: string; args: string[]; env: Record<string, string> }> = []
    const manager = new GuiManager({
      spawn: fakeSpawn(spawnLog),
      windowCmd: fakeWindowCmd(),
      screenshot: fakeScreenshot([]),
      interact: fakeInteract([]),
      screenshotDir: '/tmp/dsh-ros2-test',
    })
    const deps: ToolDeps = {
      run: async (bin, args) => ({
        ok: opts.runError?.ok ?? true,
        command: `${bin} ${args.join(' ')}`,
        stdout: opts.runError !== undefined ? '' : opts.envStdout,
        stderr: '',
        exitCode: opts.runError?.exitCode ?? 0,
        timedOut: false,
        durationMs: 1,
        ...(opts.runError?.error !== undefined ? { error: opts.runError.error } : {}),
      }),
      gui: manager,
      ...(opts.rosLogDir !== undefined ? { rosLogDir: opts.rosLogDir } : {}),
    }
    return { deps, spawnLog }
  }

  it('starts rviz2 with the environment the setup chain exports, not the plugin PATH', async () => {
    const { deps, spawnLog } = guiDeps({
      envStdout: 'PATH=/opt/ros/jazzy/bin:/usr/bin\u0000ROS_DISTRO=jazzy\u0000MARKER=from-setup\u0000',
    })
    const out = (await tool(deps, 'ros2_gui_start').execute({ app: 'rviz2' }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(spawnLog[0]?.bin).toBe('ros2')
    expect(spawnLog[0]?.args).toContain('rviz2')
    expect(spawnLog[0]?.env.PATH).toBe('/opt/ros/jazzy/bin:/usr/bin')
    expect(spawnLog[0]?.env.MARKER).toBe('from-setup')
    expect(spawnLog[0]?.env.ROS_DISTRO).toBe('jazzy')
  })

  it('the judged ROS_LOG_DIR outranks the one the setup exported', async () => {
    const judged = await mkdtemp(path.join(os.tmpdir(), 'dsh-ros2-judged-log-'))
    try {
      const { deps, spawnLog } = guiDeps({
        envStdout: 'ROS_LOG_DIR=/tmp/wide-open\u0000MARKER=1\u0000',
        rosLogDir: judged,
      })
      const out = (await tool(deps, 'ros2_gui_start').execute({ app: 'rqt_graph' }, execStub)) as ToolResult
      expect(out.ok).toBe(true)
      expect(spawnLog[0]?.env.MARKER).toBe('1')
      // The value in force is the judged one, never the stale copy from the shell.
      expect(spawnLog[0]?.env.ROS_LOG_DIR).toBe(judged)
    } finally {
      await rm(judged, { recursive: true, force: true })
    }
  })

  it('still starts the app when the capture fails, and says the child is on bare PATH', async () => {
    const { deps, spawnLog } = guiDeps({ envStdout: '', runError: { ok: false, exitCode: null, error: 'ENOENT' } })
    const out = (await tool(deps, 'ros2_gui_start').execute({ app: 'rviz2' }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(spawnLog[0]?.env.PATH).toBeDefined()
    expect((out.warnings ?? []).join(' ')).toContain('裸 PATH')
  })

  it('ros2_gui_observe launches its window through the same environment', async () => {
    const { deps, spawnLog } = guiDeps({ envStdout: 'MARKER=observe-path\u0000PATH=/opt/ros/jazzy/bin\u0000' })
    await tool(deps, 'ros2_gui_observe').execute({ app: 'rqt_graph' }, execStub)
    expect(spawnLog[0]?.env.MARKER).toBe('observe-path')
  })

  it('keeps the window on the display the inspecting tools look at', async () => {
    // The setup script exporting a DISPLAY must not move the child off the
    // display that `wmctrl` / `xdotool` / screenshot (all on the plugin's env)
    // inspect — otherwise the session is listed and can never be found.
    const before = process.env.DISPLAY
    process.env.DISPLAY = ':77'
    try {
      const { deps, spawnLog } = guiDeps({ envStdout: 'DISPLAY=:99\u0000MARKER=1\u0000' })
      const out = (await tool(deps, 'ros2_gui_start').execute({ app: 'rqt_graph' }, execStub)) as ToolResult
      expect(out.ok).toBe(true)
      expect(spawnLog[0]?.env.DISPLAY).toBe(':77')
      expect(spawnLog[0]?.env.MARKER).toBe('1')
    } finally {
      if (before === undefined) delete process.env.DISPLAY
      else process.env.DISPLAY = before
    }
  })

  it('ros2_gui_start resolves a relative configFile once for -d (round 41)', async () => {
    const { deps, spawnLog } = guiDeps({ envStdout: '' })
    const out = (await tool(deps, 'ros2_gui_start').execute(
      { app: 'rviz2', configFile: 'r41-fixtures/view.rviz' },
      execStub,
    )) as ToolResult
    expect(out.ok).toBe(true)
    const args = spawnLog[0]?.args ?? []
    const idx = args.indexOf('-d')
    expect(idx).toBeGreaterThan(-1)
    expect(args[idx + 1]).toBe(path.resolve('r41-fixtures/view.rviz'))
  })
})
