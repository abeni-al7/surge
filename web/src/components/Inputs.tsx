import { secs, type FactKey, type Parsed, type Workload } from '@surge/core'

export function Manifest({ text, parsed, onText }: { text: string; parsed: Parsed; onText: (v: string) => void }) {
  const n = parsed.workloads.length
  return (
    <section className="panel manifest" aria-labelledby="manifest-h">
      <h2 id="manifest-h" className="panel-title">
        Manifest
      </h2>
      <label className="field-label" htmlFor="manifest-input">
        Deployment YAML, Helm output or kubectl get -o yaml
      </label>
      <textarea
        id="manifest-input"
        className="code-input"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        value={text}
        onChange={(e) => onText(e.target.value)}
        placeholder={'apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: web\nspec:\n  replicas: 4\n  ...'}
        aria-describedby="manifest-hint"
      />
      <p id="manifest-hint" className="hint">
        {n ? `Read ${n === 1 ? 'one Deployment' : `${n} Deployments`}. ` : ''}Surge reads the rollout fields and ignores the rest. The manifest stays in this tab.
      </p>
      {parsed.problems.length > 0 && (
        <ul className="problems" aria-label="Problems reading the manifest">
          {parsed.problems.map((p, i) => (
            <li key={i}>
              <span className="mono">line {p.line}</span> {p.message}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

const FACTS: { key: FactKey; label: string; unit: string; hint: string }[] = [
  { key: 'boot', label: 'Schedule and pull', unit: 's', hint: 'From pod creation to the container running' },
  { key: 'warmup', label: 'App starts answering', unit: 's', hint: 'From container start to the first good response' },
  { key: 'drain', label: 'Drain after SIGTERM', unit: 's', hint: 'Time the app takes to finish its requests and exit' },
  { key: 'lag', label: 'Load balancers notice', unit: 's', hint: 'Time for an endpoint change to reach every load balancer and kube-proxy' },
  { key: 'needs', label: 'Pods traffic needs', unit: 'pods', hint: 'Ready pods peak traffic needs' },
]

export function Facts({ w, typed, onFact }: { w: Workload; typed: Partial<Record<FactKey, number>>; onFact: (k: FactKey, v: number | null) => void }) {
  return (
    <section className="panel facts" aria-labelledby="facts-h">
      <h2 id="facts-h" className="panel-title">
        Facts the YAML does not hold
      </h2>
      <div className="fact-grid">
        {FACTS.map((f) => {
          const from = typed[f.key] !== undefined ? 'typed' : w.given.includes(f.key) ? 'annotation' : 'assumed'
          return (
            <div key={f.key} className="fact">
              <label htmlFor={`fact-${f.key}`}>
                {f.label}
                <span className="fact-hint">{f.hint}</span>
              </label>
              <span className="fact-input">
                <input
                  id={`fact-${f.key}`}
                  type="number"
                  min={f.key === 'needs' ? 1 : 0}
                  max={f.key === 'needs' ? w.replicas : 3600}
                  inputMode="numeric"
                  className="mono"
                  value={typed[f.key] ?? w.facts[f.key]}
                  onChange={(e) => onFact(f.key, e.target.value === '' ? null : Number(e.target.value))}
                />
                <span className="unit">{f.unit}</span>
              </span>
              <span className={`fact-from is-${from}`}>{from}</span>
            </div>
          )
        })}
      </div>
      <p className="hint">
        Assumed values are typical, not yours. Set them here or as <code className="mono">surge/warmup</code> style annotations so they travel with the manifest.
      </p>
    </section>
  )
}

export function Summary({ w, surge, unavailable }: { w: Workload; surge: number; unavailable: number }) {
  const probe = (p?: { kind: string; target: string; initialDelay: number; period: number; failure: number }) =>
    p ? `${p.kind === 'http' ? 'HTTP' : p.kind === 'tcp' ? 'TCP' : p.kind === 'grpc' ? 'gRPC' : 'command'} ${p.kind === 'exec' ? '' : p.target}, every ${p.period} s, ${p.failure} tries${p.initialDelay ? `, after ${p.initialDelay} s` : ''}` : 'none'
  const rows: [string, string, boolean?][] = [
    ['Replicas', `${w.replicas}${w.replicasFrom === 'hpa' ? ' (autoscaler minimum)' : w.replicasFrom === 'default' ? ' (not set, so 1)' : ''}`],
    ['Strategy', w.strategy === 'Recreate' ? 'Recreate' : `RollingUpdate: maxSurge ${w.maxSurge} = ${surge}, maxUnavailable ${w.maxUnavailable} = ${unavailable}`, w.strategy === 'Recreate'],
    ['minReadySeconds', String(w.minReady)],
    ['Readiness probe', probe(w.readiness), !w.readiness],
    ['Liveness probe', probe(w.liveness)],
    ['Startup probe', probe(w.startup)],
    ['preStop', w.preStop ? (w.preStop.known ? `waits ${secs(w.preStop.seconds)}` : `${w.preStop.kind}, length unknown`) : 'none', !w.preStop],
    ['Grace period', secs(w.grace)],
    ['Progress deadline', secs(w.progressDeadline)],
  ]
  return (
    <section className="panel summary" aria-labelledby="summary-h">
      <h2 id="summary-h" className="panel-title">
        {w.namespace}/{w.name}
      </h2>
      <dl className="summary-list">
        {rows.map(([k, v, warn]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd className={`mono${warn ? ' is-red' : ''}`}>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
