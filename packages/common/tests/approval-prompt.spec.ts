import { describe, expect, it } from 'vitest'
import {
  APPROVAL_PROMPT_BYTES,
  judgeApprovalPrompt,
  requestApproval,
  type ApprovalRequest,
  type ToolDeps,
} from '../src/toolkit.js'

/**
 * The approval prompt policy (round 36).
 *
 * Round 35 fixed four prompts by hand because each named a value that was not
 * the value being executed. This file covers the other half: whatever a call
 * site writes, the prompt that reaches the human is bounded and carries no
 * characters that can redraw it. It is enforced at `requestApproval`, so a new
 * call site cannot opt out by forgetting a helper.
 */

const ESC = '\u001b'
const RLO = '\u202e'

describe('judgeApprovalPrompt', () => {
  it('returns a clean, short prompt byte-for-byte unchanged', () => {
    const prompt = '将删除节点 /controller_manager 的参数 use_sim_time。'
    expect(judgeApprovalPrompt(prompt)).toBe(prompt)
  })

  it('keeps newlines and tabs: they are structure a reader needs', () => {
    const prompt = '创建消息文件：/ws/src/nav/msg/Goal.msg\nint32 id\n\tint32 seq'
    const judged = judgeApprovalPrompt(prompt)
    expect(judged).toBe(prompt)
    expect(judged).toContain('\n')
    expect(judged).toContain('\t')
  })

  it('drops ESC and bidi overrides instead of rendering them', () => {
    const judged = judgeApprovalPrompt(`将运行 ${ESC}[31mred${ESC}[0m 与 ${RLO}reversed`)
    expect(judged).not.toContain(ESC)
    expect(judged).not.toContain(RLO)
    expect(judged).toContain('将运行')
    expect(judged).toContain('reversed')
  })

  it('says that it removed characters, so a cleaned prompt never looks original', () => {
    const judged = judgeApprovalPrompt(`payload ${ESC}${RLO} tail`)
    expect(judged).toContain('审批提示已按入口判据净化')
    expect(judged).toContain('移除 2 个控制/方向字符')
  })

  it('caps an oversized prompt and says how much was cut', () => {
    const judged = judgeApprovalPrompt('A'.repeat(50_000))
    // The note is appended after the cap, so the budget plus the note is the
    // ceiling — never the caller's size.
    expect(Buffer.byteLength(judged, 'utf8')).toBeLessThan(APPROVAL_PROMPT_BYTES + 400)
    expect(judged).toContain('审批提示已按入口判据净化')
    expect(judged).toMatch(/截断 \d+ 处共 \d+ 字节/)
    expect(judged).toContain('完整值见本次工具调用的参数')
  })

  it('never splits a code point at the budget edge', () => {
    // 3-byte characters, so a naive byte slice would cut one in half.
    const judged = judgeApprovalPrompt('好'.repeat(2000))
    expect(judged).not.toContain('\ufffd')
    expect(Buffer.byteLength(judged, 'utf8')).toBeLessThan(APPROVAL_PROMPT_BYTES + 400)
  })
})

describe('requestApproval sends the judged prompt, not the raw one', () => {
  const deps = (captured: { reason?: string }[]): ToolDeps => ({
    run: async () => ({ ok: false, command: '', stdout: '', stderr: '', exitCode: 127, timedOut: false, durationMs: 1 }),
    approval: async (req: ApprovalRequest) => {
      captured.push({ reason: req.reason })
      return 'denied'
    },
  })
  const exec = { agent: { id: 'test' } }

  it('bounds and sanitizes what the approval service receives', async () => {
    const captured: { reason?: string }[] = []
    const raw = `${ESC}[2J${RLO}` + 'B'.repeat(20_000)
    const outcome = await requestApproval(deps(captured), exec, 'ros2_launch', raw)
    expect(outcome.allowed).toBe(false)
    expect(captured).toHaveLength(1)
    const reason = captured[0]?.reason ?? ''
    expect(reason).not.toContain(ESC)
    expect(reason).not.toContain(RLO)
    expect(Buffer.byteLength(reason, 'utf8')).toBeLessThan(APPROVAL_PROMPT_BYTES + 400)
    expect(reason).toContain('审批提示已按入口判据净化')
  })

  it('fails closed without an approval service, and asks nobody', async () => {
    const captured: { reason?: string }[] = []
    const outcome = await requestApproval({ ...deps(captured), approval: undefined }, exec, 'ros2_launch', 'x')
    expect(outcome.allowed).toBe(false)
    expect(outcome.outcome).toBe('unavailable')
    expect(captured).toHaveLength(0)
  })
})
