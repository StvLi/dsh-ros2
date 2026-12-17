import { afterEach, describe, expect, it } from 'vitest'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ensureWritableRosLogDir, judgeConfiguredRosLogDir, renderCommand } from '../src/runner.js'

describe('ensureWritableRosLogDir', () => {
  it('keeps an explicitly set ROS_LOG_DIR in the env', async () => {
    // A path inside the temp root must pass the same judgement as one this
    // package creates itself; 0700 by the time it is handed to a command.
    const dir = path.join(mkdtempSync(path.join(tmpdir(), 'dsh-logdir-')), 'configured')
    try {
      const env = { ROS_LOG_DIR: dir }
      const note = await ensureWritableRosLogDir(env)
      expect(env.ROS_LOG_DIR).toBe(dir)
      expect(statSync(dir).mode & 0o777).toBe(0o700)
      expect(note).toBeUndefined() // created 0700: nothing to report
    } finally {
      rmSync(path.dirname(dir), { recursive: true, force: true })
    }
  })

  it('keeps the ambient process ROS_LOG_DIR when set', async () => {
    const prev = process.env.ROS_LOG_DIR
    const dir = path.join(mkdtempSync(path.join(tmpdir(), 'dsh-logdir-')), 'ambient')
    process.env.ROS_LOG_DIR = dir
    try {
      const env: Record<string, string> = {}
      await ensureWritableRosLogDir(env)
      expect(env.ROS_LOG_DIR).toBe(dir)
    } finally {
      if (prev === undefined) delete process.env.ROS_LOG_DIR
      else process.env.ROS_LOG_DIR = prev
      rmSync(path.dirname(dir), { recursive: true, force: true })
    }
  })

  it('falls back to a writable dir without throwing when nothing is set', async () => {
    const prev = process.env.ROS_LOG_DIR
    delete process.env.ROS_LOG_DIR
    try {
      const env: Record<string, string> = {}
      await expect(ensureWritableRosLogDir(env)).resolves.toBeUndefined()
      // writable host: no override; locked-down host: a non-empty fallback dir
      if (env.ROS_LOG_DIR !== undefined) expect(env.ROS_LOG_DIR.length).toBeGreaterThan(0)
    } finally {
      if (prev !== undefined) process.env.ROS_LOG_DIR = prev
    }
  })

  it('creates the fallback log dir privately and unpredictably', async () => {
    // The fallback fires on any host where `~/.ros/log` is not writable — a
    // locked-down box, or this repository's own sandboxed test runs (the old
    // code left /tmp/ros-log-1000 behind here, which is how this was noticed).
    const { makePrivateRosLogDir } = await import('../src/runner.js')
    const { rmSync, statSync } = require('node:fs')
    const { tmpdir } = require('node:os')
    const a = makePrivateRosLogDir()
    const b = makePrivateRosLogDir()
    try {
      expect(a).toBeDefined()
      expect(a!.startsWith(tmpdir())).toBe(true)
      // 0700 — another local user cannot read the ROS logs written there.
      expect(statSync(a!).mode & 0o777).toBe(0o700)
      // Unpredictable. The superseded `/tmp/ros-log-<uid>` was guessable, so any
      // local user could pre-create it (or symlink it) and own our ROS_LOG_DIR.
      expect(/\bros-log-\d+$/.test(a!)).toBe(false)
      expect(a).not.toBe(b)
    } finally {
      if (a) rmSync(a, { recursive: true, force: true })
      if (b) rmSync(b, { recursive: true, force: true })
    }
  })
})

describe('resolveSetup fallback chain + session override', () => {
  const tempRoots: string[] = []
  afterEach(() => {
    const { rmSync } = require('node:fs')
    for (const dir of tempRoots.splice(0)) rmSync(dir, { recursive: true, force: true })
  })

  function tempSetup(_sub: string): string {
    const { mkdirSync, mkdtempSync, writeFileSync } = require('node:fs')
    const { tmpdir } = require('node:os')
    const { join } = require('node:path')
    // mkdtemp, not `/tmp/dsh-runner-<sub>-<pid>`: a predictable path under a
    // world-writable directory can be pre-created (or symlinked) by any local
    // user before the test runs. `js/insecure-temporary-file`. A fresh directory
    // per call also has to be removed — the old fixed name was reused, so it
    // never accumulated.
    const dir = mkdtempSync(join(tmpdir(), 'dsh-runner-'))
    tempRoots.push(dir)
    mkdirSync(`${dir}/install`, { recursive: true })
    writeFileSync(`${dir}/install/setup.bash`, 'true\n')
    return `${dir}/install/setup.bash`
  }

  it('uses the explicit rosSetup when its source path exists', async () => {
    const { resolveSetup } = await import('../src/runner.js')
    const src = tempSetup('explicit')
    const setup = resolveSetup({ rosSetup: `source ${src} && ` })
    expect(setup.explicit).toBe(true)
    expect(setup.prefix).toBe(`source ${src} && `)
  })

  it('falls back to auto-detect when the explicit source path is missing', async () => {
    const { resolveSetup } = await import('../src/runner.js')
    const setup = resolveSetup({ rosSetup: 'source /nonexistent/ros/setup.bash && ', workspaceRoot: '' })
    expect(setup.explicit).toBe(true)
    expect(setup.note).toContain('不存在')
    // never keeps the broken explicit prefix; either auto-detected or empty
    expect(setup.prefix.includes('nonexistent')).toBe(false)
    // The auto-detected path is spliced into a `bash -lc` string, so it must be
    // ONE shq()-quoted shell word — a bare path would break on a space.
    expect(['', `source '/opt/ros`]).toContain(setup.prefix.slice(0, `source '/opt/ros`.length))
  })

  it('quotes the auto-detected setup path so a space or metacharacter cannot break out', async () => {
    const { resolveSetup } = await import('../src/runner.js')
    const { mkdirSync, mkdtempSync, writeFileSync } = require('node:fs')
    const { tmpdir } = require('node:os')
    const path = require('node:path')
    // A workspace root carrying both a space and a shell metacharacter. The
    // mkdtemp suffix matters: a predictable name under the temp dir is itself a
    // finding (and two concurrent runs of this suite would collide on it), and
    // it keeps the `;` and the space in the generated path.
    const root = mkdtempSync(path.join(tmpdir(), 'dsh-runner auto ws;'))
    try {
      mkdirSync(`${root}/install`, { recursive: true })
      writeFileSync(`${root}/install/setup.bash`, 'true\n')
      const setup = resolveSetup({ rosSetup: 'source /nonexistent/ros/setup.bash && ', workspaceRoot: root })
      // sourcePath stays a real filesystem path (consumers stat it)…
      expect(setup.sourcePath).toBe(`${root}/install/setup.bash`)
      // …while the prefix carries it as one single-quoted word, so neither the
      // space nor the `;` can end the command or start another one.
      expect(setup.prefix).toBe(`source '${root}/install/setup.bash' && `)
    } finally {
      require('node:fs').rmSync(root, { recursive: true, force: true })
    }
  })

  it('session override beats the configured rosSetup (real paths)', async () => {
    const { resolveSetup, setSessionRosSetup, getSessionRosSetup } = await import('../src/runner.js')
    const override = tempSetup('override')
    const configured = tempSetup('configured')
    try {
      setSessionRosSetup(`source ${override} && `)
      const setup = resolveSetup({ rosSetup: `source ${configured} && ` })
      expect(setup.prefix).toBe(`source ${override} && `)
      setSessionRosSetup(null)
      expect(getSessionRosSetup()).toBeNull()
      const after = resolveSetup({ rosSetup: `source ${configured} && ` })
      expect(after.prefix).toBe(`source ${configured} && `)
    } finally {
      setSessionRosSetup(null)
    }
  })

  it('de-quotes a shq()-quoted source path (even with spaces) back to the unquoted path', async () => {
    // ros2_workspace `use` now stores `source '<path>' && ` via shq(); resolveSetup
    // must return the RAW path so the existence check runs against the real file
    // and the prefix round-trips unchanged instead of falsely auto-falling-back.
    const { resolveSetup } = await import('../src/runner.js')
    const { mkdirSync, mkdtempSync, writeFileSync, rmSync } = require('node:fs')
    const { tmpdir } = require('node:os')
    const { join } = require('node:path')
    // The space is the point of this test, so it lives in the mkdtemp prefix.
    const dir = mkdtempSync(join(tmpdir(), 'dsh runner '))
    mkdirSync(`${dir}/install`, { recursive: true })
    writeFileSync(`${dir}/install/setup.bash`, 'true\n')
    const src = `${dir}/install/setup.bash`
    const quoted = `source '${src}' && `
    try {
      const setup = resolveSetup({ rosSetup: quoted })
      expect(setup.explicit).toBe(true)
      expect(setup.sourcePath).toBe(src)
      expect(setup.prefix).toBe(quoted)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  // ── whole-chain validation ─────────────────────────────────────────────
  // The live shape (2026-09-21, a deployment whose rosSetup was
  // `source <delivery ws> && source /tmp/vlm_ws/…`: the tail's directory had
  // been deleted, so EVERY ros2 tool failed while the head — and therefore the
  // old first-segment-only check — still looked healthy.

  it('names a missing TAIL segment and keeps the healthy head it was meant to build', async () => {
    const { resolveSetup } = await import('../src/runner.js')
    const head = tempSetup('chain-head')
    const setup = resolveSetup({ rosSetup: `source ${head} && source /nonexistent/dsh-chain/setup.bash && ` })
    expect(setup.explicit).toBe(true)
    expect(setup.missingSources).toEqual(['/nonexistent/dsh-chain/setup.bash'])
    // the intended environment is kept, not swapped for an auto-detected one…
    expect(setup.prefix).toBe(`source ${head} && `)
    expect(setup.sourcePath).toBe(head)
    // …and the misconfiguration is named instead of being left to stderr
    expect(setup.note).toContain('/nonexistent/dsh-chain/setup.bash')
  })

  it('drops only the missing segment of a longer chain and preserves the rest verbatim', async () => {
    const { resolveSetup } = await import('../src/runner.js')
    const a = tempSetup('chain-a')
    const b = tempSetup('chain-b')
    const setup = resolveSetup({
      rosSetup: `export DSH_X=1 && source ${a} && source /nope/setup.bash && source '${b}' && `,
    })
    expect(setup.missingSources).toEqual(['/nope/setup.bash'])
    expect(setup.prefix).toBe(`export DSH_X=1 && source ${a} && source '${b}' && `)
    expect(setup.sourcePath).toBe(a)
  })

  it('leaves a fully healthy chain byte-identical (no behaviour change)', async () => {
    const { resolveSetup } = await import('../src/runner.js')
    const a = tempSetup('ok-a')
    const b = tempSetup('ok-b')
    const chain = `source ${a} && source '${b}' && `
    const setup = resolveSetup({ rosSetup: chain })
    expect(setup.prefix).toBe(chain)
    expect(setup.sourcePath).toBe(a)
    expect(setup.missingSources).toEqual([])
    expect(setup.note).toBe('')
  })

  it('falls back to auto-detect when every configured segment is missing, naming all of them', async () => {
    const { resolveSetup } = await import('../src/runner.js')
    const setup = resolveSetup({
      rosSetup: 'source /nonexistent/a/setup.bash && source /nonexistent/b/setup.bash && ',
      workspaceRoot: '',
    })
    expect(setup.missingSources).toEqual(['/nonexistent/a/setup.bash', '/nonexistent/b/setup.bash'])
    expect(setup.note).toContain('/nonexistent/a/setup.bash')
    expect(setup.note).toContain('/nonexistent/b/setup.bash')
    expect(setup.prefix).not.toContain('nonexistent')
  })

  it('validates the session override chain, not only the configured rosSetup', async () => {
    const { resolveSetup, setSessionRosSetup } = await import('../src/runner.js')
    const head = tempSetup('override-chain')
    try {
      setSessionRosSetup(`source ${head} && source /nonexistent/override/setup.bash && `)
      const setup = resolveSetup({ rosSetup: '' })
      expect(setup.prefix).toBe(`source ${head} && `)
      expect(setup.missingSources).toEqual(['/nonexistent/override/setup.bash'])
    } finally {
      setSessionRosSetup(null)
    }
  })

  // ── the existence probe reads the SHELL's word, not its raw text ──────────
  // `~/vlm_ws/install/setup.bash` names a real file that the raw string "~/…"
  // is not. Comparing the raw text called the workspace missing, dropped the
  // segment, and — as the only segment — replaced it with an auto-detected
  // /opt/ros setup: a silent swap to a different environment than the one
  // configured, which is exactly what self-heal promises not to do. The README
  // now recommends the `~/vlm_ws` form, so this is the documented path shape.

  function withFakeHome<T>(run: (home: string) => T): T {
    const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = require('node:fs')
    const { tmpdir } = require('node:os')
    const { join } = require('node:path')
    const prevHome = process.env.HOME
    const home = mkdtempSync(join(tmpdir(), 'dsh-home-'))
    mkdirSync(join(home, 'vlm_ws/install'), { recursive: true })
    writeFileSync(join(home, 'vlm_ws/install/setup.bash'), 'true\n')
    process.env.HOME = home
    try {
      return run(home)
    } finally {
      if (prevHome === undefined) delete process.env.HOME
      else process.env.HOME = prevHome
      rmSync(home, { recursive: true, force: true })
    }
  }

  it('keeps a healthy ~/… workspace instead of dropping it and swapping the environment', async () => {
    const { resolveSetup } = await import('../src/runner.js')
    withFakeHome(() => {
      const chain = 'source ~/vlm_ws/install/setup.bash && '
      const setup = resolveSetup({ rosSetup: chain })
      expect(setup.missingSources).toEqual([])
      expect(setup.note).toBe('')
      // emitted verbatim: the configured text is never rewritten to its expansion
      expect(setup.prefix).toBe(chain)
      expect(setup.prefix).not.toContain('/opt/ros')
    })
  })

  it('validates a $HOME/… segment and still names a genuinely dead sibling', async () => {
    const { resolveSetup } = await import('../src/runner.js')
    withFakeHome(() => {
      const head = 'source $HOME/vlm_ws/install/setup.bash'
      const setup = resolveSetup({ rosSetup: `${head} && source /nonexistent/sibling/setup.bash && ` })
      expect(setup.missingSources).toEqual(['/nonexistent/sibling/setup.bash'])
      expect(setup.prefix).toBe(`${head} && `)
      // reported as WRITTEN, so the operator can find it in the configuration
      expect(setup.sourcePath).toBe('$HOME/vlm_ws/install/setup.bash')
    })
  })

  it("reports a single-quoted '~/…' as missing — bash would not expand it either", async () => {
    const { resolveSetup } = await import('../src/runner.js')
    withFakeHome(() => {
      const setup = resolveSetup({ rosSetup: "source '~/vlm_ws/install/setup.bash' && ", workspaceRoot: '' })
      expect(setup.missingSources).toEqual(['~/vlm_ws/install/setup.bash'])
      expect(setup.prefix).not.toContain('~/vlm_ws')
    })
  })

  it('leaves an unresolvable word to the shell instead of declaring it dead', async () => {
    const { resolveSetup } = await import('../src/runner.js')
    const prev = process.env.DSH_UNSET_WS_PROBE
    delete process.env.DSH_UNSET_WS_PROBE
    try {
      const chain = 'source $DSH_UNSET_WS_PROBE/install/setup.bash && '
      const setup = resolveSetup({ rosSetup: chain })
      expect(setup.missingSources).toEqual([])
      expect(setup.prefix).toBe(chain)
    } finally {
      if (prev !== undefined) process.env.DSH_UNSET_WS_PROBE = prev
    }
  })
})

describe('buildSafetyMonitorArgv', () => {
  it('returns the profile path as ONE argv element, and renders it quoted', async () => {
    const { buildSafetyMonitorArgv } = await import('../src/runner.js')
    expect(buildSafetyMonitorArgv('/tmp/testbot.yaml'))
      .toEqual(['run', 'dsh_ros2_safety', 'safety_monitor', '--profile', '/tmp/testbot.yaml'])
    expect(renderCommand('ros2', buildSafetyMonitorArgv('/tmp/testbot.yaml')))
      .toBe("ros2 'run' 'dsh_ros2_safety' 'safety_monitor' '--profile' '/tmp/testbot.yaml'")
  })

  it('neutralises shell metacharacters and embedded quotes in the profile path', async () => {
    const { buildSafetyMonitorArgv } = await import('../src/runner.js')
    const hostile = "/tmp/a'; touch /tmp/pwned; echo '"
    // Round 32: the path travels as DATA in an argv array, untouched; the quoting
    // happens once — in `renderCommand` — for every caller. Previously this
    // function returned a finished shell string, so the quoting was this
    // caller's private responsibility (CodeQL reported the exported
    // `spawnRosShellJob()` parameter reaching `bash -lc` for exactly that gap).
    const argv = buildSafetyMonitorArgv(hostile)
    expect(argv).toHaveLength(5)
    expect(argv[4]).toBe(hostile)
    const cmd = renderCommand('ros2', argv)
    // The whole hostile value stays inside ONE single-quoted word; the embedded
    // quote is escaped as '\'' so `;` / `touch` can never become shell syntax.
    expect(cmd).toBe(`ros2 'run' 'dsh_ros2_safety' 'safety_monitor' '--profile' '/tmp/a'\\''; touch /tmp/pwned; echo '\\'''`)
    expect(cmd).not.toContain("--profile '/tmp/a'; touch")
  })
})

describe('assertCommandName', () => {
  // Round 32: `renderCommand` quoted every argument but interpolated the binary
  // name raw, so an exported API (`spawnRosJob`) would have run shell syntax in
  // the first word position. The name is validated instead of quoted, so
  // operator-facing commands stay readable and the asymmetry cannot come back.
  it('refuses a binary name carrying shell syntax, before anything is spawned', async () => {
    const { assertCommandName, renderCommand, spawnRosJob, prepareChildEnv } = await import('../src/runner.js')
    const hostile = 'ros2; touch /tmp/dsh-r32-pwned'
    expect(() => assertCommandName(hostile)).toThrow(/INVALID_COMMAND_NAME/)
    expect(() => renderCommand(hostile, [])).toThrow(/INVALID_COMMAND_NAME/)
    const childEnv = await prepareChildEnv()
    expect(() => spawnRosJob(hostile, [], { childEnv })).toThrow(/INVALID_COMMAND_NAME/)
  })

  it('accepts the command names every call site actually passes', async () => {
    const { assertCommandName } = await import('../src/runner.js')
    for (const name of ['ros2', 'python3', 'bash', 'rosdep', '/usr/bin/env', 'ros2_launch.py']) {
      expect(assertCommandName(name)).toBe(name)
    }
  })
})

describe('runCommand setup prefix joining', () => {
  // A prefix that ends at `&&` with no trailing space (the live deployment's
  // ran `… &&ros2 'node' 'list'` in every error) still executes identically —
  // but it read as a malformed command in the diagnostic, so the seam inserts
  // the separator while the reported prefix stays faithful to the config.
  it('inserts the separator when the prefix ends at && and still runs the command', async () => {
    const { runCommand } = await import('../src/runner.js')
    const { mkdirSync, mkdtempSync, writeFileSync, rmSync } = require('node:fs')
    const { tmpdir } = require('node:os')
    const { join } = require('node:path')
    const dir = mkdtempSync(join(tmpdir(), 'dsh-runner-join-'))
    mkdirSync(`${dir}/install`, { recursive: true })
    writeFileSync(`${dir}/install/setup.bash`, 'true\n')
    const src = `${dir}/install/setup.bash`
    try {
      const ok = await runCommand('bash', ['-lc', 'echo marker'], { rosSetup: `source ${src} &&` })
      expect(ok.ok).toBe(true)
      expect(ok.stdout.trim()).toBe('marker')
      expect(ok.envNote).toBeUndefined()

      // Failure path: the message echoes the shell string Node ran.
      const bad = await runCommand('bash', ['-lc', 'exit 3'], { rosSetup: `source ${src} &&` })
      expect(bad.ok).toBe(false)
      expect(bad.error).toContain(`source ${src} && bash`)
      expect(bad.error).not.toContain('&&bash')

      // A prefix that already ends in whitespace is left alone.
      const spaced = await runCommand('bash', ['-lc', 'echo marker'], { rosSetup: `source ${src} && ` })
      expect(spaced.ok).toBe(true)
      expect(spaced.stdout.trim()).toBe('marker')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('failure diagnostic labels the environment it actually shows', () => {
  /**
   * Round 34 measured this line permanently empty on the live deployment
   * (`[env] 宿主环境：AMENT_PREFIX_PATH= COLCON_PREFIX_PATH=`) and round 35 asked
   * why: these values come from the PLUGIN process, while the setup chain is
   * prepended inside the child's `bash -lc`. So empty is the normal reading —
   * but a line labelled "宿主环境" reads like "the host has no ROS2", which is
   * what sent one round looking in the wrong place. The label must say which
   * process it describes.
   *
   * Falsifiable: with the old label restored, the assertions below fail.
   */
  it('says the values are the plugin process, not the child, and that empty is normal', async () => {
    const { runCommand } = await import('../src/runner.js')
    const { mkdirSync, mkdtempSync, writeFileSync, rmSync } = require('node:fs')
    const { tmpdir } = require('node:os')
    const { join } = require('node:path')
    const dir = mkdtempSync(join(tmpdir(), 'dsh-runner-envlabel-'))
    mkdirSync(`${dir}/install`, { recursive: true })
    writeFileSync(`${dir}/install/setup.bash`, 'true\n')
    const src = `${dir}/install/setup.bash`
    try {
      const bad = await runCommand('bash', ['-lc', 'exit 4'], { rosSetup: `source ${src} && ` })
      expect(bad.ok).toBe(false)
      expect(bad.error).toContain('插件进程环境')
      expect(bad.error).toContain('不是子进程')
      expect(bad.error).toContain('为空属正常')
      // The old label claimed something the value cannot support.
      expect(bad.error).not.toContain('宿主环境：')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('setupSourcePaths', () => {
  // A chain can name several workspaces; callers that need the workspaces
  // behind the prefix (e.g. the vision doctor's install roots) must see ALL of
  // them, not just the first — reading only the head is what let a deleted
  // tail workspace stay "healthy" before the whole-chain validation landed.
  it('returns every source path of a multi-workspace chain, in order', async () => {
    const { setupSourcePaths } = await import('../src/runner.js')
    const prefix = 'source /ws/a/install/setup.bash && source /ws/b/install/setup.bash && '
    expect(setupSourcePaths(prefix)).toEqual(['/ws/a/install/setup.bash', '/ws/b/install/setup.bash'])
  })

  it('de-quotes quoted paths (including spaces) and ignores non-source segments', async () => {
    const { setupSourcePaths } = await import('../src/runner.js')
    const prefix = `export FOO=1 && source '/tmp/my ws/install/setup.bash' && source "/ws/b/install/setup.bash" && `
    expect(setupSourcePaths(prefix)).toEqual(['/tmp/my ws/install/setup.bash', '/ws/b/install/setup.bash'])
  })

  it('returns an empty list when the prefix sources nothing', async () => {
    const { setupSourcePaths } = await import('../src/runner.js')
    expect(setupSourcePaths('')).toEqual([])
    expect(setupSourcePaths('export ROS_DOMAIN_ID=1 && ')).toEqual([])
  })

  it('resolves ~ and $VAR so a consumer can stat the workspace it names', async () => {
    // The callers of this helper `existsSync` the result (vision doctor install
    // roots): handing them the literal `~/vlm_ws/install` would report a built
    // workspace as missing.
    const { setupSourcePaths } = await import('../src/runner.js')
    const home = process.env.HOME
    process.env.HOME = '/home/dsh-setup-paths'
    process.env.DSH_SETUP_WS = '/opt/dsh-setup'
    try {
      const prefix = 'source ~/vlm_ws/install/setup.bash && source $DSH_SETUP_WS/install/setup.bash && '
      expect(setupSourcePaths(prefix)).toEqual([
        '/home/dsh-setup-paths/vlm_ws/install/setup.bash',
        '/opt/dsh-setup/install/setup.bash',
      ])
    } finally {
      if (home === undefined) delete process.env.HOME
      else process.env.HOME = home
      delete process.env.DSH_SETUP_WS
    }
  })
})

describe('resolveWorkingDirectory: the one default both run seams share', () => {
  it('resolves an explicit relative cwd against this process (what the child sees)', async () => {
    const { resolveWorkingDirectory } = await import('../src/runner.js')
    expect(resolveWorkingDirectory('rel/dir', '/tmp/ignored-ws')).toBe(path.resolve('rel/dir'))
    expect(resolveWorkingDirectory('/tmp/abs', '/tmp/ignored-ws')).toBe('/tmp/abs')
  })

  it('falls back to workspaceRoot, then to this process cwd', async () => {
    const { resolveWorkingDirectory } = await import('../src/runner.js')
    expect(resolveWorkingDirectory(undefined, '/tmp/ws-root')).toBe('/tmp/ws-root')
    // An empty workspaceRoot is "not configured", not "the root directory".
    expect(resolveWorkingDirectory(undefined, '')).toBe(process.cwd())
    expect(resolveWorkingDirectory(undefined, undefined)).toBe(process.cwd())
    expect(resolveWorkingDirectory('', '')).toBe(process.cwd())
  })
})
