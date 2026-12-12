// The share format: what a link stores and what the server checks.

import { analyze, type Report } from './report.ts'
import { toManifest } from './manifest.ts'
import type { Facts } from './workload.ts'

export const SHARE_LIMITS = { title: 120, text: 20_000 }

export interface SharedCase {
  v: 1
  title: string
  /** The played Deployment rewritten by toManifest: no env, commands or registry hosts. */
  text: string
  facts: Facts
}

export function toShared(r: Report, title: string): SharedCase {
  const w = r.current!.workload
  return { v: 1, title: title.trim().slice(0, SHARE_LIMITS.title), text: toManifest(w), facts: { ...w.facts } }
}

const FACTS: (keyof Facts)[] = ['boot', 'warmup', 'drain', 'lag', 'needs']
const LEAKS = /\b(?:env|envFrom|valueFrom|secretKeyRef|args|command):|\b(?:password|passwd|secret|token|api[_-]?key)\s*[=:]\s*\S/i

/** Throws a message for the reader when the document is not a valid case. */
export function checkShared(doc: unknown): SharedCase {
  const d = doc as Partial<SharedCase> | null
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('not a shared case')
  if (d.v !== 1) throw new Error('unknown version')
  if (typeof d.title !== 'string' || d.title.length > SHARE_LIMITS.title) throw new Error('title too long')
  if (typeof d.text !== 'string' || d.text.length > SHARE_LIMITS.text) throw new Error('manifest too long')
  // toManifest writes commands as "<command>"; anything else here did not come from it.
  if (LEAKS.test(d.text.replace(/command:\s*\n\s*- <command>/g, ''))) throw new Error('the manifest holds more than rollout fields')
  const f = d.facts as Partial<Facts> | undefined
  if (!f || typeof f !== 'object') throw new Error('facts missing')
  const facts = {} as Facts
  for (const k of FACTS) {
    const v = f[k]
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 3600) throw new Error(`bad ${k}`)
    facts[k] = v
  }
  return { v: 1, title: d.title, text: d.text, facts }
}

export function replay(c: SharedCase): Report {
  return analyze({ text: c.text, facts: c.facts })
}
