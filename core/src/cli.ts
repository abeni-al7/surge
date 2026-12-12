#!/usr/bin/env node
// surge check <file|-> [--deployment NAME] [--needs N] [--format text|markdown|json] [--fail-on outage|errors|capacity|stuck|slow]

import { readFileSync } from 'node:fs'
import { analyze } from './report.ts'
import { SEVERITY_ORDER, type Severity } from './findings.ts'
import { textReport } from './text.ts'

function usage(code: number): never {
  process.stderr.write('usage: surge check <file|-> [--deployment NAME] [--needs N] [--warmup S] [--drain S] [--lag S] [--format text|markdown|json] [--fail-on outage|errors|capacity|stuck|slow]\n')
  process.exit(code)
}

const args = process.argv.slice(2)
if (args[0] !== 'check' || !args[1]) usage(2)
const opt = (name: string) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}
const n = (name: string) => (opt(name) === undefined ? undefined : Number(opt(name)))
const failOn = (opt('--fail-on') ?? 'errors') as Severity
if (!SEVERITY_ORDER.includes(failOn)) usage(2)
const format = opt('--format') ?? 'text'

const text = readFileSync(args[1] === '-' ? 0 : args[1], 'utf8')
const first = analyze({ text })
const name = opt('--deployment')
const pick = name ? first.parsed.workloads.findIndex((w) => w.name === name) : 0
if (pick < 0) {
  process.stderr.write(`no Deployment named ${name}\n`)
  process.exit(2)
}
const r = analyze({ text, pick, facts: { needs: n('--needs'), warmup: n('--warmup'), drain: n('--drain'), lag: n('--lag'), boot: n('--boot') } })
if (format === 'json') {
  const p = r.current
  const brief = (x: NonNullable<typeof p>['good']) => ({ done: x.done, failedAt: x.failedAt, minServing: x.minServing, underSeconds: x.under, errorSeconds: x.errorSeconds })
  process.stdout.write(JSON.stringify({ verdict: r.verdict, good: p && brief(p.good), bad: p && brief(p.bad), findings: p?.findings ?? [], patch: r.fix?.patch }, null, 2) + '\n')
} else {
  process.stdout.write(textReport(r, format === 'markdown') + '\n')
}
const worst = SEVERITY_ORDER.indexOf(failOn)
const bad = r.parsed.problems.length > 0 && !r.current
process.exit(bad || (r.current?.findings ?? []).some((f) => f.severity !== 'note' && SEVERITY_ORDER.indexOf(f.severity) <= worst) ? 1 : 0)
