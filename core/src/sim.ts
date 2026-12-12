// Plays a rollout second by second: the Deployment controller's scaling decisions, each new pod
// through start, probes and readiness, each old pod through endpoint removal, preStop, SIGTERM and
// the grace period, and where requests go meanwhile.

import { budgets } from './budget.ts'
import type { Probe, Workload } from './workload.ts'

export type Story = 'good' | 'bad'

export interface PodTrace {
  id: number
  version: 'old' | 'new'
  created: number
  /** Container started (new pods). */
  started?: number
  /** The app answers requests. Never, in the bad story. */
  answers?: number
  /** Restarts by a failing startup or liveness probe. */
  restarts: number[]
  ready?: number
  available?: number
  /** Load balancers start sending it requests. */
  listed?: number
  deleted?: number
  /** Load balancers stop sending it requests. */
  unlisted?: number
  sigterm?: number
  /** The app finished its last request and exited, or was killed. */
  gone?: number
  killed?: boolean
}

export interface Tick {
  t: number
  /** Pods answering requests and listed in endpoints. */
  serving: number
  /** Pods listed in endpoints that refuse or never answer. */
  failing: number
  old: number
  new: number
  /** Pods that exist, terminating ones included. */
  total: number
}

export interface Trouble {
  /** What goes wrong in this window. */
  kind: 'refused-start' | 'refused-stop' | 'killed' | 'broken'
  pod: number
  from: number
  to: number
}

export interface Rollout {
  story: Story
  pods: PodTrace[]
  ticks: Tick[]
  trouble: Trouble[]
  /** All new pods available and every old pod gone. */
  done?: number
  /** progressDeadlineSeconds ran out without progress. */
  failedAt?: number
  /** Ready pods serving, at the lowest point. */
  minServing: number
  minAt: number
  /** Seconds with fewer pods serving than the traffic needs. */
  under: number
  /** Seconds in which some requests fail. */
  errorSeconds: number
  /** Worst share of requests failing at once. */
  peakShare: number
  /** Failing share summed over time: equal to this many seconds of total outage. */
  lost: number
  surge: number
  unavailable: number
  end: number
}

export const SIM_LIMIT = 3600
const BACKOFF = [10, 20, 40, 80, 160, 300]

interface Timing {
  started: number
  answers?: number
  restarts: number[]
  ready?: number
}

/** When a probe that starts at `from` first succeeds, if the app answers from `answers`. */
function firstPass(p: Probe, started: number, from: number, answers: number | undefined): number | undefined {
  if (answers === undefined) return undefined
  const first = Math.max(started + p.initialDelay, from)
  const k = Math.max(0, Math.ceil((answers - first) / p.period))
  return first + (k + p.success - 1) * p.period
}

/** When a probe that only fails kills the container: failureThreshold consecutive failures. */
function killTime(p: Probe, started: number, from: number): number {
  return Math.max(started + p.initialDelay, from) + (p.failure - 1) * p.period + p.timeout
}

/** A new pod's container life: restarts while the app is too slow for its startup or liveness probe. */
function newPodTiming(w: Workload, created: number, broken: boolean): Timing {
  const restarts: number[] = []
  let started = created + w.facts.boot
  const first = started
  // Without a readiness probe (and no startup probe holding it back) Kubernetes marks the pod ready
  // as soon as its container runs; between restarts it stays listed and its requests fail.
  const readyAtStart = !w.readiness && !w.startup
  for (let attempt = 0; attempt <= BACKOFF.length && started < SIM_LIMIT; attempt++) {
    const answers = broken ? undefined : started + w.facts.warmup
    // The startup probe gates the other two; without it, liveness runs from the start.
    let liveFrom = started
    if (w.startup) {
      const pass = firstPass({ ...w.startup, success: 1 }, started, started, answers)
      const kill = killTime(w.startup, started, started)
      if (pass === undefined || pass >= kill) {
        restarts.push(kill)
        started = kill + BACKOFF[Math.min(attempt, BACKOFF.length - 1)]!
        continue
      }
      liveFrom = pass
    }
    if (w.liveness) {
      const kill = killTime(w.liveness, started, liveFrom)
      const pass = firstPass({ ...w.liveness, success: 1 }, started, liveFrom, answers)
      if (pass === undefined || pass >= kill) {
        restarts.push(kill)
        if (readyAtStart) return { started: first, restarts, ready: first }
        started = kill + BACKOFF[Math.min(attempt, BACKOFF.length - 1)]!
        continue
      }
    }
    if (!w.readiness) return { started, answers, restarts, ready: liveFrom }
    return { started, answers, restarts, ready: firstPass(w.readiness, started, liveFrom, answers) }
  }
  return readyAtStart ? { started: first, restarts, ready: first } : { started, restarts }
}

export function simulate(w: Workload, story: Story): Rollout {
  const { surge, unavailable } = budgets(w.replicas, w.maxSurge, w.maxUnavailable)
  const R = w.replicas
  const f = w.facts
  const pods: PodTrace[] = []
  for (let i = 0; i < R; i++) pods.push({ id: i, version: 'old', created: -3600, ready: -3600, available: -3600, listed: -3600, restarts: [] })
  let nextId = R
  let lastProgress = 0
  let failedAt: number | undefined
  let done: number | undefined
  let recreateReleased = false

  const alive = (p: PodTrace, t: number) => p.deleted === undefined || p.deleted > t
  const isAvailable = (p: PodTrace, t: number) => alive(p, t) && p.available !== undefined && p.available <= t
  const create = (t: number) => {
    const timing = newPodTiming(w, t, story === 'bad')
    const ready = timing.ready
    pods.push({
      id: nextId++,
      version: 'new',
      created: t,
      started: timing.started,
      answers: timing.answers,
      restarts: timing.restarts,
      ready,
      available: ready === undefined ? undefined : ready + w.minReady,
      listed: ready === undefined ? undefined : ready + f.lag,
    })
  }
  const remove = (p: PodTrace, t: number) => {
    p.deleted = t
    // Endpoint removal and the kubelet's shutdown start together; the load balancers hear later.
    p.unlisted = p.listed !== undefined && p.listed <= t + f.lag ? t + f.lag : t
    if (p.listed !== undefined && p.listed > p.unlisted) p.listed = undefined
    const hold = w.preStop?.seconds ?? 0
    const extra = hold >= w.grace ? 2 : 0
    p.sigterm = t + Math.min(hold, w.grace)
    const killAt = t + w.grace + extra
    const exits = p.sigterm + f.drain
    p.gone = Math.min(exits, killAt)
    p.killed = exits > killAt && p.answers !== undefined
  }

  let t = 0
  for (; t <= SIM_LIMIT; t++) {
    const olds = pods.filter((p) => p.version === 'old' && alive(p, t))
    const news = pods.filter((p) => p.version === 'new' && alive(p, t))
    const newAvailable = news.filter((p) => isAvailable(p, t)).length
    if (pods.some((p) => p.version === 'new' && p.available === t)) lastProgress = t

    if (w.strategy === 'Recreate') {
      if (t === 0) for (const p of olds) remove(p, 0)
      const oldGone = pods.every((p) => p.version !== 'old' || (p.gone ?? Infinity) <= t)
      if (oldGone && !recreateReleased) {
        recreateReleased = true
        lastProgress = t
        for (let i = 0; i < R; i++) create(t)
      }
    } else {
      // Scale the new ReplicaSet up within maxSurge.
      const current = olds.length + news.length
      if (news.length < R && current < R + surge) {
        const up = Math.min(R + surge - current, R - news.length)
        for (let i = 0; i < up; i++) create(t)
        lastProgress = t
      }
      // Scale the old ReplicaSet down while enough pods stay available.
      const newsNow = pods.filter((p) => p.version === 'new' && alive(p, t))
      const all = olds.length + newsNow.length
      const minAvailable = R - unavailable
      const newUnavailable = newsNow.length - newAvailable
      const maxScaledDown = all - minAvailable - newUnavailable
      if (maxScaledDown > 0 && olds.length) {
        const totalAvailable = olds.filter((p) => isAvailable(p, t)).length + newAvailable
        const down = Math.min(olds.length, maxScaledDown, totalAvailable - minAvailable)
        for (const p of olds.slice(0, Math.max(0, down))) remove(p, t)
      }
    }

    const oldLeft = pods.filter((p) => p.version === 'old' && (p.gone ?? Infinity) > t).length
    if (done === undefined && newAvailable === R && oldLeft === 0) done = t
    if (failedAt === undefined && done === undefined && t - lastProgress > w.progressDeadline) failedAt = t
    if (done !== undefined && t >= done + (story === 'bad' ? 30 : 5)) break
    if (failedAt !== undefined && t >= failedAt + 60) break
  }
  const end = Math.min(t, SIM_LIMIT)
  return measure(w, story, pods, end, { done, failedAt, surge, unavailable })
}

function measure(
  w: Workload,
  story: Story,
  pods: PodTrace[],
  end: number,
  extra: { done?: number; failedAt?: number; surge: number; unavailable: number },
): Rollout {
  const trouble: Trouble[] = []
  for (const p of pods) {
    if (p.version === 'new' && p.listed !== undefined) {
      if (p.answers === undefined) trouble.push({ kind: 'broken', pod: p.id, from: p.listed, to: p.unlisted ?? end })
      else if (p.answers > p.listed) trouble.push({ kind: 'refused-start', pod: p.id, from: p.listed, to: Math.min(p.answers, p.unlisted ?? end) })
    }
    if (p.deleted !== undefined && p.listed !== undefined && p.sigterm! < p.unlisted!) {
      trouble.push({ kind: 'refused-stop', pod: p.id, from: Math.max(p.sigterm!, p.listed), to: p.unlisted! })
    }
    if (p.killed) trouble.push({ kind: 'killed', pod: p.id, from: p.gone!, to: p.gone! + 1 })
  }

  const ticks: Tick[] = []
  let minServing = Infinity
  let minAt = 0
  let under = 0
  let errorSeconds = 0
  let peakShare = 0
  let lost = 0
  for (let t = 0; t <= end; t++) {
    let serving = 0
    let failing = 0
    let old = 0
    let neu = 0
    let total = 0
    for (const p of pods) {
      if (p.created > t || (p.gone ?? Infinity) <= t || (p.deleted !== undefined && p.listed === undefined && p.deleted <= t)) {
        if (p.created <= t && (p.gone ?? Infinity) > t) total++
        continue
      }
      total++
      if (p.version === 'old') old++
      else neu++
      const listed = p.listed !== undefined && p.listed <= t && (p.unlisted ?? Infinity) > t
      if (!listed) continue
      const answering = p.answers === undefined ? p.version === 'old' : p.answers <= t
      const stopped = p.sigterm !== undefined && p.sigterm <= t
      if (answering && !stopped) serving++
      else failing++
    }
    if (pods.some((p) => p.killed && p.gone === t)) failing = Math.max(failing, 1)
    ticks.push({ t, serving, failing, old, new: neu, total })
    if (serving < minServing) {
      minServing = serving
      minAt = t
    }
    if (serving < w.facts.needs) under++
    const listedAll = serving + failing
    const share = listedAll ? failing / listedAll : serving === 0 ? 1 : 0
    if (share > 0) errorSeconds++
    peakShare = Math.max(peakShare, share)
    lost += share
  }
  return { story, pods, ticks, trouble, minServing: Number.isFinite(minServing) ? minServing : 0, minAt, under, errorSeconds, peakShare, lost: Math.round(lost * 10) / 10, end, ...extra }
}
