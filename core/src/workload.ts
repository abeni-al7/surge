// Reads Deployments (and a PodDisruptionBudget or HorizontalPodAutoscaler for the same app)
// out of pasted YAML, keeping only the fields a rollout depends on.

import { parseAllDocuments } from 'yaml'

export const INPUT_LIMIT = 300_000
export const WORKLOAD_LIMIT = 20

export interface Probe {
  kind: 'http' | 'tcp' | 'grpc' | 'exec'
  /** Port or path, for the reader; never a command line. */
  target: string
  initialDelay: number
  period: number
  timeout: number
  success: number
  failure: number
}

export interface PreStop {
  kind: 'sleep' | 'exec' | 'http'
  /** Seconds it holds the pod, when Surge can tell (a sleep); otherwise 0. */
  seconds: number
  known: boolean
}

/** Facts YAML does not carry. Each has a default and a `surge/...` annotation. */
export interface Facts {
  /** Seconds from pod creation to the container running: scheduling and image pull. */
  boot: number
  /** Seconds from the container starting to the app answering. */
  warmup: number
  /** Seconds the app takes after SIGTERM to finish what it is doing and exit. */
  drain: number
  /** Seconds before a change in endpoints reaches every load balancer and kube-proxy. */
  lag: number
  /** Ready pods the traffic needs at peak. */
  needs: number
}

export type FactKey = keyof Facts

export interface Workload {
  name: string
  namespace: string
  replicas: number
  /** Whether replicas came from the manifest or was assumed (missing, or set by an HPA). */
  replicasFrom: 'spec' | 'hpa' | 'default'
  strategy: 'RollingUpdate' | 'Recreate'
  maxSurge: string
  maxUnavailable: string
  minReady: number
  progressDeadline: number
  grace: number
  container: string
  /** Image name and tag only: no registry host, no digest. */
  image: string
  port?: number
  readiness?: Probe
  startup?: Probe
  liveness?: Probe
  preStop?: PreStop
  pdb?: { minAvailable?: string; maxUnavailable?: string }
  hpa?: { min: number; max: number; cpu?: number }
  facts: Facts
  /** Which facts came from annotations rather than defaults. */
  given: FactKey[]
}

export interface Problem {
  line: number
  message: string
}

export interface Parsed {
  workloads: Workload[]
  problems: Problem[]
}

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {})
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : undefined)
const num = (v: unknown, fallback: number): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : NaN
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

const PROBE_DEFAULTS = { initialDelay: 0, period: 10, timeout: 1, success: 1, failure: 3 }

function probe(v: unknown): Probe | undefined {
  const p = obj(v)
  if (!Object.keys(p).length) return undefined
  const http = obj(p.httpGet)
  const tcp = obj(p.tcpSocket)
  const kind: Probe['kind'] = Object.keys(http).length ? 'http' : Object.keys(tcp).length ? 'tcp' : p.grpc ? 'grpc' : 'exec'
  const target = kind === 'http' ? `${str(http.path) ?? '/'} on ${str(http.port) ?? '?'}` : kind === 'tcp' ? `port ${str(tcp.port) ?? '?'}` : kind === 'grpc' ? `port ${str(obj(p.grpc).port) ?? '?'}` : 'a command'
  return {
    kind,
    target,
    initialDelay: num(p.initialDelaySeconds, PROBE_DEFAULTS.initialDelay),
    period: Math.max(1, num(p.periodSeconds, PROBE_DEFAULTS.period)),
    timeout: Math.max(1, num(p.timeoutSeconds, PROBE_DEFAULTS.timeout)),
    success: Math.max(1, num(p.successThreshold, PROBE_DEFAULTS.success)),
    failure: Math.max(1, num(p.failureThreshold, PROBE_DEFAULTS.failure)),
  }
}

/** `sleep 10`, `["sleep", "10"]`, `sh -c "sleep 10 && ..."` and the native sleep action. */
function preStop(v: unknown): PreStop | undefined {
  const h = obj(obj(v).preStop)
  if (!Object.keys(h).length) return undefined
  const sleep = obj(h.sleep)
  if (Object.keys(sleep).length) return { kind: 'sleep', seconds: num(sleep.seconds, 0), known: true }
  if (Object.keys(obj(h.httpGet)).length) return { kind: 'http', seconds: 0, known: false }
  const cmd = arr(obj(h.exec).command).map((x) => str(x) ?? '').join(' ')
  const m = /(?:^|[\s;&|"'])sleep\s+(\d+(?:\.\d+)?)s?\b/.exec(cmd)
  return m ? { kind: 'exec', seconds: Number(m[1]), known: true } : { kind: 'exec', seconds: 0, known: false }
}

function imageName(image: string): string {
  const noDigest = image.split('@')[0]!
  const last = noDigest.split('/').pop() ?? noDigest
  return last.slice(0, 80)
}

function intOrPercent(v: unknown, fallback: string): string {
  const s = str(v)?.trim()
  return s && /^\d+%?$/.test(s) ? s : fallback
}

const FACT_KEYS: FactKey[] = ['boot', 'warmup', 'drain', 'lag', 'needs']

export function defaultNeeds(replicas: number, cpu?: number): number {
  // Peak load fills pods to the autoscaler's target, or two thirds when there is none.
  const share = cpu && cpu > 0 && cpu <= 100 ? cpu / 100 : 2 / 3
  return Math.max(1, Math.min(replicas, Math.ceil(replicas * share)))
}

function lineOf(text: string, offset: number): number {
  return text.slice(0, offset).split('\n').length
}

export function parseWorkloads(text: string): Parsed {
  const problems: Problem[] = []
  if (text.length > INPUT_LIMIT) return { workloads: [], problems: [{ line: 1, message: `The input is over ${INPUT_LIMIT / 1000} kB` }] }
  const docs = parseAllDocuments(text, { uniqueKeys: false })
  const deployments: { d: Obj; line: number }[] = []
  const pdbs: Obj[] = []
  const hpas: Obj[] = []
  for (const doc of Array.isArray(docs) ? docs : [docs]) {
    const line = lineOf(text, doc.range?.[0] ?? 0)
    if (doc.errors.length) {
      problems.push({ line: doc.errors[0]!.linePos?.[0]?.line ?? line, message: doc.errors[0]!.message.split('\n')[0]!.slice(0, 160) })
      continue
    }
    const root = obj(doc.toJS({ maxAliasCount: 50 }))
    // kubectl get -o yaml wraps several objects in a List.
    const items = root.kind === 'List' ? arr(root.items).map(obj) : [root]
    for (const it of items) {
      if (it.kind === 'Deployment') deployments.push({ d: it, line })
      else if (it.kind === 'PodDisruptionBudget') pdbs.push(it)
      else if (it.kind === 'HorizontalPodAutoscaler') hpas.push(it)
    }
  }
  if (deployments.length > WORKLOAD_LIMIT) problems.push({ line: 1, message: `Only the first ${WORKLOAD_LIMIT} Deployments are read` })

  const workloads: Workload[] = []
  for (const { d, line } of deployments.slice(0, WORKLOAD_LIMIT)) {
    const meta = obj(d.metadata)
    const spec = obj(d.spec)
    const tmpl = obj(obj(spec.template).spec)
    const containers = arr(tmpl.containers).map(obj)
    const c = containers[0]
    if (!c) {
      problems.push({ line, message: `Deployment ${str(meta.name) ?? ''} has no containers` })
      continue
    }
    const name = (str(meta.name) ?? `deployment-${workloads.length + 1}`).slice(0, 80)
    const namespace = (str(meta.namespace) ?? 'default').slice(0, 63)
    const labels = obj(obj(obj(spec.template).metadata).labels)
    const matches = (o: Obj) => {
      const sel = obj(obj(obj(o.spec).selector).matchLabels)
      return Object.keys(sel).length > 0 && Object.entries(sel).every(([k, v]) => labels[k] === v)
    }
    const targets = (o: Obj) => obj(obj(o.spec).scaleTargetRef).name === name
    const pdbDoc = pdbs.find(matches)
    const hpaDoc = hpas.find(targets)
    const hpa = hpaDoc ? hpaInfo(hpaDoc) : undefined
    const strategy = obj(spec.strategy)
    const rolling = obj(strategy.rollingUpdate)
    const replicasGiven = spec.replicas !== undefined
    const replicas = Math.min(500, Math.max(1, Math.round(num(spec.replicas, hpa?.min ?? 1))))
    const annotations = obj(meta.annotations)
    const ports = arr(c.ports).map(obj)
    const facts: Facts = { boot: 8, warmup: 12, drain: 5, lag: 5, needs: defaultNeeds(replicas, hpa?.cpu) }
    const given: FactKey[] = []
    for (const k of FACT_KEYS) {
      const raw = annotations[`surge/${k}`]
      if (raw === undefined) continue
      const v = parseSeconds(str(raw) ?? '')
      if (v === undefined) problems.push({ line, message: `surge/${k} should be a number of ${k === 'needs' ? 'pods' : 'seconds'}` })
      else {
        facts[k] = k === 'needs' ? Math.max(1, Math.round(v)) : Math.min(3600, v)
        given.push(k)
      }
    }
    workloads.push({
      name,
      namespace,
      replicas,
      replicasFrom: hpa ? 'hpa' : replicasGiven ? 'spec' : 'default',
      strategy: strategy.type === 'Recreate' ? 'Recreate' : 'RollingUpdate',
      maxSurge: intOrPercent(rolling.maxSurge, '25%'),
      maxUnavailable: intOrPercent(rolling.maxUnavailable, '25%'),
      minReady: num(spec.minReadySeconds, 0),
      progressDeadline: num(spec.progressDeadlineSeconds, 600),
      grace: num(tmpl.terminationGracePeriodSeconds, 30),
      container: (str(c.name) ?? 'app').slice(0, 63),
      image: imageName(str(c.image) ?? '?'),
      port: ports.length ? num(ports[0]!.containerPort, 0) || undefined : undefined,
      readiness: probe(c.readinessProbe),
      startup: probe(c.startupProbe),
      liveness: probe(c.livenessProbe),
      preStop: preStop(c.lifecycle),
      pdb: pdbDoc ? { minAvailable: str(obj(pdbDoc.spec).minAvailable), maxUnavailable: str(obj(pdbDoc.spec).maxUnavailable) } : undefined,
      hpa,
      facts,
      given,
    })
  }
  if (!workloads.length && !problems.length && text.trim()) problems.push({ line: 1, message: 'No Deployment found. Paste a manifest with kind: Deployment' })
  return { workloads, problems }
}

function hpaInfo(h: Obj): Workload['hpa'] {
  const spec = obj(h.spec)
  const min = Math.max(1, Math.round(num(spec.minReplicas, 1)))
  const max = Math.max(min, Math.round(num(spec.maxReplicas, min)))
  let cpu: number | undefined
  for (const m of arr(spec.metrics).map(obj)) {
    const r = obj(m.resource)
    if (r.name === 'cpu') cpu = num(obj(r.target).averageUtilization, NaN)
  }
  if (cpu === undefined && spec.targetCPUUtilizationPercentage !== undefined) cpu = num(spec.targetCPUUtilizationPercentage, NaN)
  return { min, max, cpu: Number.isFinite(cpu) ? cpu : undefined }
}

/** "12", "12s", "1m", "1m30s". */
export function parseSeconds(s: string): number | undefined {
  const t = s.trim()
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t)
  const m = /^(?:(\d+)m)?(?:(\d+)s)?$/.exec(t)
  if (!m || (!m[1] && !m[2])) return undefined
  return Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0)
}
