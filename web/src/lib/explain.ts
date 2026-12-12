// The Explain prompt. It carries the rollout fields, the facts, both stories' numbers, the findings
// numbered so the answer can cite them, and the suggested changes. The image, the namespace and
// anything else from the manifest never leave the tab.

import { VERDICT_TEXT, rolloutLine, type Report } from '@surge/core'

export function buildPrompt(r: Report): string {
  const p = r.current!
  const w = p.workload
  const f = w.facts
  const probe = (name: string, x?: { kind: string; initialDelay: number; period: number; failure: number }) =>
    x ? `${name}: ${x.kind}, initialDelaySeconds ${x.initialDelay}, periodSeconds ${x.period}, failureThreshold ${x.failure}` : `${name}: none`
  const lines = [
    'You are helping an engineer understand how a Kubernetes Deployment behaves during a rolling update.',
    `Deployment: ${w.replicas} replicas, strategy ${w.strategy}${w.strategy === 'RollingUpdate' ? `, maxSurge ${w.maxSurge} (${p.good.surge} pods), maxUnavailable ${w.maxUnavailable} (${p.good.unavailable} pods)` : ''}, minReadySeconds ${w.minReady}, progressDeadlineSeconds ${w.progressDeadline}, terminationGracePeriodSeconds ${w.grace}.`,
    probe('readinessProbe', w.readiness),
    probe('livenessProbe', w.liveness),
    probe('startupProbe', w.startup),
    `preStop: ${w.preStop ? (w.preStop.known ? `waits ${w.preStop.seconds} s` : 'a hook of unknown length') : 'none'}.`,
    `Facts: ${f.boot} s to schedule and pull, ${f.warmup} s for the app to answer, ${f.drain} s to drain after SIGTERM, ${f.lag} s for load balancers to notice endpoint changes, ${f.needs} ready pods needed at peak.`,
    '',
    `A good release: ${rolloutLine(p.good, f.needs)}.`,
    `A release that never gets ready: ${rolloutLine(p.bad, f.needs)}.`,
    `Verdict: ${VERDICT_TEXT[r.verdict]}.`,
    'Findings:',
  ]
  p.findings.forEach((x, i) => lines.push(`F${i + 1} (${x.severity}): ${x.title}. ${x.detail}`.replaceAll('`', '')))
  if (r.fix) {
    lines.push('', 'Suggested changes:')
    for (const c of r.fix.changes) lines.push(`${c.field}: ${c.from} -> ${c.to}. ${c.why}`)
    lines.push(`With them, a good release: ${rolloutLine(r.fix.play.good, f.needs)}; a bad one: ${rolloutLine(r.fix.play.bad, f.needs)}.`)
  }
  lines.push(
    '',
    'In plain English, under 180 words:',
    '1. What happens to traffic during this rollout and during a bad one, citing findings as [F1], [F2].',
    '2. What the suggested changes do and what to check before applying them (for example the cluster version for the preStop sleep action, or the real readiness endpoint).',
    'Cite only findings that exist. Do not invent numbers. No headings, no bold.',
  )
  return lines.join('\n')
}

/** Findings the answer cites, split into ones that exist and ones that do not. */
export function citations(text: string, count: number): { known: number[]; unknown: number[] } {
  const seen = new Set<number>()
  for (const m of text.matchAll(/\bF(\d{1,3})\b/g)) seen.add(Number(m[1]))
  const all = [...seen].sort((a, b) => a - b)
  return { known: all.filter((n) => n >= 1 && n <= count), unknown: all.filter((n) => n < 1 || n > count) }
}
