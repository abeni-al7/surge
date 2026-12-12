import { describe, expect, it } from 'vitest'
import { EXAMPLES, analyze } from '@surge/core'
import { buildPrompt, citations } from '../src/lib/explain.ts'
import { boardPods, segments, tickStep } from '../src/lib/view.ts'

const report = (id: string) => analyze({ text: EXAMPLES.find((e) => e.id === id)!.text })

describe('the board', () => {
  it('puts the outgoing shift above the incoming one', () => {
    const r = report('checkout-api').current!.good
    const order = boardPods(r).map((p) => p.version)
    expect(order.indexOf('new')).toBe(order.lastIndexOf('old') + 1)
  })

  it('hatches the seconds a stopping pod is still sent requests', () => {
    const r = report('checkout-api').current!.good
    const old = boardPods(r).find((p) => p.version === 'old' && p.deleted! > 0)!
    const refused = segments(old, r.end).filter((s) => s.kind === 'refused')
    expect(refused).toHaveLength(1)
    expect(refused[0]!.to - refused[0]!.from).toBe(5)
  })

  it('keeps an old pod on the board while preStop holds it', () => {
    const r = report('tidy').current!.good
    const old = boardPods(r).find((p) => p.version === 'old' && p.deleted !== undefined)!
    const segs = segments(old, r.end)
    expect(segs.at(-1)!.kind).toBe('draining')
    expect(segs.at(-1)!.from).toBe(old.unlisted)
  })

  it('labels time far enough apart', () => {
    expect(tickStep(28).label * 28).toBeGreaterThanOrEqual(56)
    expect(tickStep(0.5).label).toBeGreaterThanOrEqual(120)
  })
})

describe('explain', () => {
  it('sends fields and numbers, never the image, namespace or environment', () => {
    const prompt = buildPrompt(report('checkout-api'))
    expect(prompt).not.toMatch(/checkout-api|registry|DATABASE_URL|shop/)
    expect(prompt).toContain('maxUnavailable 25%')
  })

  it('separates citations of real findings from invented ones', () => {
    expect(citations('See [F1] and F2, also F9.', 2)).toEqual({ known: [1, 2], unknown: [9] })
  })
})
