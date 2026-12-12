import { Fragment } from 'react'
import { Check, Copy, Play as PlayIcon } from 'lucide-react'
import { secs, type Play, type Report } from '@surge/core'
import { useCopied } from './useCopied.ts'

export function FixPanel({ report, onReplay }: { report: Report; onReplay: () => void }) {
  const { copied, copy } = useCopied()
  const fix = report.fix
  const now = report.current!
  if (!fix) {
    return (
      <section className="panel fix" aria-labelledby="fix-h">
        <h2 id="fix-h" className="panel-title">
          Suggested fields
        </h2>
        <p className="empty">Nothing to change: this Deployment keeps capacity and drops no requests in either release.</p>
      </section>
    )
  }
  const rows: [string, (x: Play) => string, (a: Play, b: Play) => boolean][] = [
    ['Good release takes', (x) => (x.good.done !== undefined ? secs(x.good.done) : 'never finishes'), (a, b) => a.good.done === undefined && b.good.done !== undefined],
    ['Lowest serving (good release)', (x) => String(x.good.minServing), (a, b) => b.good.minServing > a.good.minServing],
    ['Seconds under what traffic needs', (x) => String(x.good.under), (a, b) => b.good.under < a.good.under],
    ['Seconds with failed requests', (x) => String(x.good.errorSeconds), (a, b) => b.good.errorSeconds < a.good.errorSeconds],
    ['A bad release leaves serving', (x) => (x.bad.done !== undefined ? 'broken pods only' : String(x.bad.ticks.at(-1)!.serving)), (a, b) => a.bad.done !== undefined && b.bad.done === undefined],
  ]
  return (
    <section className="panel fix" aria-labelledby="fix-h">
      <h2 id="fix-h" className="panel-title">
        Suggested fields
      </h2>
      <p className="fix-lead">Only rollout fields change. Both releases are replayed with them; the board shows them under Suggested.</p>
      <div className="table-scroll">
        <table className="data change-table">
          <thead>
            <tr>
              <th scope="col">Field</th>
              <th scope="col">Now</th>
              <th scope="col">Suggested</th>
              <th scope="col">Why</th>
            </tr>
          </thead>
          <tbody>
            {fix.changes.map((c) => (
              <tr key={c.field}>
                <td className="mono field">
                  {c.field.split('.').map((part, i) => (
                    <Fragment key={i}>
                      {i > 0 && (
                        <>
                          .<wbr />
                        </>
                      )}
                      {part}
                    </Fragment>
                  ))}
                </td>
                <td className="mono val">
                  {c.from}
                  <span className="change-arrow" aria-hidden="true">
                    {' '}→
                  </span>
                </td>
                <td className="mono val is-blue">{c.to}</td>
                <td className="why">{c.why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="patch">
        <div className="patch-head">
          <span>
            Patch for <code className="mono">kubectl patch deployment {now.workload.name} --patch-file patch.yaml</code>
          </span>
        </div>
        <pre className="mono">{fix.patch}</pre>
      </div>
      {fix.check.length > 0 && (
        <ul className="check-list">
          {fix.check.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      )}
      <p className="hint">The preStop sleep action needs Kubernetes 1.30 or newer; on older clusters use an exec hook that runs sleep.</p>
      <div className="btn-row">
        <button type="button" className="btn btn-ink" onClick={() => copy(fix.patch)}>
          {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} {copied ? 'Copied' : 'Copy the patch'}
        </button>
        <button type="button" className="btn btn-line" onClick={onReplay}>
          <PlayIcon size={16} aria-hidden="true" /> Show the rollout with these
        </button>
      </div>
      <table className="data compare">
        <caption>The same two releases, before and after</caption>
        <thead>
          <tr>
            <th scope="col" />
            <th scope="col" className="num">
              Yours
            </th>
            <th scope="col" className="num">
              Suggested
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, f, better]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td className="num mono">{f(now)}</td>
              <td className={`num mono${better(now, fix.play) ? ' is-blue is-strong' : ''}`}>{f(fix.play)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
