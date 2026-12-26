import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildRos2InstallDownloadCommand, createRos2Tools, type CoreToolDeps } from '../src/tools.js'
import { APPROVAL_PROMPT_BYTES, type RunFn, type ToolResult, type RosResult, declareExpectedBundles, getSessionRosSetup, registerLoadedBundle, setSessionRosSetup } from 'dsh-ros2-common'

// The ros2_install interactive flow drives a real pseudo-terminal through
// scripts/pty_session.py (python3 + pty). Some headless/container environments
// mount devpts with ptmxmode=000, which blocks *new* pty allocation for
// non-root and makes pty.openpty() raise "out of pty devices". In that case the
// tool cannot run at all, so skip the PTY test rather than fail the suite;
// CI (ubuntu) can allocate ptys and still exercises the full flow.
function canAllocatePty(): boolean {
  try {
    execFileSync('python3', ['-c', 'import pty; pty.openpty()'], { stdio: 'ignore', timeout: 5000 })
    return true
  } catch {
    return false
  }
}
const ptyUsable = canAllocatePty()

function makeRun(handler: (bin: string, args: string[]) => Partial<RosResult>): RunFn {
  return async (bin, args) => {
    const overrides = handler(bin, args)
    return {
      ok: true,
      command: `${bin} ${args.join(' ')}`,
      stdout: '',
      stderr: '',
      exitCode: 0,
      timedOut: false,
      durationMs: 1,
      ...overrides,
    }
  }
}

const execStub = { agent: { id: 'test-agent' } } as never

function tool(name: string, run: RunFn) {
  const found = createRos2Tools({ run }).find((t) => t.name === name)
  if (!found) throw new Error(`tool ${name} not found`)
  return found
}

async function call(name: string, run: RunFn, args: Record<string, unknown>): Promise<ToolResult> {
  return (await tool(name, run).execute(args, execStub)) as ToolResult
}

/** Call one tool with extra deps (e.g. the skill-catalogue probe) and a fixed ros2 probe. */
async function callWith(
  name: string,
  extra: Partial<CoreToolDeps>,
  args: Record<string, unknown> = {},
): Promise<ToolResult> {
  const run = makeRun(() => ({ stdout: '__AMENT=/opt/ros/jazzy\n__PKGS=120\n__NODES=3\n' }))
  const found = createRos2Tools({ run, ...extra }).find((t) => t.name === name)
  if (!found) throw new Error(`tool ${name} not found`)
  return (await found.execute(args, execStub)) as ToolResult
}

function tool2(name: string, run: RunFn, approval: () => Promise<string>) {
  const found = createRos2Tools({ run, approval }).find((t) => t.name === name)
  if (!found) throw new Error(`tool ${name} not found`)
  return found
}



describe('ros2_pkg_list', () => {
  it('lists and filters packages client-side', async () => {
    const run = makeRun(() => ({ stdout: 'ament_cmake\nbar_msgs\nusb_cam\n' }))
    const all = await call('ros2_pkg_list', run, {})
    expect(all.data).toMatchObject({ count: 3 })
    const filtered = await call('ros2_pkg_list', run, { search: 'cam' })
    expect(filtered.data).toMatchObject({ count: 1, packages: ['usb_cam'] })
  })
})

describe('ros2_node_info', () => {
  it('parses node info into structured data', async () => {
    const run = makeRun(() => ({
      stdout: '/cm\n  Subscribers:\n    /a: std_msgs/msg/String\n  Publishers:\n    /b: std_msgs/msg/Int32\n',
    }))
    const out = await call('ros2_node_info', run, { node: '/cm' })
    expect(out.data).toMatchObject({
      node: '/cm',
      subscribers: [{ name: '/a', type: 'std_msgs/msg/String' }],
      publishers: [{ name: '/b', type: 'std_msgs/msg/Int32' }],
    })
  })
})

describe('ros2_topic_echo', () => {
  it('parses JSON samples', async () => {
    const run = makeRun(() => ({ stdout: '{"position": [1.0, 2.0]}' }))
    const out = await call('ros2_topic_echo', run, { topic: '/joint_states' })
    expect(out.data).toEqual({ position: [1.0, 2.0] })
    expect(out.command).toContain('--once')
  })
  it('falls back to raw text for non-JSON output', async () => {
    const run = makeRun(() => ({ stdout: 'header:\n  stamp: 1\n' }))
    const out = await call('ros2_topic_echo', run, { topic: '/t' })
    expect(out.data).toEqual({ raw: 'header:\n  stamp: 1' })
  })

  // Round 37 measured this on Jazzy against a publisher that publishes ONE
  // latched sample and stays alive (the documented shape of /tf_static and
  // /safety/state): `--once` alone reads it, `--qos-durability transient_local`
  // alone times out, and `ros2 topic info -v` shows the waiting reader as
  // BEST_EFFORT + TRANSIENT_LOCAL. Naming one QoS dimension leaves the other at
  // the CLI's system default, and that pair is one DDS never matches
  // (transient-local requires reliable). The recipe the tool and the skills
  // advertised for latched topics therefore could not work.
  describe('latched reads (transient_local)', () => {
    it('pairs transient_local with reliable, the only pairing DDS matches', async () => {
      const captured: string[][] = []
      const run = makeRun((bin, args) => {
        captured.push(args)
        return { stdout: 'transforms: []\n' }
      })
      await call('ros2_topic_echo', run, { topic: '/tf_static', qosDurability: 'transient_local' })
      const echoArgs = captured.find((a) => a[0] === 'topic' && a[1] === 'echo')
      expect(echoArgs).toBeDefined()
      const durability = echoArgs!.indexOf('--qos-durability')
      const reliability = echoArgs!.indexOf('--qos-reliability')
      expect(echoArgs![durability + 1]).toBe('transient_local')
      expect(echoArgs![reliability + 1]).toBe('reliable')
    })

    it('keeps an explicit qosReliability instead of overriding it', async () => {
      const captured: string[][] = []
      const run = makeRun((bin, args) => {
        captured.push(args)
        return { stdout: 'x: 1\n' }
      })
      await call('ros2_topic_echo', run, { topic: '/t', qosDurability: 'transient_local', qosReliability: 'best_effort' })
      const echoArgs = captured.find((a) => a[0] === 'topic' && a[1] === 'echo')
      expect(echoArgs![echoArgs!.indexOf('--qos-reliability') + 1]).toBe('best_effort')
    })

    it('does not add reliability for a deliberate volatile read', async () => {
      // The implied reliable is scoped to transient_local on purpose: reading a
      // best-effort sensor topic with `qosDurability: "volatile"` must keep
      // matching it, and a reliable reader does not match a best-effort writer.
      const captured: string[][] = []
      const run = makeRun((bin, args) => {
        captured.push(args)
        return { stdout: 'x: 1\n' }
      })
      await call('ros2_topic_echo', run, { topic: '/scan', qosDurability: 'volatile' })
      const echoArgs = captured.find((a) => a[0] === 'topic' && a[1] === 'echo')
      expect(echoArgs).not.toContain('--qos-reliability')
    })

    it('passes no QoS switch at all when the caller names none', async () => {
      // Measured: the CLI's own default profile is the one that reads BOTH a
      // latched transient-local publisher and an ordinary volatile one. Adding
      // a QoS switch here (or a blanket reliability) would break that.
      const captured: string[][] = []
      const run = makeRun((bin, args) => {
        captured.push(args)
        return { stdout: 'x: 1\n' }
      })
      await call('ros2_topic_echo', run, { topic: '/joint_states' })
      const echoArgs = captured.find((a) => a[0] === 'topic' && a[1] === 'echo')
      expect(echoArgs).not.toContain('--qos-reliability')
      expect(echoArgs).not.toContain('--qos-durability')
    })
  })
})

describe('ros2_graph', () => {
  it('enumerates nodes and folds their info', async () => {
    const byNode = new Map<string, string>([
      ['/a', '/a\n  Publishers:\n    /t1: std_msgs/msg/String\n'],
      ['/b', '/b\n  Subscribers:\n    /t1: std_msgs/msg/String\n'],
    ])
    const run = makeRun((bin, args) => {
      if (args[0] === 'node' && args[1] === 'list') return { stdout: '/a\n/b\n' }
      const node = args[2] ?? ''
      return { stdout: byNode.get(node) ?? '' }
    })
    const out = await call('ros2_graph', run, { maxNodes: 8 })
    expect(out.data).toMatchObject({
      totalNodes: 2,
      sampledNodes: 2,
      topics: ['/t1'],
    })
    expect((out.data as { nodes: unknown[] }).nodes).toHaveLength(2)
  })
})

describe('ros2_rosdep_check', () => {
  it('reports missing dependencies as a finding, not a failure', async () => {
    const run = makeRun(() => ({
      ok: false,
      exitCode: 1,
      stdout: 'Missing dependencies:\n  - python3-foo\n',
    }))
    const out = await call('ros2_rosdep_check', run, { paths: 'src' })
    expect(out.ok).toBe(true)
    expect(out.data).toMatchObject({ status: 'missing' })
  })
})

describe('command failures', () => {
  it('returns ok:false with an error code on non-zero exit', async () => {
    const run = makeRun(() => ({ ok: false, exitCode: 2, stderr: 'boom' }))
    const out = await call('ros2_node_list', run, {})
    expect(out.ok).toBe(false)
    expect(out.error).toMatchObject({ code: 'COMMAND_FAILED' })
    expect(out.warnings).toContain('boom')
  })
  it('returns ok:false with TIMEOUT when killed', async () => {
    const run = makeRun(() => ({ ok: false, timedOut: true, error: 'timed out after 8000ms' }))
    const out = await call('ros2_topic_echo', run, { topic: '/t', timeoutMs: 8000 })
    expect(out.ok).toBe(false)
    expect(out.error?.code).toBe('TIMEOUT')
  })
})

describe('ros2_tf_list / ros2_tf_echo (one-process TF snapshot, #14)', () => {
  // Shape produced by `scripts/ros2_topology.py --tf`, which samples /tf and
  // the latched /tf_static in the same process.
  const frames = [
    { parent: 'odom', child: 'base_link', static: false, translation: { x: 2 }, rotation: { w: 1 } },
    { parent: 'base_link', child: 'camera_link', static: true, translation: { z: 0.2 }, rotation: { w: 1 } },
  ]
  const snapshot = (list: unknown[] = frames) => JSON.stringify({
    ok: true,
    tf: {
      frames: list,
      count: list.length,
      dynamic: list.filter((f) => !(f as { static?: boolean }).static).length,
      static: list.filter((f) => (f as { static?: boolean }).static).length,
    },
  })

  it('lists dynamic and latched static frames together', async () => {
    const run = makeRun((bin, args) => {
      expect(bin).toBe('python3')
      expect(args[0]).toContain('ros2_topology.py')
      return { stdout: snapshot() }
    })
    const out = await call('ros2_tf_list', run, {})
    expect(out.data).toMatchObject({ count: 2, static: 1, dynamic: 1 })
    expect((out.data as { frames: unknown[] }).frames).toEqual([
      { parent: 'odom', child: 'base_link', static: false },
      { parent: 'base_link', child: 'camera_link', static: true },
    ])
  })

  it('never reports an empty tree while frames exist (the #14 regression)', async () => {
    const run = makeRun(() => ({ stdout: snapshot() }))
    const out = await call('ros2_tf_list', run, {})
    expect((out.data as { count: number }).count).toBe(2)
  })

  it('resolves a direct transform', async () => {
    const run = makeRun(() => ({ stdout: snapshot() }))
    const out = await call('ros2_tf_echo', run, { target: '/camera_link', source: '/base_link' })
    expect(out.data).toMatchObject({ found: true, parent: 'base_link', child: 'camera_link', static: true })
  })

  it('resolves an inverse transform and marks it', async () => {
    const run = makeRun(() => ({ stdout: snapshot() }))
    const out = await call('ros2_tf_echo', run, { target: '/odom', source: '/base_link' })
    expect(out.data).toMatchObject({ found: true, inverted: true, parent: 'odom', child: 'base_link' })
  })

  it('reports not found with the frames that do exist', async () => {
    const run = makeRun(() => ({ stdout: snapshot() }))
    const out = await call('ros2_tf_echo', run, { target: '/nope', source: '/map' })
    expect(out.data).toMatchObject({ found: false })
    expect((out.data as { availableFrames: unknown[] }).availableFrames).toHaveLength(2)
  })
})

describe('ros2_topology', () => {
  const snapshot = JSON.stringify({
    ok: true,
    nodes: [{ name: '/lab_action', services: ['/lab/fibonacci/_action/send_goal: example_interfaces/action/Fibonacci_SendGoal'] }],
    topics: [{ name: '/chatter', types: ['std_msgs/msg/String'], publishers: 1, subscribers: 1 }],
    services: [{ name: '/spawn', types: ['turtlesim/srv/Spawn'] }],
    actions: [{ name: '/lab/fibonacci', types: ['example_interfaces/action/Fibonacci'], served_by: ['/lab_action'] }],
    counts: { nodes: 1, topics: 1, services: 1, actions: 1, tf_frames: 0 },
    elapsed_ms: 12,
  })

  it('returns the whole topology in one call', async () => {
    const run = makeRun((bin, args) => {
      expect(bin).toBe('python3')
      expect(args[0]).toContain('ros2_topology.py')
      return { stdout: snapshot }
    })
    const out = await call('ros2_topology', run, {})
    expect(out.data).toMatchObject({ ok: true, counts: { nodes: 1, topics: 1, actions: 1 } })
  })

  it('only asks the helper for the optional dimensions when requested', async () => {
    const seen: string[][] = []
    const run = makeRun((_bin, args) => {
      seen.push(args)
      return { stdout: snapshot }
    })
    await call('ros2_topology', run, {})
    await call('ros2_topology', run, { tf: true, rates: true, tfTimeout: 2, params: true })
    expect(seen[0]).not.toContain('--tf')
    expect(seen[0]).not.toContain('--rates')
    expect(seen[0]).not.toContain('--params')
    expect(seen[1]).toEqual(expect.arrayContaining(['--tf', '--rates', '--params']))
    expect(seen[1]).toEqual(expect.arrayContaining(['--tf-timeout', '2', '--rates-window', '2']))
  })

  it('passes a node filter through, so several nodes cost one call', async () => {
    const seen: string[][] = []
    const run = makeRun((_bin, args) => {
      seen.push(args)
      return { stdout: snapshot }
    })
    await call('ros2_topology', run, { node: '/talker,/listener' })
    expect(seen[0]).toEqual(expect.arrayContaining(['--node', '/talker,/listener']))
  })
})

describe('ros2_topic_sample', () => {
  const sampled = JSON.stringify({
    samples: {
      '/chatter': {
        topic: '/chatter', found: true, types: ['std_msgs/msg/String'],
        publishers: 1, subscribers: 1, count: 4, hz: 0.99, window_s: 4.02,
        last: { data: 'hi' },
      },
    },
  })

  it('returns message, rate and counts from a single call', async () => {
    const run = makeRun((bin, args) => {
      expect(bin).toBe('python3')
      expect(args[0]).toContain('ros2_topology.py')
      expect(args).toEqual(expect.arrayContaining(['--sample', '/chatter']))
      return { stdout: sampled }
    })
    const out = await call('ros2_topic_sample', run, { topic: '/chatter' })
    expect(out.data).toMatchObject({ count: 1 })
    const samples = (out.data as { samples: Record<string, Record<string, unknown>> }).samples
    expect(samples['/chatter']).toMatchObject({ hz: 0.99, publishers: 1, types: ['std_msgs/msg/String'] })
  })

  it('passes several topics and a custom window through', async () => {
    const seen: string[][] = []
    const run = makeRun((_bin, args) => {
      seen.push(args)
      return { stdout: sampled }
    })
    await call('ros2_topic_sample', run, { topic: '/a,/b', windowS: 2 })
    expect(seen[0]).toEqual(expect.arrayContaining(['--sample', '/a,/b', '--sample-window', '2']))
  })
})

describe('ros2_install', () => {
  it('check reports installed when ros2 --version succeeds', async () => {
    const run = makeRun(() => ({ stdout: 'ros2 0.33.2\n' }))
    const out = await call('ros2_install', run, { action: 'check' })
    expect(out.data).toMatchObject({ installed: true })
  })

  it('check reports not installed when ros2 is missing', async () => {
    const run = makeRun(() => ({ ok: false, stdout: '', exitCode: 127 }))
    const out = await call('ros2_install', run, { action: 'check' })
    expect(out.data).toMatchObject({ installed: false })
  })

  it('start refuses when ROS2 is already installed (no re-install)', async () => {
    const run = makeRun(() => ({ stdout: 'ros2 0.33.2\n' }))
    const out = await call('ros2_install', run, { action: 'start' })
    expect(out.ok).toBe(true)
    expect(out.data).toMatchObject({ started: false, reason: 'already-installed' })
  })

  it('buildRos2InstallDownloadCommand shq()-quotes the installer (no shell injection)', () => {
    const bootDir = '/tmp/dsh-ros2'
    const boot = '/tmp/dsh-ros2/fishros-install'
    // A URL with shell metacharacters must be wrapped as a single shq() shell
    // word so it cannot break out of the fetch.
    const cmd = buildRos2InstallDownloadCommand('http://x/a;touch /tmp/dsh-ros2-pwned', bootDir, boot)
    expect(cmd).toContain(`-- 'http://x/a;touch /tmp/dsh-ros2-pwned'`)
    expect(cmd).not.toContain(`curl -fsSL http://x/a;touch`)
  })

  /**
   * `shq()` stops the SHELL from reinterpreting the installer, but the shell
   * strips the quotes before curl/wget/cp see the value — so a leading `-` was
   * still an OPTION. Verified against the real binaries:
   *
   *   $ wget -q -O /tmp/x "-wget-option-like-value"
   *   wget: --wait: Invalid time period 'get-option-like-value'     # parsed!
   *   $ wget -q -O /tmp/x -- "-wget-option-like-value"              # operand
   *
   * `--` terminates option parsing; no legitimate mirror URL or path starts
   * with `-`, so nothing legitimate is lost.
   */
  it('buildRos2InstallDownloadCommand terminates option parsing with --', () => {
    const bootDir = '/tmp/dsh-ros2'
    const boot = '/tmp/dsh-ros2/fishros-install'
    const cmd = buildRos2InstallDownloadCommand('--config=/tmp/evil', bootDir, boot)
    expect(cmd).toContain(`-o '${boot}' -- '--config=/tmp/evil'`)
    expect(cmd).toContain(`-O '${boot}' -- '--config=/tmp/evil'`)
    // the operand never sits directly after a flag an option would follow
    expect(cmd).not.toMatch(/-fsSL\s+'--config/)
    expect(cmd).not.toMatch(/-q\s+'--config/)

    // The local-copy branch gets the same treatment: `file://-rf` yields src `-rf`.
    expect(buildRos2InstallDownloadCommand('/tmp/install.sh', bootDir, boot))
      .toContain(`cp -- '/tmp/install.sh' '${boot}'`)
    expect(buildRos2InstallDownloadCommand('file://-rf', bootDir, boot)).toContain(`cp -- '-rf'`)
  })

  it('buildRos2InstallDownloadCommand creates the fetched script owner-only', () => {
    const bootDir = '/tmp/dsh-ros2'
    const boot = '/tmp/dsh-ros2/fishros-install'
    // The fetched script is EXECUTED as this user, so its mode is part of its
    // safety: a group-writable copy is a swap-the-script window between fetch
    // and run. `umask 077` covers what the chain creates, and the two chmods
    // pin paths that may already exist from an older, umask-derived run.
    for (const cmd of [
      buildRos2InstallDownloadCommand('https://example.com/install.sh', bootDir, boot),
      buildRos2InstallDownloadCommand('/tmp/install.sh', bootDir, boot),
      buildRos2InstallDownloadCommand('file:///tmp/install.sh', bootDir, boot),
    ]) {
      expect(cmd).toContain('umask 077')
      expect(cmd).toContain(`chmod 700 '${bootDir}'`)
      expect(cmd).toContain(`chmod 700 '${boot}'`)
      expect(cmd).not.toContain('chmod +x')
    }
  })
})

/**
 * The PTY session id becomes `$TMPDIR/dsh-ros2/pty/<sid>.{in,out,meta}`. Before
 * the round-13 fix it reached `os.path.join` unvalidated, so a `../..` chain —
 * or an absolute path, which `os.path.join` returns verbatim — escaped the
 * session directory: `send` appended to, `status` read, and `stop` TRUNCATED
 * any path ending in one of those three suffixes.
 *
 * Both layers are pinned: the Tool layer must refuse before it spawns the
 * helper, and the shipped helper must refuse at the filesystem call even when
 * invoked directly (it is the authoritative check — the Tool layer is not its
 * only possible caller).
 */
describe('ros2_install session-id path escape', () => {
  const UNSAFE_SIDS = ['../../etc/cron.d/x', '/tmp/absolute', 'a/b', 'a\\b', '..', '.hidden']
  const helperPath = fileURLToPath(new URL('../scripts/pty_session.py', import.meta.url))

  it('the Tool refuses an unsafe session id without ever spawning the helper', async () => {
    const tmp = mkdtempSync(path.join(tmpdir(), 'dsh-pty-tool-'))
    const savedTmpdir = process.env.TMPDIR
    process.env.TMPDIR = tmp
    try {
      for (const session of UNSAFE_SIDS) {
        const out = await call('ros2_install', makeRun(() => ({ stdout: 'ros2 0.33.2\n' })), {
          action: 'send', session, input: 'x',
        })
        expect(out.ok, session).toBe(false)
        expect(out.error?.code, session).toBe('INVALID_SESSION')
      }
      // Refused before the spawn, so the session directory was never created.
      expect(existsSync(path.join(tmp, 'dsh-ros2', 'pty'))).toBe(false)
    } finally {
      if (savedTmpdir === undefined) delete process.env.TMPDIR
      else process.env.TMPDIR = savedTmpdir
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  // No skipIf here on purpose: `send` only appends to the session's `.in` file
  // and never allocates a pty, so unlike the interactive `start` flow this runs
  // in every environment — the authoritative guard stays covered in CI too.
  it('the shipped helper fails closed, and a safe id still lands inside the session dir', () => {
    const tmp = mkdtempSync(path.join(tmpdir(), 'dsh-pty-helper-'))
    const victim = path.join(tmp, 'victim')
    mkdirSync(victim, { recursive: true })
    mkdirSync(path.join(tmp, 'dsh-ros2', 'pty'), { recursive: true })
    const env = { ...process.env, TMPDIR: tmp }

    const runsHelper = (sid: string): boolean => {
      try {
        execFileSync('python3', [helperPath, 'send', sid, '--', 'INJECTED'], { env, stdio: 'pipe', timeout: 10000 })
        return true
      } catch {
        return false
      }
    }

    try {
      for (const sid of ['../../victim/pwned', path.join(victim, 'abs'), '..', 'a/b']) {
        expect(runsHelper(sid), sid).toBe(false)
      }
      expect(readdirSync(victim)).toEqual([]) // nothing escaped, nothing truncated

      // Positive control: the generated id shape still works and stays inside DIR.
      expect(runsHelper('ros2install-1')).toBe(true)
      expect(readFileSync(path.join(tmp, 'dsh-ros2', 'pty', 'ros2install-1.in'), 'utf8')).toBe('INJECTED\n')
      expect(readdirSync(victim)).toEqual([])
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })
})

describe('PTY helper append semantics', () => {
  const helperPath = fileURLToPath(new URL('../scripts/pty_session.py', import.meta.url))

  // This host mounts devpts with `ptmxmode=000`, so `pty.openpty()` raises
  // "out of pty devices" and the whole interactive flow above is SKIPPED here —
  // CI is its only gate. That is exactly how an `O_TRUNC`-on-append regression
  // in `open_private()` reached a red CI run while the local suite stayed green:
  // truncating `.in` on every `send` destroys the installer's command channel,
  // because the daemon keeps its own read offset and input written after a
  // truncation can land behind that offset and never be read again.
  //
  // Pinning the file semantics directly means the defect is caught locally, on
  // a machine that cannot allocate a pty at all.
  it('appends without truncating (the CI-caught regression), and still 0600', () => {
    const tmp = mkdtempSync(path.join(tmpdir(), 'dsh-pty-append-'))
    const script = [
      'import importlib.util, os, sys',
      'spec = importlib.util.spec_from_file_location("pty_session", sys.argv[1])',
      'm = importlib.util.module_from_spec(spec)',
      'spec.loader.exec_module(m)',
      'p = os.path.join(sys.argv[2], "x.in")',
      'with m.open_private(p, "ab") as f:',
      '    f.write(b"first\\n")',
      'with m.open_private(p, "ab") as f:',
      '    f.write(b"second\\n")',
      'sys.stdout.write("A|" + open(p).read())',
      '# "w" must still truncate: the session files are rewritten on start/stop.',
      'with m.open_private(p, "w") as f:',
      '    f.write("replaced\\n")',
      'sys.stdout.write("W|" + open(p).read())',
      'sys.stdout.write("M|" + oct(os.stat(p).st_mode & 0o777))',
    ].join('\n')
    try {
      const out = execFileSync('python3', ['-c', script, helperPath, tmp], { encoding: 'utf8', timeout: 15000 })
      expect(out).toContain('A|first\nsecond\n')
      expect(out).toContain('W|replaced\n')
      expect(out).toContain('M|0o600')
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })
})
/**
 * The session files are the plugin's OWN IPC objects, not caller-supplied paths,
 * so their mode must not be whatever the ambient umask happens to be. `<sid>.in`
 * is the STDIN channel of the process being driven (the ros2 installer): a
 * group-writable `.in` lets anyone in the group type into that process, and a
 * group-readable `.out` hands them the installer's output. Round 13 hardened the
 * session id against ESCAPING this directory; this pins the other half — the
 * objects inside it are owner-only.
 *
 * No pty skip needed: `run_start` creates the directory and all three session
 * files *before* it ever calls `pty.openpty()`, so the modes are observable even
 * where pty allocation is unavailable — and on that path `main()` now creates
 * them too, before exiting 3.
 */
describe('PTY session objects are owner-only', () => {
  const helperPath = fileURLToPath(new URL('../scripts/pty_session.py', import.meta.url))

  it('creates the dir 0700 and .in/.out/.meta 0600 even under umask 000', async () => {
    const tmp = mkdtempSync(path.join(tmpdir(), 'dsh-pty-mode-'))
    const env = { ...process.env, TMPDIR: tmp, PTY_HELPER: helperPath }
    const mode = (p: string): string => (statSync(p).mode & 0o777).toString(8)
    try {
      // Worst case on purpose: under umask 000 the previous code produced
      // 0777 directories and 0666 session files.
      //
      // `start` now exits 3 (PTY_UNAVAILABLE) where no pty can be allocated, so
      // the exit code is deliberately NOT asserted: both outcomes are correct
      // here. What matters is that the session objects exist either way — on
      // success the daemon child creates them, on PTY_UNAVAILABLE the parent
      // does, before exiting.
      try {
        execFileSync('bash', ['-c', 'umask 000; exec python3 "$PTY_HELPER" start mode1 /bin/sleep 5'], {
          env, stdio: 'pipe', timeout: 15000,
        })
      } catch (e) {
        expect(String((e as { stderr?: Buffer }).stderr ?? '')).toContain('PTY_UNAVAILABLE')
      }
      const dir = path.join(tmp, 'dsh-ros2', 'pty')
      const inFile = path.join(dir, 'mode1.in')
      for (let i = 0; i < 50 && !existsSync(inFile); i++) {
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
      expect(existsSync(inFile)).toBe(true)
      expect(mode(path.join(tmp, 'dsh-ros2'))).toBe('700')
      expect(mode(dir)).toBe('700')
      for (const ext of ['in', 'out', 'meta']) {
        expect(mode(path.join(dir, `mode1.${ext}`)), ext).toBe('600')
      }

      // A file an older (umask-derived) run left loose must be tightened on the
      // next use — `open()` alone cannot do that, it only applies mode at
      // creation time.
      chmodSync(inFile, 0o666)
      execFileSync('python3', [helperPath, 'send', 'mode1', '--', 'x'], { env, stdio: 'pipe', timeout: 10000 })
      expect(mode(inFile)).toBe('600')
    } finally {
      try {
        execFileSync('python3', [helperPath, 'stop', 'mode1'], { env, stdio: 'pipe', timeout: 10000 })
      } catch {
        // nothing to stop — the assertion above already ran
      }
      rmSync(tmp, { recursive: true, force: true })
    }
  })
})

/**
 * A session that never started must not look alive.
 *
 * `start` used to daemonise *before* touching the pty, and the daemon's stdio is
 * /dev/null: on a host that cannot allocate one, `pty.openpty()` raised inside
 * that child, the traceback went nowhere, and the parent had already printed
 * `started session … (pid N)` and exited 0. `state=running` was written before
 * the allocation, so `status` then answered `STATE running` with no output —
 * forever — and the tool reported `started: true` on top of that.
 */
describe('PTY failure is reported, not disguised as a running session', () => {
  const helperPath = fileURLToPath(new URL('../scripts/pty_session.py', import.meta.url))

  it('exits 3 with PTY_UNAVAILABLE where no pty can be allocated, and status says failed', () => {
    // Only meaningful where allocation actually fails; on a host with ptys the
    // interactive flow below covers the other side of the same contract.
    if (ptyUsable) return
    const tmp = mkdtempSync(path.join(tmpdir(), 'dsh-pty-nopty-'))
    const dir = path.join(tmp, 'sessions')
    try {
      let status: number | undefined
      let stderr = ''
      try {
        execFileSync('python3', [helperPath, '--dir', dir, 'start', 'p1', 'bash', '/bin/true'], {
          stdio: 'pipe', timeout: 15000,
        })
      } catch (e) {
        status = (e as { status?: number }).status
        stderr = String((e as { stderr?: Buffer }).stderr ?? '')
      }
      expect(status, 'start must not exit 0 when no session could be started').toBe(3)
      expect(stderr).toContain('PTY_UNAVAILABLE')
      // The failure is recorded rather than left as `running`…
      expect(readFileSync(path.join(dir, 'p1.meta'), 'utf8')).toContain('state=failed')
      expect(readFileSync(path.join(dir, 'p1.out'), 'utf8')).toContain('PTY_UNAVAILABLE')
      // …and `status` surfaces it instead of reporting a phantom session.
      const out = execFileSync('python3', [helperPath, '--dir', dir, 'status', 'p1'], { encoding: 'utf8', timeout: 10000 })
      expect(out).toContain('STATE failed')
      expect(out).not.toContain('STATE running')
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  it('reports STATE unknown for a session that never existed', () => {
    const tmp = mkdtempSync(path.join(tmpdir(), 'dsh-pty-ghost-'))
    try {
      const out = execFileSync('python3', [helperPath, '--dir', tmp, 'status', 'ghost'], { encoding: 'utf8', timeout: 10000 })
      expect(out).toContain('STATE unknown')
      expect(out).not.toContain('STATE running')
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })
})

/**
 * Flags must precede the action.
 *
 * `rest` is `nargs=REMAINDER`, so every token after the session id is captured
 * verbatim and a flag written there is not a flag at all. The tool used to send
 * `start <sid> bash <installer> --dir <dir>`, which (a) delivered `--dir <dir>`
 * to the *installer script* — a downloaded, sudo-capable script — and (b)
 * silently ignored the requested directory, so the session files landed under
 * $TMPDIR instead. `status <sid> --all` silently never enabled `--all` either.
 */
describe('PTY helper flag contract', () => {
  const helperPath = fileURLToPath(new URL('../scripts/pty_session.py', import.meta.url))

  it('honours --dir placed before the action, and does not fall back to $TMPDIR', () => {
    const tmp = mkdtempSync(path.join(tmpdir(), 'dsh-pty-flagdir-'))
    const env = { ...process.env, TMPDIR: tmp }
    const requested = path.join(tmp, 'requested')
    try {
      try {
        execFileSync('python3', [helperPath, '--dir', requested, 'start', 'd1', 'bash', '/bin/true'], {
          env, stdio: 'pipe', timeout: 15000,
        })
      } catch {
        // PTY_UNAVAILABLE on this host — the parent still creates the objects.
      }
      expect(existsSync(path.join(requested, 'd1.meta'))).toBe(true)
      // The pre-fix invocation wrote them under $TMPDIR/dsh-ros2/pty instead.
      expect(existsSync(path.join(tmp, 'dsh-ros2', 'pty', 'd1.meta'))).toBe(false)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  it('rejects a flag written after the session id instead of ignoring it', () => {
    const tmp = mkdtempSync(path.join(tmpdir(), 'dsh-pty-flagtail-'))
    try {
      let status: number | undefined
      let stderr = ''
      try {
        execFileSync('python3', [helperPath, 'status', 's1', '--dir', tmp], { stdio: 'pipe', timeout: 10000 })
      } catch (e) {
        status = (e as { status?: number }).status
        stderr = String((e as { stderr?: Buffer }).stderr ?? '')
      }
      expect(status).toBe(2)
      expect(stderr).toContain('BEFORE the action')
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  it('never hands the helper its own flags as installer arguments', () => {
    // Stub pty allocation (this host may have none) so the REAL argument path
    // and the REAL run_start execute, and let the "installer" record its argv.
    const tmp = mkdtempSync(path.join(tmpdir(), 'dsh-pty-argv-'))
    const script = path.join(tmp, 'installer.sh')
    const seen = path.join(tmp, 'argv.txt')
    writeFileSync(script, `printf '%s\\n' "$@" > ${JSON.stringify(seen)}\necho ran\n`)
    try {
      const probe = [
        'import importlib.util, socket, sys, time',
        `spec = importlib.util.spec_from_file_location("pty_session", ${JSON.stringify(helperPath)})`,
        'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
        `m.DIR = ${JSON.stringify(tmp)}`,
        'm.pty_probe = lambda: None',
        'def fake_openpty():',
        '    a, b = socket.socketpair(); return a.fileno(), b.fileno()',
        'm.pty.openpty = fake_openpty',
        // Exactly what the Tool sends: flags BEFORE the action.
        `sys.argv = ["pty_session.py", "--dir", ${JSON.stringify(tmp)}, "start", "arg1", "bash", ${JSON.stringify(script)}]`,
        'm.main(); time.sleep(0.8)',
      ].join('\n')
      execFileSync('python3', ['-c', probe], { stdio: 'pipe', timeout: 15000 })
      const argv = existsSync(seen) ? readFileSync(seen, 'utf8').split('\n').filter(Boolean) : []
      expect(argv, 'the installer must receive no helper flag').toEqual([])
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })
})

describe('ros2_install interactive flow (mock installer, no network)', () => {
  /**
   * Poll `status` until the PTY output satisfies `done`, or the deadline passes.
   *
   * The installer runs inside a pty daemon, so its output arrives
   * asynchronously. Reading `status` once, straight after `start`/`send`, is a
   * race: it wins on a fast local machine and loses on a loaded CI runner.
   * Observed on `check (22)` of a docs-only PR —
   * `AssertionError: expected '' to contain '众多工具'` — with the very same job
   * passing on an immediate re-run and on every neighbouring PR.
   *
   * The `setTimeout(800)` / `setTimeout(2500)` this replaces were the same
   * hazard written as a guessed duration: they lower the odds without removing
   * the race, and they make the suite slower in the common case.
   */
  async function statusUntil(
    t: { execute: (args: Record<string, unknown>, exec: never) => Promise<unknown> },
    session: string,
    done: (d: { output: string; state: string }) => boolean,
    timeoutMs: number,
  ): Promise<{ output: string; state: string }> {
    const deadline = Date.now() + timeoutMs
    let last = { output: '', state: '' }
    for (;;) {
      const res = (await t.execute({ action: 'status', session }, execStub)) as ToolResult
      last = res.data as { output: string; state: string }
      if (done(last) || Date.now() > deadline) return last
      await new Promise((r) => setTimeout(r, 100))
    }
  }

  it.skipIf(!ptyUsable)('start -> send -> status -> stop drives the installer menus via PTY', async () => {
    const run = makeRun((bin, args) => {
      if (bin === 'bash') return { ok: true, stdout: '', exitCode: 0 } // no /opt/ros (fresh machine)
      return { ok: false, stdout: '', exitCode: 127 } // ros2 missing
    })
    const approval = async () => 'allowed-once'
    const toolsList = createRos2Tools({ run, approval })
    const t = toolsList.find((x) => x.name === 'ros2_install')
    if (!t) throw new Error('ros2_install not registered')

    const started = (await t.execute({ action: 'start', installer: new URL('./fixtures/mock_fishros.sh', import.meta.url).pathname }, execStub)) as ToolResult
    expect(started.ok).toBe(true)
    const session = (started.data as { session: string }).session
    expect(session.startsWith('ros2install-')).toBe(true)

    // menu appears
    const out1 = (await statusUntil(t, session, (d) => d.output.includes('众多工具'), 8000)).output
    expect(out1).toContain('众多工具')
    expect(out1).toContain('请输入数字')

    // choose "1" (install ROS) -> version menu
    await t.execute({ action: 'send', session, input: '1' }, execStub)
    const s2 = await statusUntil(t, session, (d) => d.output.includes('选择ROS版本'), 8000)
    expect(s2.output).toContain('选择ROS版本')

    // choose "2" (Jazzy) -> finish
    await t.execute({ action: 'send', session, input: '2' }, execStub)
    const d3 = await statusUntil(
      t, session,
      (d) => d.output.includes('安装完成') && d.state.includes('exited'),
      10000,
    )
    expect(d3.output).toContain('安装完成')
    expect(d3.state).toContain('exited')

    await t.execute({ action: 'stop', session }, execStub)
  }, 30000)

  // The mirror image of the test above, for hosts that mount devpts with
  // ptmxmode=000 (this maintenance host does). `start` used to answer
  // `started: true` here while the daemon died on `pty.openpty()` and its
  // traceback went to /dev/null — a no-op reported as a running installer.
  it.skipIf(ptyUsable)('reports PTY_UNAVAILABLE instead of a started session where no pty exists', async () => {
    const run = makeRun((bin) =>
      bin === 'bash' ? { ok: true, stdout: '', exitCode: 0 } : { ok: false, stdout: '', exitCode: 127 })
    const approval = async () => 'allowed-once'
    const t = createRos2Tools({ run, approval }).find((x) => x.name === 'ros2_install')
    if (!t) throw new Error('ros2_install not registered')

    const started = (await t.execute(
      { action: 'start', installer: new URL('./fixtures/mock_fishros.sh', import.meta.url).pathname },
      execStub,
    )) as ToolResult
    expect(started.ok).toBe(false)
    expect(started.error?.code).toBe('PTY_UNAVAILABLE')
  }, 20000)
})

describe('tool inventory', () => {
  it('exposes the core tool set (61)', async () => {
    const names = createRos2Tools({ run: makeRun(() => ({ stdout: '' })) }).map((t) => t.name)
    expect(names).toContain('ros2_pkg_list')
    expect(names).toContain('ros2_colcon_list')
    expect(names).toContain('ros2_rosdep_check')
    expect(names).toContain('ros2_node_list')
    expect(names).toContain('ros2_node_info')
    expect(names).toContain('ros2_topic_list')
    expect(names).toContain('ros2_topic_info')
    expect(names).toContain('ros2_topic_echo')
    expect(names).toContain('ros2_service_list')
    expect(names).toContain('ros2_action_list')
    expect(names).toContain('ros2_param_list')
    expect(names).toContain('ros2_interface_show')
    expect(names).toContain('ros2_tf_list')
    expect(names).toContain('ros2_tf_echo')
    expect(names).toContain('ros2_topology')
    expect(names).toContain('ros2_topic_sample')
    expect(names).toContain('ros2_doctor')
    expect(names).toContain('ros2_bag_info')
    expect(names).toContain('ros2_graph')
    expect(names).toContain('ros2_colcon_build')
    expect(names).toContain('ros2_rosdep_install')
    expect(names).toContain('ros2_interface_create')
    expect(names).toContain('ros2_param_set')
    expect(names).toContain('ros2_bag_record')
    expect(names).toContain('ros2_bag_play')
    expect(names).toContain('ros2_launch')
    expect(names).toContain('ros2_install')
    expect(names).toContain('ros2_jobs_list')
    expect(names).toContain('ros2_job_status')
    expect(names).toContain('ros2_gui_start')
    expect(names).toContain('ros2_gui_list')
    expect(names).toContain('ros2_gui_close')
    expect(names).toContain('ros2_screenshot')
    expect(names).toContain('ros2_gui_observe')
    expect(names).toContain('ros2_gui_interact')
    expect(names).toContain('ros2_topic_hz')
    expect(names).toContain('ros2_topic_pub')
    expect(names).toContain('ros2_run')
    expect(names).toContain('ros2_process_cleanup')
    expect(names).toContain('ros2_param_get')
    expect(names).toContain('ros2_interface_list')
    expect(names).toContain('ros2_interface_prototype')
    expect(names).toContain('ros2_interface_package')
    expect(names).toContain('ros2_pkg_prefix')
    expect(names).toContain('ros2_pkg_executables')
    expect(names).toContain('ros2_topic_bw')
    expect(names).toContain('ros2_topic_delay')
    expect(names).toContain('ros2_service_call')
    expect(names).toContain('ros2_action_send_goal')
    expect(names).toContain('ros2_daemon')
    expect(names).toContain('ros2_topic_find')
    expect(names).toContain('ros2_action_info')
    expect(names).toContain('ros2_param_dump')
    expect(names).toContain('ros2_param_delete')
    expect(names).toContain('ros2_lifecycle')
    expect(names).toContain('ros2_component')
    expect(names).toContain('ros2_service_type')
    expect(names).toContain('ros2_service_find')
    expect(names).toContain('ros2_action_type')
    expect(names).toContain('ros2_env_check')
    expect(names).toContain('ros2_workspace')
    expect(names).toHaveLength(61)
  })
})

// ── run/measure/publish/cleanup tools (the previously-missing gap) ──

describe('ros2_topic_hz', () => {
  it('measures frequency from the timeout-terminated output', async () => {
    const run = makeRun(() => ({ stdout: 'average rate: 30.0\n\tmin: 29.5 max: 30.5 std dev: 0.3 window: 300\nmessages: 900\n' }))
    const out = await call('ros2_topic_hz', run, { topic: '/chatter', timeoutMs: 3000 })
    expect(out.ok).toBe(true)
    expect(out.data).toMatchObject({ topic: '/chatter', rate: 30, min: 29.5, max: 30.5, stddev: 0.3, window: 300, messages: 900 })
  })

})

describe('ros2_topic_pub', () => {
  it('fails closed without approval', async () => {
    const run = makeRun(() => ({ stdout: '' }))
    const out = await call('ros2_topic_pub', run, { topic: '/chatter', type: 'std_msgs/msg/String', message: '{data: hello}' })
    expect(out.error?.code).toBe('APPROVAL_DENIED')
  })

  it('publishes with rate and QoS durability after approval', async () => {
    const captured: string[][] = []
    const run = makeRun((bin, args) => {
      captured.push(args)
      return { stdout: 'publishing #1: hello\npublishing #2: hello\n' }
    })
    const approval = async () => 'allowed-once'
    const t = tool2('ros2_topic_pub', run, approval)
    const out = (await t.execute({ topic: '/chatter', type: 'std_msgs/msg/String', message: '{data: hello}', rate: 2, qosDurability: 'transient_local' }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(out.data).toMatchObject({ published: 2, rate: 2, mode: 'duration' })
    const pubArgs = captured.find((a) => a[0] === 'topic' && a[1] === 'pub')
    expect(pubArgs).toBeDefined()
    expect(pubArgs).toContain('--qos-durability')
    expect(pubArgs).toContain('transient_local')
  })
})

describe('ros2_run', () => {
  it('fails closed without approval', async () => {
    const run = makeRun(() => ({ stdout: '' }))
    const out = await call('ros2_run', run, { package: 'demo_nodes_cpp', executable: 'talker' })
    expect(out.error?.code).toBe('APPROVAL_DENIED')
  })

  it('runs foreground and returns output', async () => {
    const run = makeRun(() => ({ stdout: '[INFO] talker started\n' }))
    const approval = async () => 'allowed-once'
    const t = tool2('ros2_run', run, approval)
    const out = (await t.execute({ package: 'demo_nodes_cpp', executable: 'talker' }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(out.data).toMatchObject({ ok: true, package: 'demo_nodes_cpp', executable: 'talker' })
    expect((out.data as { output: string }).output).toContain('talker started')
  })

  it('starts a background job with background=true', async () => {
    const started: string[] = []
    const jobs = { start(spec: { label: string }) { started.push(spec.label); return 'job-r1' }, list: () => [], get: () => undefined }
    const run = makeRun(() => ({ stdout: '' }))
    const approval = async () => 'allowed-once'
    const t = createRos2Tools({ run, approval, jobs }).find((x) => x.name === 'ros2_run')
    if (!t) throw new Error('ros2_run not registered')
    const out = (await t.execute({ package: 'demo_nodes_cpp', executable: 'talker', background: true }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(out.data).toMatchObject({ jobId: 'job-r1', status: 'started' })
    expect(started).toContain('demo_nodes_cpp/talker')
  })
})

describe('ros2_process_cleanup', () => {
  it('fails closed without approval', async () => {
    const run = makeRun(() => ({ stdout: '' }))
    const out = await call('ros2_process_cleanup', run, { pattern: 'ros2 topic pub' })
    expect(out.error?.code).toBe('APPROVAL_DENIED')
  })

  it('kills matching pids after approval (self-safe pattern)', async () => {
    let script = ''
    const run = makeRun((bin, args) => {
      if (bin === 'bash') script = args.join(' ')
      return { stdout: 'killed: 1234 5678' }
    })
    const approval = async () => 'allowed-once'
    const t = tool2('ros2_process_cleanup', run, approval)
    const out = (await t.execute({ pattern: 'ros2 topic pub' }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(out.data).toMatchObject({ result: 'killed: 1234 5678' })
    // self-safe: the pgrep pattern is bracketed ([r]os2...), so the tool's own
    // process command line never matches
    expect(script).toContain("[r]os2 topic pub'")
  })

  it('rejects a shell-metacharacter signal before approval or execution', async () => {
    const calls: string[][] = []
    let approvals = 0
    const run = makeRun((bin, args) => {
      calls.push([bin, ...args])
      return { stdout: 'killed: 1' }
    })
    const approval = async () => { approvals += 1; return 'allowed-once' }
    const t = tool2('ros2_process_cleanup', run, approval)
    for (const signal of ['TERM; echo pwned', 'TERM && id', '$(id)', '`id`', 'TE RM', '']) {
      const out = (await t.execute({ pattern: 'ros2 topic pub', signal }, execStub)) as ToolResult
      expect(out.ok, signal).toBe(false)
      expect(out.error?.code, signal).toBe('INVALID_PARAM')
    }
    expect(approvals).toBe(0)
    expect(calls).toHaveLength(0)
  })

  it('quotes the accepted signal into the script', async () => {
    let script = ''
    const run = makeRun((bin, args) => {
      if (bin === 'bash') script = args.join(' ')
      return { stdout: 'no match' }
    })
    const approval = async () => 'allowed-once'
    const t = tool2('ros2_process_cleanup', run, approval)
    const out = (await t.execute({ pattern: 'ros2 topic pub', signal: 'SIGKILL' }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(script).toContain("kill -s 'SIGKILL'")
  })
})

// ── everyday-debugging batch 2 (param_get / interface / pkg / bw / delay / service / action / daemon) ──

describe('ros2_param_get', () => {
  it('parses the parameter value', async () => {
    const run = makeRun(() => ({ stdout: 'Integer value is: 5\n' }))
    const out = await call('ros2_param_get', run, { node: '/cm', param: 'max_vel' })
    expect(out.ok).toBe(true)
    expect(out.data).toMatchObject({ value: '5' })
  })
})

describe('ros2_interface_*', () => {
  it('lists interfaces, shows prototypes and package members', async () => {
    const run = makeRun(() => ({ stdout: 'std_msgs/msg/String\nsensor_msgs/msg/Image\n' }))
    const list = await call('ros2_interface_list', run, {})
    expect((list.data as { count: number }).count).toBe(2)
    const proto = await call('ros2_interface_prototype', run, { type: 'std_msgs/msg/String' })
    expect((proto.data as { prototype: string }).prototype).toContain('std_msgs/msg/String')
    const pkg = await call('ros2_interface_package', run, { package: 'std_msgs' })
    expect((pkg.data as { count: number }).count).toBe(2)
  })
})

describe('ros2_pkg_prefix / executables', () => {
  it('returns prefix and structured executables', async () => {
    const run = makeRun(() => ({ stdout: '/opt/ros/jazzy\n' }))
    const prefix = await call('ros2_pkg_prefix', run, { package: 'std_msgs' })
    expect(prefix.data).toMatchObject({ prefix: '/opt/ros/jazzy' })
    const run2 = makeRun(() => ({ stdout: 'demo_nodes_cpp talker\ndemo_nodes_cpp listener\n' }))
    const exes = await call('ros2_pkg_executables', run2, {})
    expect((exes.data as { count: number }).count).toBe(2)
    expect((exes.data as { executables: Array<{ executable: string }> }).executables[0]).toMatchObject({ package: 'demo_nodes_cpp', executable: 'talker' })
  })
})

describe('ros2_topic_bw / delay', () => {
  it('parses bandwidth from timeout-terminated output', async () => {
    const run = makeRun(() => ({ stdout: 'average bandwidth: 12.5 KiB/s\n\tmean: 12.5 min: 10.0 max: 15.0 window: 100\n' }))
    const out = await call('ros2_topic_bw', run, { topic: '/camera' })
    expect(out.ok).toBe(true)
    expect(out.data).toMatchObject({ topic: '/camera', average: 12.5, min: 10, max: 15 })
  })
  it('parses delay from timeout-terminated output', async () => {
    const run = makeRun(() => ({ stdout: 'average delay: 0.042\n\tmean: 0.042 min: 0.01 max: 0.08\n' }))
    const out = await call('ros2_topic_delay', run, { topic: '/joint_states' })
    expect(out.ok).toBe(true)
    expect((out.data as { average: number }).average).toBe(0.042)
  })
})

describe('ros2_service_call', () => {
  it('fails closed without approval', async () => {
    const run = makeRun(() => ({ stdout: '' }))
    const out = await call('ros2_service_call', run, { service: '/clear', type: 'std_srvs/srv/Empty' })
    expect(out.error?.code).toBe('APPROVAL_DENIED')
  })
  it('parses the response repr after approval', async () => {
    const run = makeRun(() => ({ stdout: 'response:\ndsh_ros2_safety.srv.Unlock_Response(accepted=True, message=\'ok\')\n' }))
    const approval = async () => 'allowed-once'
    const t = tool2('ros2_service_call', run, approval)
    const out = (await t.execute({ service: '/safety/unlock', type: 'dsh_ros2_safety/srv/Unlock', request: '{request_id: x}' }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect((out.data as { response: Record<string, unknown> }).response).toMatchObject({ accepted: true, message: 'ok' })
  })
})

describe('ros2_action_send_goal', () => {
  it('fails closed without approval', async () => {
    const run = makeRun(() => ({ stdout: '' }))
    const out = await call('ros2_action_send_goal', run, { action: '/move', type: 'x/A', goal: '{}' })
    expect(out.error?.code).toBe('APPROVAL_DENIED')
  })
  it('parses goal id and status after approval', async () => {
    const run = makeRun(() => ({ stdout: 'Goal accepted with ID: abc123\nStatus: SUCCEEDED\n' }))
    const approval = async () => 'allowed-once'
    const t = tool2('ros2_action_send_goal', run, approval)
    const out = (await t.execute({ action: '/move', type: 'x/A', goal: '{}' }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(out.data).toMatchObject({ goalId: 'abc123', status: 'SUCCEEDED' })
  })
})

describe('ros2_daemon', () => {
  it('status is read-only without approval', async () => {
    const run = makeRun(() => ({ stdout: 'The daemon is running\n' }))
    const out = await call('ros2_daemon', run, {})
    expect(out.ok).toBe(true)
    expect((out.data as { output: string }).output).toContain('running')
  })
  it('stop requires approval', async () => {
    const run = makeRun(() => ({ stdout: '' }))
    const out = await call('ros2_daemon', run, { action: 'stop' })
    expect(out.error?.code).toBe('APPROVAL_DENIED')
  })
})

// ── everyday-debugging batch 3 (topic_find / action_info / param_dump / delete / lifecycle / component) ──

describe('ros2_topic_find', () => {
  it('finds topics by message type', async () => {
    const run = makeRun(() => ({ stdout: '/camera/left\n/camera/right\n' }))
    const out = await call('ros2_topic_find', run, { type: 'sensor_msgs/msg/Image' })
    expect(out.ok).toBe(true)
    expect((out.data as { count: number }).count).toBe(2)
  })
})

describe('ros2_action_info', () => {
  it('returns the raw info output', async () => {
    const run = makeRun(() => ({ stdout: 'Action clients: 1\nAction servers: 1\n' }))
    const out = await call('ros2_action_info', run, { action: '/move' })
    expect(out.ok).toBe(true)
    expect((out.data as { output: string }).output).toContain('Action servers')
  })
})

describe('ros2_param_dump', () => {
  it('dumps parameters raw', async () => {
    const run = makeRun(() => ({ stdout: 'max_vel:\n  type: integer\n  value: 5\n' }))
    const out = await call('ros2_param_dump', run, { node: '/cm' })
    expect(out.ok).toBe(true)
    expect((out.data as { parameters: string }).parameters).toContain('max_vel')
  })
})

describe('ros2_param_delete', () => {
  it('fails closed without approval', async () => {
    const run = makeRun(() => ({ stdout: '' }))
    const out = await call('ros2_param_delete', run, { node: '/cm', param: 'x' })
    expect(out.error?.code).toBe('APPROVAL_DENIED')
  })
  it('deletes after approval', async () => {
    const run = makeRun(() => ({ stdout: 'Parameter deleted\n' }))
    const approval = async () => 'allowed-once'
    const t = tool2('ros2_param_delete', run, approval)
    const out = (await t.execute({ node: '/cm', param: 'x' }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(out.data).toMatchObject({ node: '/cm', param: 'x' })
  })
})

describe('ros2_lifecycle', () => {
  it('get is read-only without approval', async () => {
    const run = makeRun(() => ({ stdout: 'state: inactive\n' }))
    const out = await call('ros2_lifecycle', run, { node: '/cm' })
    expect(out.ok).toBe(true)
  })
  it('set requires approval', async () => {
    const run = makeRun(() => ({ stdout: '' }))
    const out = await call('ros2_lifecycle', run, { node: '/cm', action: 'set', state: 'activate' })
    expect(out.error?.code).toBe('APPROVAL_DENIED')
  })
})

describe('ros2_component', () => {
  it('list is read-only without approval', async () => {
    const run = makeRun(() => ({ stdout: 'Container name: /container\n' }))
    const out = await call('ros2_component', run, {})
    expect(out.ok).toBe(true)
  })
  it('load requires approval', async () => {
    const run = makeRun(() => ({ stdout: '' }))
    const out = await call('ros2_component', run, { action: 'load', container: '/c', package: 'composition', componentType: 'composition::Talker' })
    expect(out.error?.code).toBe('APPROVAL_DENIED')
  })
})

// ── final ros2 subcommand coverage (service type/find, action type) ──

describe('ros2_service_type / find / action_type', () => {
  it('returns the service type', async () => {
    const run = makeRun(() => ({ stdout: 'std_srvs/srv/Empty\n' }))
    const out = await call('ros2_service_type', run, { service: '/clear' })
    expect(out.data).toMatchObject({ type: 'std_srvs/srv/Empty' })
  })
  it('finds services by type', async () => {
    const run = makeRun(() => ({ stdout: '/clear\n/reset\n' }))
    const out = await call('ros2_service_find', run, { type: 'std_srvs/srv/Empty' })
    expect((out.data as { count: number }).count).toBe(2)
  })
  it('returns the action type', async () => {
    const run = makeRun(() => ({ stdout: 'nav2_msgs/action/NavigateToPose\n' }))
    const out = await call('ros2_action_type', run, { action: '/navigate' })
    expect(out.data).toMatchObject({ type: 'nav2_msgs/action/NavigateToPose' })
  })
})

// ── environment self-healing (env_check / workspace switch) ──

describe('ros2_env_check', () => {
  it('reports the resolved setup and visible packages/nodes', async () => {
    const run = makeRun(() => ({ stdout: '__AMENT=/opt/ros/jazzy\n__COLCON=\n__PKGS=120\n__NODES=3\n' }))
    const out = await call('ros2_env_check', run, {})
    expect(out.ok).toBe(true)
    const data = out.data as { setup: Record<string, unknown>; amentPrefixPath: string; visiblePackages: number; visibleNodes: number }
    expect(data.amentPrefixPath).toBe('/opt/ros/jazzy')
    expect(data.visiblePackages).toBe(120)
    expect(data.visibleNodes).toBe(3)
    expect(data.setup).toHaveProperty('sourcePath')
  })
  it('warns when no packages are visible', async () => {
    const run = makeRun(() => ({ stdout: '__AMENT=\n__COLCON=\n__PKGS=0\n__NODES=0\n' }))
    const out = await call('ros2_env_check', run, {})
    expect(out.ok).toBe(true)
    expect(out.warnings?.[0]).toContain('未检测到可见 ROS2 包')
  })

  // A probe that never finished used to be indistinguishable from an unsourced
  // environment, so the tool blamed the environment for its own failure.
  it('blames the probe, not the environment, when the probe times out', async () => {
    const run = makeRun(() => ({ ok: false, stdout: '', stderr: 'killed', exitCode: 124, timedOut: true, durationMs: 20000 }))
    const out = await call('ros2_env_check', run, {})
    expect(out.ok).toBe(true)
    const data = out.data as { probe: { timedOut: boolean; durationMs: number; stdoutBytes: number; exitCode: number }; setup: Record<string, unknown> }
    expect(data.probe).toMatchObject({ timedOut: true, durationMs: 20000, stdoutBytes: 0, exitCode: 124 })
    expect(out.warnings?.some((w) => w.includes('超时') && w.includes('不代表环境未 source'))).toBe(true)
    expect(out.warnings?.some((w) => w.includes('未检测到可见 ROS2 包'))).toBe(false)
    expect(data.setup).toHaveProperty('sourcePath')
  })

  it('reports an empty or failing probe as unusable rather than as an unsourced environment', async () => {
    const run = makeRun(() => ({ ok: false, stdout: '', stderr: 'bash: ros2: command not found', exitCode: 127 }))
    const out = await call('ros2_env_check', run, {})
    const data = out.data as { probe: { exitCode: number; stderrTail: string } }
    expect(data.probe.exitCode).toBe(127)
    expect(data.probe.stderrTail).toContain('command not found')
    expect(out.warnings?.some((w) => w.includes('未返回可解析的结果') && w.includes('127'))).toBe(true)
    expect(out.warnings?.some((w) => w.includes('未检测到可见 ROS2 包'))).toBe(false)
  })

  // The live shape: the probe exits 0 and prints something, but the marker the
  // tool parses never arrives — previously reported as "环境未 source", which
  // is a conclusion the evidence does not support.
  it('does not diagnose sourcing when the probe output carries no package marker', async () => {
    const run = makeRun(() => ({ stdout: 'something else entirely\n' }))
    const out = await call('ros2_env_check', run, {})
    const data = out.data as { probe: { stdoutBytes: number }; amentPrefixPath?: string }
    expect(data.probe.stdoutBytes).toBeGreaterThan(0)
    expect(data.amentPrefixPath).toBeUndefined()
    expect(out.warnings?.some((w) => w.includes('缺少可解析的包计数标记'))).toBe(true)
    expect(out.warnings?.some((w) => w.includes('未检测到可见 ROS2 包'))).toBe(false)
  })

  // The live deployment shape (2026-09-21): `source <delivery ws> && source
  // /tmp/vlm_ws/…` where /tmp/vlm_ws had been deleted. Every ros2 call failed
  // on the tail while the head existed, so the old first-segment-only check
  // called the configuration healthy — and the warning then told the reader the
  // rosSetup path was NOT the problem, contradicting the stderr on the same line.
  it('heals a chain with a missing tail segment and reports it as configuration data', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'dsh-setup-chain-'))
    const head = path.join(dir, 'setup.bash')
    writeFileSync(head, 'true\n')
    try {
      const run = makeRun(() => ({ stdout: '__AMENT=/opt/ros/jazzy\n__PKGS=120\n__NODES=3\n' }))
      const found = createRos2Tools({
        run,
        rosSetup: `source ${head} && source /nonexistent/dsh-chain/setup.bash && `,
      }).find((t) => t.name === 'ros2_env_check')
      expect(found).toBeDefined()
      const out = (await found!.execute({}, execStub)) as ToolResult
      expect(out.ok).toBe(true)
      const data = out.data as { setup: { prefix: string; missingSources?: string[] }; note?: string }
      // the head the config was written to source is kept; the dead tail is gone
      expect(data.setup.prefix).toBe(`source ${head} && `)
      expect(data.setup.missingSources).toEqual(['/nonexistent/dsh-chain/setup.bash'])
      expect(data.note).toContain('/nonexistent/dsh-chain/setup.bash')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('blames the missing configured segment when the probe fails, not "the path is fine"', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'dsh-setup-chain-fail-'))
    const head = path.join(dir, 'setup.bash')
    writeFileSync(head, 'true\n')
    try {
      const run = makeRun(() => ({
        ok: false,
        stdout: '',
        stderr: 'bash: line 1: /nonexistent/dsh-chain/setup.bash: No such file or directory',
        exitCode: 1,
      }))
      const found = createRos2Tools({
        run,
        rosSetup: `source ${head} && source /nonexistent/dsh-chain/setup.bash && `,
      }).find((t) => t.name === 'ros2_env_check')
      const out = (await found!.execute({}, execStub)) as ToolResult
      expect(out.warnings?.some((w) => w.includes('未返回可解析的结果') && w.includes('/nonexistent/dsh-chain/setup.bash'))).toBe(true)
      // the old flat assertion is exactly what a broken chain contradicts
      expect(out.warnings?.some((w) => w.includes('而非 rosSetup 路径无效'))).toBe(false)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  // issue #22: a bundle updated on disk while the process keeps the old code
  // used to be invisible until something failed with "unknown tool".
  it('reports a stale process by comparing loaded and on-disk bundle versions', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'dsh-bundle-drift-'))
    const pkgPath = path.join(dir, 'package.json')
    writeFileSync(pkgPath, JSON.stringify({ name: 'dsh-ros2-core', version: '0.1.6' }))
    const dispose = registerLoadedBundle({
      name: 'dsh-ros2-core', version: '0.1.5', packageJsonPath: pkgPath,
      surface: () => ({ tools: ['ros2_env_check'], skills: ['ros2-diagnostics'] }),
    })
    try {
      const run = makeRun(() => ({ stdout: '__AMENT=/opt/ros/jazzy\n__COLCON=\n__PKGS=120\n__NODES=3\n' }))
      const out = await call('ros2_env_check', run, {})
      expect(out.ok).toBe(true)
      const data = out.data as { bundles: { stale: boolean; loaded: { name: string; version: string }[]; drift: unknown[] } }
      expect(data.bundles.stale).toBe(true)
      expect(data.bundles.loaded).toEqual([{ name: 'dsh-ros2-core', version: '0.1.5' }])
      expect(data.bundles.drift).toEqual([
        { name: 'dsh-ros2-core', loaded: '0.1.5', installed: '0.1.6', drifted: true },
      ])
      expect(out.warnings?.some((w) => w.includes('dsh-ros2-core 0.1.5 → 0.1.6'))).toBe(true)
      expect(out.warnings?.some((w) => w.includes('重启 harness'))).toBe(true)
      // the ROS2 package hint must still be the first warning
      expect(out.warnings?.some((w) => w.includes('未检测到可见 ROS2 包'))).toBe(false)
    } finally {
      dispose()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('reports no drift when the loaded bundle still matches disk', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'dsh-bundle-ok-'))
    const pkgPath = path.join(dir, 'package.json')
    writeFileSync(pkgPath, JSON.stringify({ name: 'dsh-ros2-profile', version: '0.1.0' }))
    const dispose = registerLoadedBundle({
      name: 'dsh-ros2-profile', version: '0.1.0', packageJsonPath: pkgPath,
      surface: () => ({ tools: ['robot_load', 'robot_topology'], skills: ['robot-retrieval'] }),
    })
    try {
      const run = makeRun(() => ({ stdout: '__AMENT=/opt/ros/jazzy\n__PKGS=120\n__NODES=3\n' }))
      const out = await call('ros2_env_check', run, {})
      const data = out.data as {
        bundles: {
          stale: boolean
          unresolved: string[]
          unreported: string[]
          totalTools: number
          totalSkills: number
          surface: { name: string; tools: number; skills: string[] }[]
        }
      }
      expect(data.bundles.stale).toBe(false)
      expect(data.bundles.unresolved).toEqual([])
      // issue #22: what the process actually registered, so a session catalogue
      // that disagrees is comparable rather than inferred.
      expect(data.bundles.unreported).toEqual([])
      expect(data.bundles.surface).toEqual([
        { name: 'dsh-ros2-profile', tools: 2, skills: ['robot-retrieval'] },
      ])
      expect(data.bundles.totalTools).toBe(2)
      expect(data.bundles.totalSkills).toBe(1)
      expect(out.warnings ?? []).toEqual([])
    } finally {
      dispose()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('names a bundle that cannot report its surface (stale build) in a warning', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'dsh-bundle-nosurface-'))
    const pkgPath = path.join(dir, 'package.json')
    writeFileSync(pkgPath, JSON.stringify({ name: 'dsh-ros2-old', version: '0.1.0' }))
    // A bundle built before the surface feature registered no thunk at all.
    const dispose = registerLoadedBundle({ name: 'dsh-ros2-old', version: '0.1.0', packageJsonPath: pkgPath })
    try {
      const run = makeRun(() => ({ stdout: '__AMENT=/opt/ros/jazzy\n__PKGS=120\n__NODES=3\n' }))
      const out = await call('ros2_env_check', run, {})
      expect(out.ok).toBe(true)
      const data = out.data as { bundles: { unreported: string[]; surface: unknown[] } }
      expect(data.bundles.unreported).toEqual(['dsh-ros2-old'])
      expect(data.bundles.surface).toEqual([])
      expect(out.warnings?.some((w) => w.includes('未报告自身工具/技能') && w.includes('dsh-ros2-old'))).toBe(true)
    } finally {
      dispose()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('reconciles the declared bundle set against what actually mounted', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'dsh-bundle-declared-'))
    const pkgPath = path.join(dir, 'package.json')
    writeFileSync(pkgPath, JSON.stringify({ name: 'dsh-ros2', version: '0.1.0' }))
    const disposeBundle = registerLoadedBundle({
      name: 'dsh-ros2', version: '0.1.0', packageJsonPath: pkgPath,
      surface: () => ({ tools: [], skills: [] }),
    })
    // The manifest declares core + profile; only the aggregate mounted.
    const disposeDeclaration = declareExpectedBundles({
      by: 'dsh-ros2', names: ['dsh-ros2', 'dsh-ros2-core', 'dsh-ros2-profile'],
    })
    try {
      const run = makeRun(() => ({ stdout: '__AMENT=/opt/ros/jazzy\n__PKGS=120\n__NODES=3\n' }))
      const out = await call('ros2_env_check', run, {})
      const data = out.data as { bundles: { expected: string[]; declaredBy: string; missing: string[]; undeclared: string[] } }
      expect(data.bundles.declaredBy).toBe('dsh-ros2')
      expect(data.bundles.expected).toEqual(['dsh-ros2', 'dsh-ros2-core', 'dsh-ros2-profile'])
      expect(data.bundles.missing).toEqual(['dsh-ros2-core', 'dsh-ros2-profile'])
      expect(data.bundles.undeclared).toEqual([])
      expect(out.warnings?.some((w) => w.includes('声明但未挂载') && w.includes('dsh-ros2-core'))).toBe(true)
    } finally {
      disposeDeclaration()
      disposeBundle()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('flags a loaded bundle whose package.json is gone as unresolved', async () => {
    const dispose = registerLoadedBundle({
      name: 'dsh-ros2-gone', version: '9.9.9', packageJsonPath: '/nonexistent/dsh-ros2-gone/package.json',
      surface: () => ({ tools: ['state_get'], skills: [] }),
    })
    try {
      const run = makeRun(() => ({ stdout: '__AMENT=/opt/ros/jazzy\n__PKGS=120\n__NODES=3\n' }))
      const out = await call('ros2_env_check', run, {})
      const data = out.data as { bundles: { stale: boolean; unresolved: string[] } }
      expect(data.bundles.stale).toBe(false)
      expect(data.bundles.unresolved).toEqual(['dsh-ros2-gone'])
      expect(out.warnings?.some((w) => w.includes('package.json 已不可读'))).toBe(true)
    } finally {
      dispose()
    }
  })

  // issue #22, item 2: the bundle surface says what this process registered; only
  // the catalogue says what a session can actually invoke. Reconciling the two is
  // what turns "9 registered but 6 listed" from a user report into a diagnosis.
  it('reconciles registered skills against the catalogue the session sees', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'dsh-skill-catalogue-'))
    const pkgPath = path.join(dir, 'package.json')
    writeFileSync(pkgPath, JSON.stringify({ name: 'dsh-ros2-core', version: '0.1.5' }))
    const dispose = registerLoadedBundle({
      name: 'dsh-ros2-core', version: '0.1.5', packageJsonPath: pkgPath,
      surface: () => ({ tools: ['ros2_env_check'], skills: ['ros2-diagnostics', 'ros2-tf-integrity'] }),
    })
    let scopeSeen: unknown
    try {
      const out = await callWith('ros2_env_check', {
        skillCatalogue: async (options) => {
          scopeSeen = options.scope
          return {
            // A real catalogue holds more than the bundles register.
            skills: [{ name: 'ros2-diagnostics' }, { name: 'ros2-tf-integrity' }, { name: 'project-skill' }],
            complete: true,
          }
        },
      })
      const data = out.data as { skillCatalogue: Record<string, unknown> }
      expect(data.skillCatalogue).toEqual({
        available: true,
        complete: true,
        registered: ['ros2-diagnostics', 'ros2-tf-integrity'],
        visibleCount: 3,
        missing: [],
      })
      // The catalogue is read in the calling agent's scope — that is the set the
      // agent can invoke, and the only one worth comparing against.
      expect(scopeSeen).toBe((execStub as { agent: unknown }).agent)
      expect(out.warnings ?? []).toEqual([])
    } finally {
      dispose()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('names a registered skill that the session catalogue cannot see', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'dsh-skill-missing-'))
    const pkgPath = path.join(dir, 'package.json')
    writeFileSync(pkgPath, JSON.stringify({ name: 'dsh-ros2-core', version: '0.1.5' }))
    const dispose = registerLoadedBundle({
      name: 'dsh-ros2-core', version: '0.1.5', packageJsonPath: pkgPath,
      surface: () => ({ tools: ['ros2_env_check'], skills: ['ros2-diagnostics', 'ros2-tf-integrity'] }),
    })
    try {
      const out = await callWith('ros2_env_check', {
        skillCatalogue: async () => ({ skills: [{ name: 'ros2-diagnostics' }], complete: true }),
      })
      const data = out.data as { skillCatalogue: { missing: string[]; available: boolean } }
      expect(data.skillCatalogue.available).toBe(true)
      expect(data.skillCatalogue.missing).toEqual(['ros2-tf-integrity'])
      expect(out.warnings?.some((w) => w.includes('技能目录看不到') && w.includes('ros2-tf-integrity'))).toBe(true)
    } finally {
      dispose()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  // Discovery that has not finished is not evidence of absence: report it in the
  // data, never as "these skills are missing".
  it('does not turn an incomplete catalogue into a missing-skill warning', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'dsh-skill-incomplete-'))
    const pkgPath = path.join(dir, 'package.json')
    writeFileSync(pkgPath, JSON.stringify({ name: 'dsh-ros2-core', version: '0.1.5' }))
    const dispose = registerLoadedBundle({
      name: 'dsh-ros2-core', version: '0.1.5', packageJsonPath: pkgPath,
      surface: () => ({ tools: ['ros2_env_check'], skills: ['ros2-diagnostics'] }),
    })
    try {
      const out = await callWith('ros2_env_check', {
        skillCatalogue: async () => ({ skills: [], complete: false }),
      })
      const data = out.data as { skillCatalogue: { complete: boolean; missing: string[] } }
      expect(data.skillCatalogue).toMatchObject({ available: true, complete: false, missing: ['ros2-diagnostics'] })
      expect((out.warnings ?? []).some((w) => w.includes('技能目录看不到'))).toBe(false)
    } finally {
      dispose()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('reports the reconciliation as unavailable when the harness has no catalogue read', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'dsh-skill-noprobe-'))
    const pkgPath = path.join(dir, 'package.json')
    writeFileSync(pkgPath, JSON.stringify({ name: 'dsh-ros2-core', version: '0.1.5' }))
    const dispose = registerLoadedBundle({
      name: 'dsh-ros2-core', version: '0.1.5', packageJsonPath: pkgPath,
      surface: () => ({ tools: ['ros2_env_check'], skills: ['ros2-diagnostics'] }),
    })
    try {
      const out = await callWith('ros2_env_check', {})
      const data = out.data as { skillCatalogue: { available: boolean; reason: string } }
      expect(data.skillCatalogue.available).toBe(false)
      expect(data.skillCatalogue.reason).toContain('snapshot()')
      expect((out.warnings ?? []).some((w) => w.includes('技能目录看不到'))).toBe(false)
    } finally {
      dispose()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('reports a failing catalogue read as unavailable, not as a missing skill', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'dsh-skill-fail-'))
    const pkgPath = path.join(dir, 'package.json')
    writeFileSync(pkgPath, JSON.stringify({ name: 'dsh-ros2-core', version: '0.1.5' }))
    const dispose = registerLoadedBundle({
      name: 'dsh-ros2-core', version: '0.1.5', packageJsonPath: pkgPath,
      surface: () => ({ tools: ['ros2_env_check'], skills: ['ros2-diagnostics'] }),
    })
    try {
      const out = await callWith('ros2_env_check', {
        skillCatalogue: async () => { throw new Error('registry offline') },
      })
      const data = out.data as { skillCatalogue: { available: boolean; reason: string } }
      expect(data.skillCatalogue.available).toBe(false)
      expect(data.skillCatalogue.reason).toContain('registry offline')
      expect((out.warnings ?? []).some((w) => w.includes('技能目录看不到'))).toBe(false)
    } finally {
      dispose()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  // The probe both REPORTS a setup resolution and RUNS under one; those must be
  // the same, and the prefix must be applied exactly once. The tool used to
  // resolve with bare options (→ auto-detect, `explicit: false`) while the run
  // seam prepended the configured rosSetup around the probe, so a config that
  // fails outright was reported as a healthy auto-detected environment.
  it('reports the setup it actually probes under, with the prefix applied once', async () => {
    const { mkdirSync } = await import('node:fs')
    const dir = mkdtempSync(path.join(tmpdir(), 'dsh-setup-report-'))
    mkdirSync(path.join(dir, 'install'), { recursive: true })
    const configured = path.join(dir, 'install', 'setup.bash')
    writeFileSync(configured, 'true\n')
    const commands: string[] = []
    const run = makeRun((bin, args) => {
      commands.push(`${bin} ${args.join(' ')}`)
      return { stdout: '__AMENT=/opt/ros/jazzy\n__PKGS=120\n__NODES=3\n' }
    })
    const previous = getSessionRosSetup()
    setSessionRosSetup(null)
    try {
      const found = createRos2Tools({ run, rosSetup: `source ${configured} && ` }).find((t) => t.name === 'ros2_env_check')
      if (!found) throw new Error('ros2_env_check not found')
      const out = (await found.execute({}, execStub)) as ToolResult
      const data = out.data as { setup: { prefix: string; sourcePath: string; explicit: boolean } }
      // …the report names the configured setup, not an auto-detected one…
      expect(data.setup.explicit).toBe(true)
      expect(data.setup.sourcePath).toBe(configured)
      expect(data.setup.prefix).toBe(`source ${configured} && `)
      // …and the probe string does not re-embed it: exactly one source chain,
      // owned by the run seam.
      expect(commands).toHaveLength(1)
      expect(commands[0]).not.toContain('source ')
    } finally {
      setSessionRosSetup(previous)
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('ros2_workspace', () => {
  // mkdtemp, not a predictable `/tmp/<fixed-name>`: a fixed path is guessable
  // and collides between concurrent runs, which is exactly what CodeQL's
  // js/insecure-temporary-file flags. The `install/setup.bash` is created
  // inside the fresh directory so the tool's existence check sees a real
  // workspace. `prefix` is passed through, so a caller can keep a space in the
  // name for the quoting test.
  const makeWorkspaceFixture = (prefix: string): string => {
    const dir = mkdtempSync(path.join(tmpdir(), prefix))
    mkdirSync(`${dir}/install`, { recursive: true })
    writeFileSync(`${dir}/install/setup.bash`, 'true\n')
    return dir
  }

  it('show is read-only without approval', async () => {
    const run = makeRun(() => ({ stdout: '' }))
    const out = await call('ros2_workspace', run, {})
    expect(out.ok).toBe(true)
    expect((out.data as { action: string }).action).toBe('show')
  })
  it('use validates the setup path and errors when missing (without escalating to a human)', async () => {
    const run = makeRun(() => ({ stdout: '' }))
    let asked = false
    const t = tool2('ros2_workspace', run, async () => { asked = true; return 'allowed-once' })
    const out = (await t.execute({ action: 'use', path: '/definitely/not/a/workspace' }, execStub)) as ToolResult
    expect(out.ok).toBe(false)
    expect(out.error?.code).toBe('SETUP_NOT_FOUND')
    // A path that cannot work is not a question worth asking.
    expect(asked).toBe(false)
  })
  // `use` makes bash execute an agent-chosen file for every later tool call,
  // so it is a WRITE, not an L1 read. The next two tests are the gate's teeth:
  // delete the `requestApproval` call in makeWorkspaceTool and both go red.
  it('use FAILS CLOSED without an approval service and sets no override', async () => {
    const dir = makeWorkspaceFixture('dsh-ws-nogate-')
    setSessionRosSetup(null)
    try {
      const run = makeRun(() => ({ stdout: '' }))
      const out = await call('ros2_workspace', run, { action: 'use', path: dir })
      expect(out.ok).toBe(false)
      expect(out.error?.code).toBe('APPROVAL_DENIED')
      // Nothing may be sourced before a human said yes.
      expect(getSessionRosSetup()).toBeNull()
    } finally {
      setSessionRosSetup(null)
      rmSync(dir, { recursive: true, force: true })
    }
  })
  it('use sets no override when approval is denied', async () => {
    const dir = makeWorkspaceFixture('dsh-ws-denied-')
    setSessionRosSetup(null)
    try {
      const run = makeRun(() => ({ stdout: '' }))
      const t = tool2('ros2_workspace', run, async () => 'denied')
      const out = (await t.execute({ action: 'use', path: dir }, execStub)) as ToolResult
      expect(out.ok).toBe(false)
      expect(out.error?.code).toBe('APPROVAL_DENIED')
      expect(getSessionRosSetup()).toBeNull()
    } finally {
      setSessionRosSetup(null)
      rmSync(dir, { recursive: true, force: true })
    }
  })
  it('use sets the override when the setup exists and approval is granted', async () => {
    const dir = makeWorkspaceFixture('dsh-ws-tool-test-')
    try {
      const run = makeRun(() => ({ stdout: '' }))
      const t = tool2('ros2_workspace', run, async () => 'allowed-once')
      const out = (await t.execute({ action: 'use', path: dir }, execStub)) as ToolResult
      expect(out.ok).toBe(true)
      expect((out.data as { sessionRosSetup: string }).sessionRosSetup).toContain(`${dir}/install/setup.bash`)
    } finally {
      // The override is module-global state shared with every later test.
      setSessionRosSetup(null)
      rmSync(dir, { recursive: true, force: true })
    }
  })
  it('use stores the source path as a single-quoted shell word (injection/path-with-space hardening)', async () => {
    // The space is the point: the prefix must still be ONE shell word.
    const dir = makeWorkspaceFixture('dsh ws tool test ')
    try {
      const run = makeRun(() => ({ stdout: '' }))
      const t = tool2('ros2_workspace', run, async () => 'allowed-once')
      const out = (await t.execute({ action: 'use', path: dir }, execStub)) as ToolResult
      expect(out.ok).toBe(true)
      // The prefix must be a quoted path (`source '<path>' && `), never a raw
      // interpolation of the user path into a `bash -lc` string.
      const prefix = (out.data as { sessionRosSetup: string }).sessionRosSetup
      expect(prefix).toBe(`source '${dir}/install/setup.bash' && `)
    } finally {
      // Leave no session override behind for later tests in this process.
      setSessionRosSetup(null)
      rmSync(dir, { recursive: true, force: true })
    }
  })
  it('use resolves a relative workspace path once, so the stored prefix cannot depend on a later cwd', async () => {
    // Round 39: the prefix `source <path> && ` is re-executed inside every
    // later `bash -lc`, each in its own cwd. A relative workspace path used to
    // be stored verbatim, so it named a different file (or none) depending on
    // which tool ran next.
    const dir = makeWorkspaceFixture('dsh-ws-relative-')
    const reasons: string[] = []
    try {
      const relative = path.relative(process.cwd(), dir)
      const run = makeRun(() => ({ stdout: '' }))
      const approval = async (req: unknown): Promise<string> => {
        reasons.push(String((req as { reason?: string }).reason ?? ''))
        return 'allowed-once'
      }
      const t = createRos2Tools({ run, approval }).find((x) => x.name === 'ros2_workspace')
      if (!t) throw new Error('ros2_workspace not registered')
      const out = (await t.execute({ action: 'use', path: relative }, execStub)) as ToolResult
      expect(out.ok).toBe(true)
      expect((out.data as { sessionRosSetup: string }).sessionRosSetup).toBe(`source '${dir}/install/setup.bash' && `)
      // …and the prompt named that resolved file, not the relative string.
      expect(reasons[0]).toContain(`${dir}/install/setup.bash`)
      expect(reasons[0]).not.toContain(`source ${relative}`)
    } finally {
      setSessionRosSetup(null)
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('ros2_interface_create — atomic create', () => {
  const approval = async () => 'allowed-once'

  function interfaceTool() {
    const found = createRos2Tools({ run: makeRun(() => ({ stdout: '' })), approval })
      .find((t) => t.name === 'ros2_interface_create')
    if (!found) throw new Error('ros2_interface_create not found')
    return found
  }

  it('refuses to overwrite an existing file and leaves its bytes untouched', async () => {
    const root = mkdtempSync(path.join(tmpdir(), 'dsh-iface-'))
    try {
      const target = path.join(root, 'demo_pkg', 'msg', 'JointCmd.msg')
      mkdirSync(path.dirname(target), { recursive: true })
      writeFileSync(target, 'float64 original\n')
      const out = (await interfaceTool().execute(
        { package: 'demo_pkg', kind: 'msg', name: 'JointCmd', fields: 'float64 replacement', outputRoot: root },
        execStub,
      )) as ToolResult
      expect(out.error?.code).toBe('FILE_EXISTS')
      // "never overwrite" has to mean the old bytes survive, not just that the
      // call reported failure.
      expect(readFileSync(target, 'utf8')).toBe('float64 original\n')
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('does not follow a symlink planted at the target path', async () => {
    // This is the TOCTOU the O_EXCL flag closes: an `access()` check sees a free
    // path, the link appears before the write, and a plain `writeFile` follows
    // it out of the output root. With `flag: 'wx'` the create fails instead.
    const root = mkdtempSync(path.join(tmpdir(), 'dsh-iface-link-'))
    try {
      const outside = path.join(root, 'outside.txt')
      const target = path.join(root, 'demo_pkg', 'msg', 'Escape.msg')
      mkdirSync(path.dirname(target), { recursive: true })
      symlinkSync(outside, target)
      const out = (await interfaceTool().execute(
        { package: 'demo_pkg', kind: 'msg', name: 'Escape', fields: 'float64 x', outputRoot: root },
        execStub,
      )) as ToolResult
      expect(out.ok).toBe(false)
      expect(existsSync(outside)).toBe(false)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})

/**
 * The approval prompt is the ONLY thing the operator sees before a write, an
 * execution, or a host-level install runs. A prompt that names a fixed default
 * while a parameter redirects the action asks for consent to something else —
 * so the sentence must be derived from the values the code actually uses.
 *
 * These tests pin the *reported* target to the *executed* target. Each one is
 * falsifiable: restore the old constant sentence and the assertion fails.
 */
describe('approval prompts name the target that will actually be executed', () => {
  /** Capture the prompt text and refuse, so nothing runs. */
  function denyReason(): { reasons: string[]; approval: (req: unknown) => Promise<string> } {
    const reasons: string[] = []
    return {
      reasons,
      approval: async (req: unknown) => {
        reasons.push(String((req as { reason?: string }).reason ?? ''))
        return 'denied'
      },
    }
  }

  it('ros2_install names the caller-supplied installer, not the FishROS default', async () => {
    const { reasons, approval } = denyReason()
    // No ROS2 on the host, so `start` reaches the approval gate.
    const run = makeRun((bin) => (bin === 'bash' ? { ok: true, stdout: '' } : { ok: false, stdout: '', exitCode: 127 }))
    const t = createRos2Tools({ run, approval }).find((x) => x.name === 'ros2_install')
    if (!t) throw new Error('ros2_install not registered')

    const custom = 'http://mirror.invalid/other-installer.sh'
    const out = (await t.execute({ action: 'start', installer: custom }, execStub)) as ToolResult
    expect(out.ok).toBe(false)
    expect(out.error?.code).toBe('APPROVAL_DENIED')

    expect(reasons).toHaveLength(1)
    // The source that will be fetched must appear…
    expect(reasons[0]).toContain(custom)
    // …and the sentence must not claim the FishROS default is what runs.
    expect(reasons[0]).toContain('不是鱼香ROS默认地址')
    expect(reasons[0]).not.toContain('将下载并运行鱼香ROS一键安装脚本')
    // The landing path is named too: it is where the executed bytes come from.
    expect(reasons[0]).toContain('fishros-install')
  })

  it('ros2_install names the FishROS default when no override is given', async () => {
    const { reasons, approval } = denyReason()
    const run = makeRun((bin) => (bin === 'bash' ? { ok: true, stdout: '' } : { ok: false, stdout: '', exitCode: 127 }))
    const t = createRos2Tools({ run, approval }).find((x) => x.name === 'ros2_install')
    if (!t) throw new Error('ros2_install not registered')

    await t.execute({ action: 'start' }, execStub)
    expect(reasons[0]).toContain('http://fishros.com/install')
    expect(reasons[0]).not.toContain('自定义安装脚本')
  })

  it('ros2_install strips direction characters out of the installer it echoes', async () => {
    const { reasons, approval } = denyReason()
    const run = makeRun((bin) => (bin === 'bash' ? { ok: true, stdout: '' } : { ok: false, stdout: '', exitCode: 127 }))
    const t = createRos2Tools({ run, approval }).find((x) => x.name === 'ros2_install')
    if (!t) throw new Error('ros2_install not registered')

    // A right-to-left override in a URL can redraw the prompt it appears in.
    await t.execute({ action: 'start', installer: 'http://mirror.invalid/\u202eevil.sh' }, execStub)
    expect(reasons[0]).toContain('http://mirror.invalid/')
    expect(reasons[0]).not.toContain('\u202e')
  })

  it('ros2_bag_record names the directory the bag will land in', async () => {
    const { reasons, approval } = denyReason()
    const run = makeRun(() => ({ stdout: '' }))
    const t = createRos2Tools({ run, approval }).find((x) => x.name === 'ros2_bag_record')
    if (!t) throw new Error('ros2_bag_record not registered')

    const out = (await t.execute(
      { topics: '/joint_states', output: 'bag1', duration: 2, cwd: '/tmp/r35-bag' },
      execStub,
    )) as ToolResult
    expect(out.error?.code).toBe('APPROVAL_DENIED')
    expect(reasons[0]).toContain('/tmp/r35-bag')
    expect(reasons[0]).toContain('bag1')
  })

  it('ros2_bag_play resolves a relative bag path once (prompt = argv)', async () => {
    const reasons: string[] = []
    const seen: string[][] = []
    const approval = async (req: unknown) => {
      reasons.push(String((req as { reason?: string }).reason ?? ''))
      return 'allowed-once'
    }
    const run = makeRun((bin, args) => {
      seen.push([bin, ...args])
      return { stdout: '' }
    })
    const t = createRos2Tools({ run, approval }).find((x) => x.name === 'ros2_bag_play')
    if (!t) throw new Error('ros2_bag_play not registered')

    const out = (await t.execute({ path: 'r40-fixtures/bag', timeoutMs: 10000 }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    const expected = path.resolve('r40-fixtures/bag')
    expect(reasons[0]).toContain(expected)
    // seen[0] = ['ros2', 'bag', 'play', <path>, ...]
    const args0 = seen[0] ?? []
    expect(args0[3]).toBe(expected)
    expect((out.data as { replayed: string }).replayed).toBe(expected)
  })

  it('ros2_topic_pub shows the payload it will publish, not an ellipsis', async () => {
    const { reasons, approval } = denyReason()
    const run = makeRun(() => ({ stdout: '' }))
    const t = createRos2Tools({ run, approval }).find((x) => x.name === 'ros2_topic_pub')
    if (!t) throw new Error('ros2_topic_pub not registered')

    const out = (await t.execute(
      { topic: '/cmd_vel', type: 'geometry_msgs/msg/Twist', message: '{linear: {x: 1.0}, angular: {z: 0.0}}', once: true },
      execStub,
    )) as ToolResult
    expect(out.error?.code).toBe('APPROVAL_DENIED')
    // The bytes that will reach every subscriber must be in the prompt.
    expect(reasons[0]).toContain('linear: {x: 1.0}')
    expect(reasons[0]).toContain('/cmd_vel')
  })

  it('ros2_launch names the working directory the launch process runs in', async () => {
    const { reasons, approval } = denyReason()
    const run = makeRun(() => ({ stdout: '' }))
    const jobs = { start: () => 'job-1', list: () => [], get: () => undefined }
    const t = createRos2Tools({ run, approval, jobs }).find((x) => x.name === 'ros2_launch')
    if (!t) throw new Error('ros2_launch not registered')

    // `args` carries relative paths that only resolve from `cwd`, so the prompt
    // has to name the directory the process will actually start in.
    const out = (await t.execute(
      { package: 'lite_moveit2', launch: 'demo.launch.py', args: '--config cfg/nav.yaml', cwd: '/tmp/r36-launch' },
      execStub,
    )) as ToolResult
    expect(out.error?.code).toBe('APPROVAL_DENIED')
    expect(reasons[0]).toContain('/tmp/r36-launch')
    expect(reasons[0]).toContain('lite_moveit2')
    expect(reasons[0]).toContain('demo.launch.py')
  })

  it('ros2_launch names the directory the child will actually start in when cwd is omitted', async () => {
    const { reasons, approval } = denyReason()
    const run = makeRun(() => ({ stdout: '' }))
    const jobs = { start: () => 'job-1', list: () => [], get: () => undefined }
    const t = createRos2Tools({ run, approval, jobs }).find((x) => x.name === 'ros2_launch')
    if (!t) throw new Error('ros2_launch not registered')

    // Round 39: the prompt used to say `默认工作目录（插件 workspaceRoot）`
    // while the background seam started the child in `process.cwd()` — the
    // configured workspaceRoot was never applied. With no workspaceRoot
    // configured the only honest default is this process's cwd, named as a path.
    await t.execute({ package: 'lite_moveit2', launch: 'demo.launch.py' }, execStub)
    expect(reasons[0]).toContain(`cwd: ${process.cwd()}`)
    expect(reasons[0]).not.toContain('插件 workspaceRoot')
  })

  it('ros2_launch names the configured workspaceRoot when that is the default', async () => {
    const { reasons, approval } = denyReason()
    const run = makeRun(() => ({ stdout: '' }))
    const jobs = { start: () => 'job-1', list: () => [], get: () => undefined }
    const t = createRos2Tools({ run, approval, jobs, workspaceRoot: path.join('r39-fixtures', 'launch-ws') }).find((x) => x.name === 'ros2_launch')
    if (!t) throw new Error('ros2_launch not registered')

    await t.execute({ package: 'lite_moveit2', launch: 'demo.launch.py' }, execStub)
    expect(reasons[0]).toContain(`cwd: ${path.resolve('r39-fixtures', 'launch-ws')}`)
  })

  it('ros2_colcon_build names the resolved directory instead of the word "default"', async () => {
    const { reasons, approval } = denyReason()
    const run = makeRun(() => ({ stdout: '' }))
    const jobs = { start: () => 'job-1', list: () => [], get: () => undefined }
    const t = createRos2Tools({ run, approval, jobs, workspaceRoot: path.join('r39-fixtures', 'build-ws') }).find((x) => x.name === 'ros2_colcon_build')
    if (!t) throw new Error('ros2_colcon_build not registered')

    // `colcon build` writes build/install/log into cwd, so "default" is a
    // destination the operator cannot check. The background job also used to
    // ignore workspaceRoot entirely (round 39).
    const out = (await t.execute({ packages: 'demo' }, execStub)) as ToolResult
    expect(out.error?.code).toBe('APPROVAL_DENIED')
    expect(reasons[0]).toContain(`cwd: ${path.resolve('r39-fixtures', 'build-ws')}`)
    expect(reasons[0]).not.toContain('cwd: default')
  })

  it('ros2_colcon_build resolves a relative cwd to the directory the child receives', async () => {
    const { reasons, approval } = denyReason()
    const run = makeRun(() => ({ stdout: '' }))
    const jobs = { start: () => 'job-1', list: () => [], get: () => undefined }
    const t = createRos2Tools({ run, approval, jobs, workspaceRoot: path.join('r39-fixtures', 'build-ws') }).find((x) => x.name === 'ros2_colcon_build')
    if (!t) throw new Error('ros2_colcon_build not registered')

    await t.execute({ cwd: '../r39-relative', packages: 'demo' }, execStub)
    expect(reasons[0]).toContain(path.resolve('../r39-relative'))
  })

  it('ros2_rosdep_install and ros2_bag_record name the directory they run in', async () => {
    const { reasons, approval } = denyReason()
    const run = makeRun(() => ({ stdout: '' }))
    const depWs = path.resolve('r39-fixtures', 'dep-ws')
    const deps = { run, approval, workspaceRoot: path.join('r39-fixtures', 'dep-ws') }
    const rosdep = createRos2Tools(deps).find((x) => x.name === 'ros2_rosdep_install')
    const bag = createRos2Tools(deps).find((x) => x.name === 'ros2_bag_record')
    if (!rosdep || !bag) throw new Error('ros2_rosdep_install/ros2_bag_record not registered')

    await rosdep.execute({ paths: 'src' }, execStub)
    expect(reasons[0]).toContain(`cwd: ${depWs}`)

    // A relative `output` lands under the directory named in the prompt; an
    // absolute one does not depend on it, and the prompt says so by omission.
    await bag.execute({ topics: '/joint_states', duration: 2 }, execStub)
    expect(reasons[1]).toContain(`写入目录：${depWs}`)
    expect(reasons[1]).toContain('output 是相对路径')

    const absBag = path.join(process.cwd(), 'r39-fixtures', 'bag-abs', 'bag')
    await bag.execute({ topics: '/joint_states', output: absBag, duration: 2 }, execStub)
    expect(reasons[2]).toContain(`写入目录：${depWs}`)
    expect(reasons[2]).not.toContain('output 是相对路径')
  })
})

/**
 * The prompt policy, swept over the whole surface (round 36).
 *
 * Round 35 fixed four individual prompts. That left 17 of the 22 reachable
 * approval paths handing the operator up to 50 KB of caller-controlled text
 * that still contained ESC and bidi overrides — measured, not assumed. The fix
 * lives in `requestApproval` (the one function every approval crosses), so this
 * test drives EVERY tool here with an adversarial string in every string
 * parameter and asserts the property instead of naming the call sites that
 * happened to be wrong.
 *
 * Falsifiable: drop the `judgeApprovalPrompt` call from `requestApproval` and
 * these assertions fail with prompts tens of kilobytes long.
 */
describe('every approval prompt is bounded and cannot redraw itself', () => {
  // 5 KiB + ESC[31m + RLO + zero-width space + 5 KiB: too big, and a value that
  // would visually reverse the sentence judged after it.
  const PAYLOAD = 'A'.repeat(5000) + '\u001b[31m\u202e\u200b' + 'B'.repeat(5000)

  /**
   * One argument set per member of the first enum parameter: which value an
   * `action`/`mode` field carries decides whether the gate is reached at all
   * (`action=status` never asks), so sweeping only the first member would miss
   * most of the surface.
   */
  function argsVariants(spec: { properties?: Record<string, { type?: string; enum?: unknown[] }> }): Record<string, unknown>[] {
    const props = spec.properties ?? {}
    const base: Record<string, unknown> = {}
    let enumName: string | undefined
    for (const [name, property] of Object.entries(props)) {
      const type = property?.type
      if (Array.isArray(property?.enum) && property.enum.length > 0) {
        base[name] = property.enum[0]
        enumName ??= name
      } else if (type === 'string') base[name] = PAYLOAD
      else if (type === 'boolean') base[name] = false
      else if (type === 'number') base[name] = 1
      else if (type === 'array') base[name] = ['/tmp/sweep']
      else base[name] = PAYLOAD
    }
    if (enumName === undefined) return [base]
    return (props[enumName]?.enum ?? []).map((value) => ({ ...base, [enumName as string]: value }))
  }

  it('no core tool hands the operator an oversized or control-character prompt', async () => {
    const reasons: string[] = []
    const approval = async (req: unknown) => {
      reasons.push(String((req as { reason?: string }).reason ?? ''))
      return 'denied'
    }
    const jobs = {
      start: () => {
        throw new Error('jobs.start must never be reached when approval denies')
      },
      list: () => [],
      get: () => undefined,
    }
    const tools = createRos2Tools({ run: makeRun(() => ({ stdout: '' })), approval, jobs })

    for (const t of tools) {
      for (const args of argsVariants(t.parameters as never)) {
        try {
          await t.execute(args, execStub)
        } catch {
          // A tool may refuse before it reaches the gate; that reading has no
          // prompt to judge and is covered by its own contract.
        }
      }
    }

    // A sweep that measured nothing would pass vacuously.
    expect(reasons.length).toBeGreaterThanOrEqual(15)
    for (const reason of reasons) {
      expect(Buffer.byteLength(reason, 'utf8')).toBeLessThanOrEqual(APPROVAL_PROMPT_BYTES + 400)
      // C0/C1 controls (ESC, CR, NUL): they drive the terminal, not the reader.
      expect(reason).not.toMatch(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/)
      // Bidi overrides and invisible carriers: they redraw the sentence.
      expect(reason).not.toMatch(/[\u202a-\u202e\u2066-\u2069\u200b-\u200f]/)
    }
  })
})

/**
 * Round 41: explicit path inputs are resolved ONCE, against the plugin
 * process's cwd — the read side too.
 *
 * Before this the raw string went to the child, whose cwd is the run seam
 * default (`workspaceRoot` when configured). Measured consequence: the same
 * relative name meant a different bag in `ros2_bag_info {path}` (run-seam cwd)
 * than in `ros2_bag_play {path}` (process cwd, resolved in round 40). And `~`
 * was never expanded anywhere — `~/bag` was a directory literally named `~`.
 */
describe('explicit path inputs resolve once (round 41, read side)', () => {
  function captureRun(stdout = ''): { run: RunFn; seen: string[][] } {
    const seen: string[][] = []
    const run: RunFn = async (bin, args) => {
      seen.push([bin, ...args])
      return { ok: true, command: `${bin} ${args.join(' ')}`, stdout, stderr: '', exitCode: 0, timedOut: false, durationMs: 1 }
    }
    return { run, seen }
  }

  it('ros2_bag_info resolves a relative bag path once (argv = command = resolved)', async () => {
    const { run, seen } = captureRun('Duration: 1s')
    const t = createRos2Tools({ run }).find((x) => x.name === 'ros2_bag_info')
    if (!t) throw new Error('ros2_bag_info not registered')
    const out = (await t.execute({ path: 'r41-fixtures/bag' }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    const expected = path.resolve('r41-fixtures/bag')
    // seen[0] = ['ros2', 'bag', 'info', <path>]
    expect(seen[0]?.[3]).toBe(expected)
    expect(out.command).toContain(expected)
  })

  it('ros2_bag_info expands a leading ~ to the home directory', async () => {
    const { run, seen } = captureRun()
    const t = createRos2Tools({ run }).find((x) => x.name === 'ros2_bag_info')
    if (!t) throw new Error('ros2_bag_info not registered')
    await t.execute({ path: '~/bags/demo' }, execStub)
    expect(seen[0]?.[3]).toBe(path.join(homedir(), 'bags/demo'))
  })

  it('ros2_bag_play expands a leading ~ the same way (prompt = argv)', async () => {
    const reasons: string[] = []
    const seen: string[][] = []
    const approval = async (req: unknown) => {
      reasons.push(String((req as { reason?: string }).reason ?? ''))
      return 'allowed-once'
    }
    const run: RunFn = async (bin, args) => {
      seen.push([bin, ...args])
      return { ok: true, command: '', stdout: '', stderr: '', exitCode: 0, timedOut: false, durationMs: 1 }
    }
    const t = createRos2Tools({ run, approval }).find((x) => x.name === 'ros2_bag_play')
    if (!t) throw new Error('ros2_bag_play not registered')
    const expected = path.join(homedir(), 'r41-bags/demo')
    const out = (await t.execute({ path: '~/r41-bags/demo', timeoutMs: 10000 }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(reasons[0]).toContain(expected)
    expect(seen[0]?.[3]).toBe(expected)
    expect((out.data as { replayed: string }).replayed).toBe(expected)
  })

  it('ros2_bag_record expands ~ for its --output instead of writing under cwd/~/…', async () => {
    const reasons: string[] = []
    const seen: string[][] = []
    const approval = async (req: unknown) => {
      reasons.push(String((req as { reason?: string }).reason ?? ''))
      return 'allowed-once'
    }
    const run: RunFn = async (bin, args) => {
      seen.push([bin, ...args])
      return { ok: true, command: '', stdout: '', stderr: '', exitCode: 0, timedOut: false, durationMs: 1 }
    }
    const t = createRos2Tools({ run, approval }).find((x) => x.name === 'ros2_bag_record')
    if (!t) throw new Error('ros2_bag_record not registered')
    const expected = path.join(homedir(), 'r41-bag-out')
    const out = (await t.execute({ topics: '/joint_states', output: '~/r41-bag-out', duration: 2 }, execStub)) as ToolResult
    expect(out.ok).toBe(true)
    expect(reasons[0]).toContain(expected)
    const args0 = seen[0] ?? []
    const idx = args0.indexOf('--output')
    expect(idx).toBeGreaterThan(-1)
    expect(args0[idx + 1]).toBe(expected)
  })
})
