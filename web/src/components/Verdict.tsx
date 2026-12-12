import { VERDICT_TEXT, secs, type Finding, type Report, type Severity } from '@surge/core'
import { Coded } from './Coded.tsx'

const VERDICT_LINE: Record<string, string> = {
  outage: 'Some rollouts leave no pod serving, or send all traffic to a broken version.',
  errors: 'Requests fail while pods start or stop, even when the release is good.',
  capacity: 'Fewer pods serve than traffic needs for part of the rollout.',
  stuck: 'A broken release stops halfway and stays there.',
  slow: 'Nothing fails, but the rollout takes a long time.',
  note: 'No failed requests and no capacity drop, for a good release or a bad one.',
  fine: 'No failed requests and no capacity drop, for a good release or a bad one.',
}

export const SEVERITY_LABEL: Record<Severity, string> = {
  outage: 'Outage',
  errors: 'Failed requests',
  capacity: 'Capacity',
  stuck: 'Stuck',
  slow: 'Slow',
  note: 'Note',
}
const PROBLEM: Severity[] = ['outage', 'errors', 'capacity']

export function VerdictBand({ report }: { report: Report }) {
  const p = report.current!
  const g = p.good
  // SIGKILL cuts requests in flight; that is not a whole second of refusals, but requests still fail.
  const killed = p.findings.some((f) => f.id === 'killed')
  const b = p.bad
  const needs = p.workload.facts.needs
  const problem = PROBLEM.includes(report.verdict as Severity) || report.verdict === 'stuck'
  const badEnd = b.done !== undefined ? 'goes live and fails every request' : `stops halfway, ${b.ticks.at(-1)!.serving} pods still serving`
  return (
    <section className={`verdict${problem ? ' is-problem' : ''}`} aria-labelledby="verdict-h">
      <div className="verdict-word">
        <h2 id="verdict-h">{VERDICT_TEXT[report.verdict]}</h2>
        <p>{VERDICT_LINE[report.verdict]}</p>
      </div>
      <dl className="verdict-cells">
        <div>
          <dt>Rollout takes</dt>
          <dd className={g.done !== undefined ? '' : 'is-red is-prose'}>{g.done !== undefined ? secs(g.done) : 'never finishes'}</dd>
        </div>
        <div>
          <dt>Lowest serving</dt>
          <dd className={g.minServing < needs ? 'is-red' : ''}>
            {g.minServing}, needs {needs}
          </dd>
        </div>
        <div>
          <dt>Requests fail for</dt>
          <dd className={g.errorSeconds ? 'is-red' : killed ? 'is-red is-prose' : 'is-prose'}>
            {g.errorSeconds ? `${secs(g.errorSeconds)}${killed ? ', plus each kill' : ''}` : killed ? 'whenever a pod is killed' : 'not at all'}
          </dd>
        </div>
        <div>
          <dt>A bad release</dt>
          <dd className={`is-prose${b.done !== undefined || b.ticks.at(-1)!.serving < needs ? ' is-red' : ''}`}>{badEnd}</dd>
        </div>
      </dl>
    </section>
  )
}

export function Findings({ report, highlight, onShow }: { report: Report; highlight: number | null; onShow: (f: Finding) => void }) {
  const list = report.current!.findings
  return (
    <section className="panel findings-panel" aria-labelledby="findings-h">
      <h2 id="findings-h" className="panel-title">
        Findings <span className="count">{list.length}</span>
      </h2>
      {list.length === 0 ? (
        <p className="empty">Nothing to report for either release.</p>
      ) : (
        <ol className="findings">
          {list.map((f, i) => (
            <li key={f.id} id={`finding-${i + 1}`} className={`finding${PROBLEM.includes(f.severity) ? ' is-problem' : ''}${highlight === i + 1 ? ' is-lit' : ''}`}>
              <div className="finding-head">
                <span className="finding-n mono">F{i + 1}</span>
                <span className={`sev sev-${f.severity}`}>{SEVERITY_LABEL[f.severity]}</span>
                <h3>
                  <Coded text={f.title} />
                </h3>
              </div>
              <p>
                <Coded text={f.detail} />
              </p>
              {f.fields.length > 0 && (
                <p className="finding-fields">
                  <span className="label">Fields</span>
                  {f.fields.map((x) => (
                    <code key={x} className="field-tag mono">
                      {x}
                    </code>
                  ))}
                </p>
              )}
              <p className="finding-fix">
                <span className="label">Fix</span> <Coded text={f.fix} />
              </p>
              {f.at.length > 0 && f.story !== 'both' && (
                <button type="button" className="link-btn" onClick={() => onShow(f)}>
                  Show on the {f.story === 'bad' ? 'bad release' : 'board'}
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
