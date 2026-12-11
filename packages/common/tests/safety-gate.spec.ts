import { describe, expect, it } from 'vitest'
import { enforceSafetyLock, readSafetyState, type RosResult, type ToolDeps } from '../src/toolkit.js'

/**
 * The motion gate's reader (round 37).
 *
 * `enforceSafetyLock` decides whether a motion tool may run, and it decides it
 * from one `ros2 topic echo /safety/state --once`. Until this file, nothing
 * tested the gate directly — `packages/moveit/tests` only exercised it through a
 * stubbed `run` that answered with the message no matter what arguments it was
 * given. A stub that ignores its arguments cannot see a QoS mismatch, and the
 * mismatch is the whole point here.
 *
 * The argv pin at the bottom is not decoration. Round 37 measured, on Jazzy,
 * against a publisher that publishes ONE latched sample and then stays alive —
 * which is the documented shape of `/safety/state` (README §"safety", 
 * docs/architecture.md, docs/safety-handover.md: "transient-local", latched on
 * change, liveness comes from `/safety/heartbeat`):
 *
 *   ros2 topic echo /safety/state --once                                  → sample
 *   ros2 topic echo /safety/state --once --qos-durability transient_local → times out
 *   ros2 topic echo /safety/state --once --qos-reliability reliable \
 *                 --qos-durability transient_local                         → sample
 *
 * `ros2 topic info -v` on the waiting reader showed why: naming only the
 * durability leaves reliability at the CLI's system default, so the request is
 * BEST_EFFORT + TRANSIENT_LOCAL, a pairing DDS never matches (transient-local
 * delivery requires reliable). The CLI's own default profile — no QoS switch at
 * all — is the one that reads both a latched transient-local publisher and an
 * ordinary volatile one.
 *
 * So "harden the gate by pinning the QoS explicitly" would break the gate in the
 * one direction that matters: it would stop seeing a live LOCKED monitor, and
 * the default `safetyStrict: 'warn'` would let the motion through. This test
 * exists so that change cannot be made silently.
 */

const LOCKED = 'state: LOCKED\nseverity: CRITICAL\ncause: torque_spike\ndetail: joint a torque spike\n'

function recorder(stdout: string): { deps: ToolDeps; calls: string[][] } {
  const calls: string[][] = []
  const deps: ToolDeps = {
    run: async (bin, args) => {
      calls.push([bin, ...args])
      const result: RosResult = {
        ok: stdout.length > 0,
        command: `${bin} ${args.join(' ')}`,
        stdout,
        stderr: '',
        exitCode: stdout.length > 0 ? 0 : 124,
        timedOut: stdout.length === 0,
        durationMs: 1,
      }
      return result
    },
  }
  return { deps, calls }
}

describe('enforceSafetyLock', () => {
  it('rejects with the trigger cause when /safety/state is LOCKED', async () => {
    const { deps } = recorder(LOCKED)
    const gate = await enforceSafetyLock(deps, 'moveit_move', 'moveit_move mode=joint_abs')
    expect(gate.denied?.error?.code).toBe('SAFETY_LOCKED')
    expect(gate.denied?.error?.message).toContain('torque_spike')
    expect(gate.warning).toBeUndefined()
  })

  it('warns and allows when the monitor is unreachable and safetyStrict is warn', async () => {
    const { deps } = recorder('')
    const gate = await enforceSafetyLock(deps, 'moveit_move', 'moveit_move mode=joint_abs')
    expect(gate.denied).toBeUndefined()
    expect(gate.warning).toContain('warn')
    expect(gate.warning).toContain('/safety/state')
  })

  it('fails closed with SAFETY_MONITOR_DOWN when safetyStrict is reject', async () => {
    const { deps } = recorder('')
    const gate = await enforceSafetyLock({ ...deps, safetyStrict: 'reject' }, 'moveit_move', 'moveit_move mode=joint_abs')
    expect(gate.denied?.error?.code).toBe('SAFETY_MONITOR_DOWN')
  })

  it('skips the read entirely for planOnly', async () => {
    const { deps, calls } = recorder(LOCKED)
    const gate = await enforceSafetyLock(deps, 'moveit_move', 'plan', { skip: true })
    expect(gate.denied).toBeUndefined()
    expect(calls).toHaveLength(0)
  })

  it('reads the state with the QoS combination that actually matches', async () => {
    const { deps, calls } = recorder(LOCKED)
    await enforceSafetyLock(deps, 'moveit_move', 'moveit_move mode=joint_abs')
    expect(calls).toHaveLength(1)
    // No QoS switch: see the header. Narrowing this (e.g. adding
    // `--qos-durability transient_local`) makes the reader BEST_EFFORT +
    // TRANSIENT_LOCAL, which matches nothing, and a LOCKED robot then reads as
    // "monitor down" → warn → motion allowed.
    expect(calls[0]).toEqual(['ros2', 'topic', 'echo', '/safety/state', '--once'])
  })

  it('surfaces a NORMAL state as no obstacle', async () => {
    const { deps } = recorder('state: NORMAL\nseverity: INFO\n')
    const gate = await enforceSafetyLock(deps, 'moveit_move', 'moveit_move mode=joint_abs')
    expect(gate.denied).toBeUndefined()
    expect(gate.warning).toBeUndefined()
  })
})

describe('readSafetyState', () => {
  it('reports the latched fields and that the monitor is reachable', async () => {
    const { deps } = recorder(LOCKED)
    const read = await readSafetyState(deps)
    expect(read.running).toBe(true)
    expect(read.fields).toMatchObject({ state: 'LOCKED', severity: 'CRITICAL', cause: 'torque_spike' })
  })

  it('reports the monitor as unreachable when the topic yields nothing', async () => {
    const { deps, calls } = recorder('')
    const read = await readSafetyState(deps)
    expect(read.running).toBe(false)
    expect(read.fields).toEqual({})
    expect(calls[0]).toEqual(['ros2', 'topic', 'echo', '/safety/state', '--once'])
  })
})
