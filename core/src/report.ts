import { findings, SEVERITY_ORDER, type Finding, type Severity } from './findings.ts'
import { suggest, type Suggestion } from './fix.ts'
import { simulate, type Rollout } from './sim.ts'
import { parseWorkloads, type Facts, type Parsed, type Workload } from './workload.ts'

export type Verdict = Severity | 'fine'

export interface Play {
  workload: Workload
  good: Rollout
  bad: Rollout
  findings: Finding[]
}

export interface Report {
  parsed: Parsed
  /** Index of the Deployment played. */
  pick: number
  current?: Play
  fix?: Suggestion & { play: Play }
  verdict: Verdict
}

export function play(w: Workload): Play {
  const good = simulate(w, 'good')
  const bad = simulate(w, 'bad')
  return { workload: w, good, bad, findings: findings(w, good, bad) }
}

export function verdictOf(list: Finding[]): Verdict {
  const worst = list.filter((f) => f.severity !== 'note').map((f) => SEVERITY_ORDER.indexOf(f.severity))
  return worst.length ? SEVERITY_ORDER[Math.min(...worst)]! : 'fine'
}

export interface Input {
  text: string
  pick?: number
  /** Facts typed in the page win over annotations and defaults. */
  facts?: Partial<Facts>
}

export function analyze(input: Input): Report {
  const parsed = parseWorkloads(input.text)
  const pick = Math.min(Math.max(0, input.pick ?? 0), Math.max(0, parsed.workloads.length - 1))
  const base = parsed.workloads[pick]
  if (!base) return { parsed, pick, verdict: 'fine' }
  const w: Workload = { ...base, facts: { ...base.facts }, given: [...base.given] }
  for (const [k, v] of Object.entries(input.facts ?? {}) as [keyof Facts, number | undefined][]) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) continue
    w.facts[k] = k === 'needs' ? Math.max(1, Math.min(w.replicas, Math.round(v))) : Math.min(3600, v)
    if (!w.given.includes(k)) w.given.push(k)
  }
  const current = play(w)
  const s = suggest(w)
  return { parsed, pick, current, fix: s && { ...s, play: play(s.workload) }, verdict: verdictOf(current.findings) }
}
