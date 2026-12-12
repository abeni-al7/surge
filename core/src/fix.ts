// Suggested fields: the smallest set of changes that keeps capacity and stops failed requests,
// replayed on both stories.

import { stringify } from 'yaml'
import { budgets } from './budget.ts'
import type { Probe, Workload } from './workload.ts'

export interface Change {
  field: string
  from: string
  to: string
  why: string
}

export interface Suggestion {
  workload: Workload
  changes: Change[]
  /** A strategic merge patch for `kubectl patch deployment NAME --patch-file`. */
  patch: string
  /** Lines in the patch the reader must fill in (a guessed probe endpoint). */
  check: string[]
}

const show = (v: unknown) => (v === undefined ? 'not set' : String(v))

export function suggest(w: Workload): Suggestion | undefined {
  const f = w.facts
  const next: Workload = structuredClone(w)
  const changes: Change[] = []
  const check: string[] = []
  const spec: Record<string, unknown> = {}
  const tmpl: Record<string, unknown> = {}
  const container: Record<string, unknown> = { name: w.container }

  // Rolling, never below the old count, at least one new pod at a time.
  const { surge } = budgets(w.replicas, w.maxSurge, w.maxUnavailable)
  if (w.strategy === 'Recreate' || w.maxUnavailable !== '0' && w.maxUnavailable !== '0%') {
    const maxSurge = surge >= 1 && w.strategy !== 'Recreate' ? w.maxSurge : '25%'
    next.strategy = 'RollingUpdate'
    next.maxUnavailable = '0'
    next.maxSurge = maxSurge
    if (w.strategy === 'Recreate') changes.push({ field: 'strategy.type', from: 'Recreate', to: 'RollingUpdate', why: 'Old pods keep serving until new ones are ready.' })
    changes.push({ field: 'strategy.rollingUpdate.maxUnavailable', from: w.strategy === 'Recreate' ? 'not used' : w.maxUnavailable, to: '0', why: 'An old pod only goes once a new one is available, so capacity never drops and a bad release leaves every old pod serving.' })
    if (maxSurge !== w.maxSurge || w.strategy === 'Recreate') changes.push({ field: 'strategy.rollingUpdate.maxSurge', from: w.strategy === 'Recreate' ? 'not used' : w.maxSurge, to: maxSurge, why: 'Extra pods start alongside the old ones, so the rollout still moves.' })
    spec.strategy = { type: 'RollingUpdate', rollingUpdate: { maxSurge: /%$/.test(maxSurge) ? maxSurge : Number(maxSurge), maxUnavailable: 0 } }
  }

  if (w.minReady < f.lag + 2) {
    next.minReady = f.lag + 2
    changes.push({ field: 'minReadySeconds', from: show(w.minReady), to: String(next.minReady), why: `A new pod counts as available only after the load balancers have had ${f.lag} s to start sending it requests.` })
    spec.minReadySeconds = next.minReady
  }

  if (!w.readiness) {
    const probe: Probe = { kind: w.port ? 'tcp' : 'http', target: w.port ? `port ${w.port}` : '/ready on 8080', initialDelay: 0, period: 2, timeout: 1, success: 1, failure: 3 }
    next.readiness = probe
    changes.push({ field: 'readinessProbe', from: 'not set', to: w.port ? `tcpSocket on ${w.port}, every 2 s` : 'httpGet /ready, every 2 s', why: 'A pod gets requests only once the app answers, and a version that never answers never gets any.' })
    container.readinessProbe = w.port ? { tcpSocket: { port: w.port }, periodSeconds: 2, failureThreshold: 3 } : { httpGet: { path: '/ready', port: 8080 }, periodSeconds: 2, failureThreshold: 3 }
    if (!w.port) check.push('readinessProbe: no containerPort is declared, so the path and port are a guess. Point it at an endpoint that answers only when the app can serve.')
  } else if (w.readiness.period > 5) {
    next.readiness = { ...w.readiness, period: 2, failure: Math.max(3, w.readiness.failure) }
    changes.push({ field: 'readinessProbe.periodSeconds', from: String(w.readiness.period), to: '2', why: 'A new pod is noticed as ready within 2 s of answering instead of up to ' + w.readiness.period + ' s later.' })
    container.readinessProbe = { periodSeconds: 2 }
  }

  const live = w.startup ?? w.liveness
  if (live) {
    const budget = live.initialDelay + (live.failure - 1) * live.period + live.timeout
    if (budget <= f.warmup + 2) {
      const failure = Math.ceil((f.warmup * 2 + 10) / 5)
      next.startup = { ...live, initialDelay: 0, period: 5, failure, success: 1 }
      changes.push({ field: 'startupProbe', from: w.startup ? `gives up after ${budget} s` : 'not set', to: `every 5 s, ${failure} tries`, why: `The app gets ${failure * 5} s to start before anything restarts it; liveness waits for it.` })
      container.startupProbe = { periodSeconds: 5, failureThreshold: failure, ...(w.startup ? {} : { note: 'same check as the livenessProbe' }) }
    }
  }

  const hold = w.preStop?.known ? w.preStop.seconds : 0
  if (hold < f.lag + 1) {
    const seconds = f.lag + 3
    next.preStop = { kind: 'sleep', seconds, known: true }
    changes.push({ field: 'lifecycle.preStop', from: w.preStop ? `${w.preStop.kind}, ${hold} s` : 'not set', to: `sleep ${seconds} s`, why: `The pod keeps serving while load balancers drop it (${f.lag} s), and only then gets SIGTERM.` })
    container.lifecycle = { preStop: { sleep: { seconds } } }
  }

  const need = Math.ceil((next.preStop?.seconds ?? 0) + f.drain + 5)
  if (w.grace < need) {
    next.grace = need
    changes.push({ field: 'terminationGracePeriodSeconds', from: String(w.grace), to: String(need), why: 'Covers the pause and the app finishing its requests, with room to spare.' })
    tmpl.terminationGracePeriodSeconds = need
  }

  if (!changes.length) return undefined
  if (Object.keys(container).length > 1) tmpl.containers = [container]
  if (Object.keys(tmpl).length) spec.template = { spec: tmpl }
  // The startup probe needs the liveness handler; the patch notes it instead of guessing.
  let patch = stringify({ spec }, { lineWidth: 0 })
  patch = patch.replace(/^(\s*)note: same check as the livenessProbe\n/m, '$1# copy the handler from livenessProbe here\n')
  return { workload: next, changes, patch, check }
}
