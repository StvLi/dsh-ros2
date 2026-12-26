/**
 * Explicit path inputs: one expansion, one resolution, one base.
 *
 * Round 40 fixed the four write paths that reached an approval prompt or a
 * helper argv unresolved. Round 41 (the same question, the read side) measured
 * that the remaining explicit path parameters were resolved by the *child's*
 * cwd — the run seam's default is `resolveWorkingDirectory(undefined,
 * workspaceRoot)`, i.e. the configured `workspaceRoot` when there is one —
 * while the plugin-side `path.resolve` uses the plugin process's cwd. So the
 * same relative string meant two different files depending on which tool
 * received it, and the sibling pair `ros2_bag_info {path}` (helper-seam cwd)
 * vs `ros2_bag_play {path}` (process cwd, resolved in round 40) disagreed in
 * one deployment. And `~` was never expanded at all: `~/.dsh-ros2/robots`
 * resolved to `<cwd>/~/.dsh-ros2/robots`, a literal directory named `~`.
 *
 * The rule is the round-40 one, now stated once for every explicit path input:
 * expand a leading `~` (bare `~` or `~/…`; `~user` is NOT expanded, matching
 * the shell-word expansion used for setup chains) and `path.resolve` against
 * the plugin process's cwd. Callers use the returned string for the prompt,
 * the child argv and any persisted value, so all three stay the same path.
 */
import path from 'node:path'
import { homedir } from 'node:os'

/**
 * Expand a leading `~` (only the whole-home forms `~` and `~/…`).
 *
 * `~user` / `~+` / `~-` are left untouched on purpose: resolving them needs a
 * passwd lookup or shell state, and silently guessing would name a file the
 * caller did not type.
 */
export function expandUserPath(raw: string): string {
  if (raw === '~') return homedir()
  if (raw.startsWith('~/')) return path.join(homedir(), raw.slice(2))
  return raw
}

/**
 * Expand `~` then resolve once against this process's cwd.
 *
 * Every explicit path parameter (read or write) goes through this single
 * function; nothing else may call `path.resolve` on a caller-supplied path.
 */
export function resolveInputPath(raw: string): string {
  return path.resolve(expandUserPath(raw))
}
