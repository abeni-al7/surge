import { describe, expect, it } from 'vitest'
import { EXAMPLES, analyze, budgets, checkShared, parseSeconds, parseWorkloads, replay, simulate, toManifest, toShared } from '../src/index.ts'

const ex = (id: string) => EXAMPLES.find((e) => e.id === id)!.text
const deployment = (extra = '', container = '') => `apiVersion: apps/v1
kind: Deployment
metadata: { name: web }
spec:
  replicas: 4
${extra}
  template:
    spec:
      containers:
        - name: web
          image: ghcr.io/acme/web:1.0@sha256:abc
          ports: [{ containerPort: 8080 }]
${container}`

describe('reading', () => {
  it('keeps only rollout fields and reduces the image to name and tag', () => {
    const w = parseWorkloads(deployment())
    expect(w.problems).toEqual([])
    expect(w.workloads[0]).toMatchObject({ name: 'web', replicas: 4, maxSurge: '25%', maxUnavailable: '25%', grace: 30, progressDeadline: 600, image: 'web:1.0', port: 8080 })
  })

  it('reads preStop sleeps in their usual spellings', () => {
    const hook = (h: string) => parseWorkloads(deployment('', `          lifecycle:\n            preStop:\n${h}`)).workloads[0]!.preStop
    expect(hook('              sleep: { seconds: 9 }\n')).toEqual({ kind: 'sleep', seconds: 9, known: true })
    expect(hook('              exec: { command: ["sh", "-c", "sleep 12 && nginx -s quit"] }\n')).toEqual({ kind: 'exec', seconds: 12, known: true })
    expect(hook('              exec: { command: ["/app/drain"] }\n')).toEqual({ kind: 'exec', seconds: 0, known: false })
  })

  it('takes replicas and the load target from an autoscaler', () => {
    const w = parseWorkloads(ex('tidy')).workloads[0]!
    expect(w).toMatchObject({ replicas: 6, replicasFrom: 'hpa', hpa: { min: 6, max: 20, cpu: 70 } })
    expect(w.facts.needs).toBe(5)
    expect(w.pdb).toEqual({ maxUnavailable: '1', minAvailable: undefined })
  })

  it('reads facts from annotations and durations', () => {
    expect(parseSeconds('1m30s')).toBe(90)
    expect(parseSeconds('12')).toBe(12)
    expect(parseSeconds('soon')).toBeUndefined()
    const w = parseWorkloads(ex('slow-jvm')).workloads[0]!
    expect(w.facts).toMatchObject({ warmup: 70, drain: 20 })
    expect(w.given).toEqual(['warmup', 'drain'])
  })

  it('says why nothing was read', () => {
    expect(parseWorkloads('kind: Service\n').problems[0]!.message).toMatch(/No Deployment/)
    expect(parseWorkloads('a: [1,\n').problems.length).toBe(1)
  })
})

describe('budgets', () => {
  it('rounds surge up and unavailable down, and never both to zero', () => {
    expect(budgets(4, '25%', '25%')).toEqual({ surge: 1, unavailable: 1 })
    expect(budgets(3, '25%', '25%')).toEqual({ surge: 1, unavailable: 0 })
    expect(budgets(10, '0', '0')).toEqual({ surge: 0, unavailable: 1 })
    expect(budgets(2, '0', '1')).toEqual({ surge: 0, unavailable: 1 })
  })
})

describe('the rollout', () => {
  it('never runs more than replicas + maxSurge pods that are not terminating', () => {
    const w = parseWorkloads(deployment('  minReadySeconds: 7', '          readinessProbe: { tcpSocket: { port: 8080 }, periodSeconds: 2 }\n')).workloads[0]!
    const r = simulate(w, 'good')
    for (let t = 0; t <= r.end; t++) {
      const live = r.pods.filter((p) => p.created <= t && (p.deleted === undefined || p.deleted > t))
      expect(live.length).toBeLessThanOrEqual(5)
    }
    expect(r.done).toBeGreaterThan(0)
    expect(r.pods.filter((p) => p.version === 'new')).toHaveLength(4)
  })

  it('fails requests when a pod stops before the load balancers hear', () => {
    const w = parseWorkloads(deployment('', '          readinessProbe: { tcpSocket: { port: 8080 } }\n')).workloads[0]!
    const r = simulate(w, 'good')
    const stops = r.trouble.filter((x) => x.kind === 'refused-stop')
    expect(stops).toHaveLength(4)
    expect(stops[0]!.to - stops[0]!.from).toBe(5)
  })

  it('stalls a bad release with maxUnavailable pods gone and reports it after the deadline', () => {
    const w = parseWorkloads(deployment('', '          readinessProbe: { tcpSocket: { port: 8080 } }\n')).workloads[0]!
    const r = simulate(w, 'bad')
    expect(r.done).toBeUndefined()
    expect(r.failedAt).toBeGreaterThanOrEqual(600)
    expect(r.ticks.at(-1)!.serving).toBe(3)
  })

  it('lets a broken version go live without a readiness probe', () => {
    const r = analyze({ text: ex('checkout-api') })
    expect(r.verdict).toBe('outage')
    expect(r.current!.bad.done).toBeDefined()
    expect(r.current!.findings[0]!.id).toBe('broken-goes-live')
  })

  it('restarts a slow start forever when liveness gives up first', () => {
    const r = analyze({ text: ex('slow-jvm') })
    expect(r.current!.good.done).toBeUndefined()
    expect(r.current!.findings.map((f) => f.id)).toEqual(expect.arrayContaining(['restarts', 'killed']))
  })
})

describe('the suggestion', () => {
  it('fixes every example and keeps capacity in both stories', () => {
    for (const e of EXAMPLES) {
      const r = analyze({ text: e.text })
      const after = r.fix?.play ?? r.current!
      expect(after.good.done, e.id).toBeDefined()
      expect(after.good.errorSeconds, e.id).toBe(0)
      expect(after.good.under, e.id).toBe(0)
      expect(after.bad.ticks.at(-1)!.serving, e.id).toBeGreaterThanOrEqual(after.workload.facts.needs)
    }
  })

  it('leaves a clean Deployment alone', () => {
    const r = analyze({ text: ex('tidy') })
    expect(r.verdict).toBe('fine')
    expect(r.fix).toBeUndefined()
  })

  it('writes a patch kubectl can apply', () => {
    const r = analyze({ text: ex('two-replicas') })
    expect(r.fix!.patch).toContain('maxUnavailable: 0')
    expect(r.fix!.patch).toContain('preStop:')
    expect(r.fix!.patch).not.toMatch(/note:/)
  })
})

describe('sharing', () => {
  it('keeps no env, secrets, commands or registry host, and replays the same verdict', () => {
    for (const e of EXAMPLES) {
      const r = analyze({ text: e.text })
      const c = checkShared(JSON.parse(JSON.stringify(toShared(r, e.title))))
      expect(c.text).not.toMatch(/DATABASE_URL|secretKeyRef|registry\.example|sha256|sleep 15|cat \/tmp/)
      expect(replay(c).verdict, e.id).toBe(r.verdict)
    }
  })

  it('refuses documents that carry more than rollout fields', () => {
    const r = analyze({ text: ex('checkout-api') })
    const c = toShared(r, '')
    expect(() => checkShared({ ...c, text: c.text + '          env:\n            - name: A\n' })).toThrow(/more than rollout/)
    expect(() => checkShared({ ...c, facts: { ...c.facts, lag: -1 } })).toThrow(/lag/)
    expect(toManifest(r.current!.workload)).toContain('image: checkout-api:2.14.0')
  })
})
