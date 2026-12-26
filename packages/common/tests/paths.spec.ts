import { describe, expect, it } from 'vitest'
import os from 'node:os'
import path from 'node:path'
import { mkdtemp, rm } from 'node:fs/promises'
import { expandUserPath, resolveInputPath } from '../src/paths.js'
import { resolveWorkingDirectory } from '../src/runner.js'
import { assessCaptureOutput } from '../src/capture-output.js'

/**
 * Round 41: explicit path inputs (read AND write) are expanded and resolved
 * once, against the plugin process's cwd. Before this the read paths were
 * resolved by the child's cwd (the run seam default = configured
 * `workspaceRoot`), so the same relative string named two different files in
 * sibling tools — and `~` was never expanded, so `~/x` resolved to a literal
 * directory named `~` under the cwd.
 */
describe('explicit path inputs: one expansion, one resolution', () => {
  it('expands only the whole-home tilde forms', () => {
    expect(expandUserPath('~')).toBe(os.homedir())
    expect(expandUserPath('~/robots')).toBe(path.join(os.homedir(), 'robots'))
    // `~user`, `~+`, `~-` need a passwd lookup / shell state: left alone rather
    // than guessed at.
    expect(expandUserPath('~user/x')).toBe('~user/x')
    expect(expandUserPath('~+/x')).toBe('~+/x')
    // A `~` that is not the LEADING component is an ordinary character.
    expect(expandUserPath('a/~/b')).toBe('a/~/b')
  })

  it('resolves once against this process cwd, and never leaves a literal ~', () => {
    expect(resolveInputPath('rel/bag')).toBe(path.resolve('rel/bag'))
    expect(resolveInputPath('/abs/bag')).toBe('/abs/bag')
    expect(resolveInputPath('~/bag')).toBe(path.join(os.homedir(), 'bag'))
    expect(resolveInputPath('~/bag')).not.toContain(`${path.sep}~${path.sep}`)
  })

  it('the shared cwd seam expands ~ for an explicit cwd and for workspaceRoot', () => {
    expect(resolveWorkingDirectory('~/ws', '/ignored')).toBe(path.join(os.homedir(), 'ws'))
    expect(resolveWorkingDirectory(undefined, '~/ws-root')).toBe(path.join(os.homedir(), 'ws-root'))
    // Non-tilde behaviour is unchanged.
    expect(resolveWorkingDirectory('rel/dir', '/ignored')).toBe(path.resolve('rel/dir'))
    expect(resolveWorkingDirectory(undefined, '/tmp/ws')).toBe('/tmp/ws')
  })

  it('a tilde capture output is absolute (outside the capture dir -> approval), not captureDir/~', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'dsh-paths-test-'))
    try {
      const verdict = await assessCaptureOutput('~/dsh-r41-shot.png', { captureDir: dir, extensions: ['.png'] })
      expect(verdict.ok).toBe(true)
      if (!verdict.ok) return
      expect(verdict.confined).toBe(false)
      expect(verdict.path).toBe(path.join(os.homedir(), 'dsh-r41-shot.png'))
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
