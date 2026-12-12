import type { Report, Verdict } from './report.ts'
import type { Rollout } from './sim.ts'
import { plural, secs } from './format.ts'

export const VERDICT_TEXT: Record<Verdict, string> = {
  outage: 'This rollout can take the service down',
  errors: 'Requests fail during every rollout',
  capacity: 'Capacity drops below what traffic needs',
  stuck: 'A bad release gets stuck halfway',
  slow: 'Rolls safely, but slowly',
  note: 'Rolls cleanly',
  fine: 'Rolls cleanly',
}

const plain = (s: string) => s.replaceAll('`', '')

export function rolloutLine(r: Rollout, needs: number): string {
  const end = r.done !== undefined ? `done in ${secs(r.done)}` : r.failedAt !== undefined ? `stuck, reported failed at ${secs(r.failedAt)}` : `not finished after ${secs(r.end)}`
  return `${end}; lowest ${plural(r.minServing, 'pod')} serving (needs ${needs}); ${r.errorSeconds ? `requests fail in ${secs(r.errorSeconds)}` : 'no failed requests'}`
}

export function textReport(r: Report, markdown = false): string {
  const p = r.current
  if (!p) return r.parsed.problems.map((x) => `line ${x.line}: ${x.message}`).join('\n') || 'No Deployment found.'
  const w = p.workload
  const out: string[] = []
  const h = (s: string) => out.push(markdown ? `### ${s}` : s)
  h(`${w.namespace}/${w.name}: ${VERDICT_TEXT[r.verdict]}`)
  out.push(`${plural(w.replicas, 'replica')}, ${w.strategy}${w.strategy === 'RollingUpdate' ? ` (maxSurge ${w.maxSurge} = ${p.good.surge}, maxUnavailable ${w.maxUnavailable} = ${p.good.unavailable})` : ''}`)
  out.push(`Good release: ${rolloutLine(p.good, w.facts.needs)}`, `Bad release: ${rolloutLine(p.bad, w.facts.needs)}`, '')
  for (const f of p.findings) {
    const t = markdown ? f : { ...f, title: plain(f.title), detail: plain(f.detail), fix: plain(f.fix) }
    out.push(markdown ? `- **${t.title}** (${f.severity}). ${t.detail} Fix: ${t.fix}` : `[${f.severity}] ${t.title}\n  ${t.detail}\n  Fix: ${t.fix}`)
  }
  if (r.fix) {
    out.push('', markdown ? '**Suggested patch**' : 'Suggested patch:', markdown ? '```yaml\n' + r.fix.patch + '```' : r.fix.patch)
    out.push(`With it: good release ${rolloutLine(r.fix.play.good, w.facts.needs)}; bad release ${rolloutLine(r.fix.play.bad, w.facts.needs)}`)
  }
  return out.join('\n')
}
