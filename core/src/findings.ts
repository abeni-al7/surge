// What the two stories show, worst first. Text marks fields and values with backticks.

import type { Rollout } from './sim.ts'
import type { Workload } from './workload.ts'
import { plural, secs } from './format.ts'

export type Severity = 'outage' | 'errors' | 'capacity' | 'stuck' | 'slow' | 'note'
export const SEVERITY_ORDER: Severity[] = ['outage', 'errors', 'capacity', 'stuck', 'slow', 'note']

export interface Finding {
  id: string
  severity: Severity
  story: 'good' | 'bad' | 'both'
  title: string
  detail: string
  /** The fields it comes from, for the reader to find in the YAML. */
  fields: string[]
  /** Seconds on the timeline to show. */
  at: number[]
  /** Pods the finding is about, on the board of its story. */
  pods?: number[]
  fix: string
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

export function findings(w: Workload, good: Rollout, bad: Rollout): Finding[] {
  const out: Finding[] = []
  const f = w.facts
  const hold = w.preStop?.seconds ?? 0

  if (w.strategy === 'Recreate') {
    const gap = good.ticks.filter((x) => x.serving === 0).length
    out.push({
      id: 'recreate',
      severity: 'outage',
      story: 'good',
      title: `No pod serves for ${secs(gap)}`,
      detail: `\`strategy: Recreate\` stops every old pod before the first new one starts. Requests fail from the moment the old pods stop until the new ones are ready.`,
      fields: ['spec.strategy.type'],
      at: [good.minAt],
      fix: 'Use `RollingUpdate` unless two versions truly cannot run side by side, for example during a schema change; then plan the downtime.',
    })
  }

  const restarts = good.pods.filter((p) => p.version === 'new' && p.restarts.length)
  if (restarts.length) {
    const probe = w.startup ? 'startupProbe' : 'livenessProbe'
    const p = (w.startup ?? w.liveness)!
    const budget = p.initialDelay + (p.failure - 1) * p.period + p.timeout
    out.push({
      id: 'restarts',
      severity: good.done === undefined ? 'outage' : 'stuck',
      story: 'good',
      title: good.done === undefined ? 'Even a good release never finishes rolling out' : 'New pods are restarted before they are up',
      detail: `The app needs ${secs(f.warmup)} to answer, but \`${probe}\` gives up after ${secs(budget)} (\`initialDelaySeconds: ${p.initialDelay}\`, \`periodSeconds: ${p.period}\`, \`failureThreshold: ${p.failure}\`) and the kubelet restarts the container${good.done === undefined ? ', again and again, with a longer wait each time' : ''}.`,
      fields: [`containers[${w.container}].${probe}`],
      at: [restarts[0]!.restarts[0]!],
      pods: restarts.map((p) => p.id),
      fix: w.startup ? 'Give the startup probe enough tries for the slowest start: `failureThreshold` × `periodSeconds` above the start time.' : 'Add a `startupProbe` with enough tries for the slowest start; liveness only begins once it passes.',
    })
  }

  if (!w.readiness && bad.done !== undefined) {
    out.push({
      id: 'broken-goes-live',
      severity: 'outage',
      story: 'bad',
      title: 'A broken version takes all the traffic',
      detail: `Without a \`readinessProbe\` a pod counts as ready as soon as its container runs. A version that never answers still finishes rolling out in ${secs(bad.done)}, and every request after that fails.`,
      fields: [`containers[${w.container}].readinessProbe`],
      at: [bad.done],
      pods: uniq(bad.trouble.filter((x) => x.kind === 'broken').map((x) => x.pod)),
      fix: 'Add a `readinessProbe` that only passes when the app can serve.',
    })
  }

  const startRefused = good.trouble.filter((x) => x.kind === 'refused-start')
  if (startRefused.length) {
    out.push({
      id: 'refused-start',
      severity: 'errors',
      story: 'good',
      title: `New pods get requests ${secs(startRefused[0]!.to - startRefused[0]!.from)} before they answer`,
      detail: `With no \`readinessProbe\`, each new pod is added to the load balancers when its container starts, but the app needs ${secs(f.warmup)} to listen. Requests sent to it meanwhile are refused: ${plural(startRefused.length, 'pod')}, ${secs(sum(startRefused.map((x) => x.to - x.from)))} in all.`,
      fields: [`containers[${w.container}].readinessProbe`],
      at: [startRefused[0]!.from],
      pods: uniq(startRefused.map((x) => x.pod)),
      fix: 'Add a `readinessProbe` against the port the app serves on.',
    })
  }

  const stopRefused = good.trouble.filter((x) => x.kind === 'refused-stop')
  if (stopRefused.length) {
    out.push({
      id: 'refused-stop',
      severity: 'errors',
      story: 'good',
      title: `Old pods refuse requests for ${secs(f.lag - hold)} as they stop`,
      detail: `When a pod is deleted, the kubelet stops it while its removal from the load balancers is still on the way (${secs(f.lag)}). ${w.preStop ? `The \`preStop\` hook holds it for ${secs(hold)}, not long enough` : 'There is no `preStop` hook'}, so the app gets SIGTERM, stops listening, and the requests still sent to it fail. ${plural(stopRefused.length, 'pod')} in this rollout.`,
      fields: [`containers[${w.container}].lifecycle.preStop`],
      at: [stopRefused[0]!.from],
      pods: uniq(stopRefused.map((x) => x.pod)),
      fix: `Pause before SIGTERM: \`preStop: sleep: seconds: ${f.lag + 3}\`, longer than endpoint removal takes.`,
    })
  }

  const killed = good.trouble.filter((x) => x.kind === 'killed')
  // Also from the fields alone: a rollout that never deletes a pod still stops pods on every scale-down and drain.
  if (killed.length || Math.min(hold, w.grace) + f.drain > w.grace + (hold >= w.grace ? 2 : 0)) {
    out.push({
      id: 'killed',
      severity: 'errors',
      story: 'good',
      title: 'Pods are killed in the middle of requests',
      detail: `\`terminationGracePeriodSeconds: ${w.grace}\` has to cover the \`preStop\` pause (${secs(hold)}) and the app's own drain (${secs(f.drain)}). It does not, so the kubelet sends SIGKILL with requests still running${killed.length ? `: ${plural(killed.length, 'pod')} in this rollout` : ', whenever a pod stops'}.`,
      fields: ['spec.template.spec.terminationGracePeriodSeconds'],
      at: killed.length ? [killed[0]!.from] : [],
      pods: uniq(killed.map((x) => x.pod)),
      fix: `Set \`terminationGracePeriodSeconds: ${Math.ceil(hold + f.drain + 5)}\` or more.`,
    })
  }

  if (good.under > 0 && w.strategy !== 'Recreate') {
    out.push({
      id: 'under',
      severity: 'capacity',
      story: 'good',
      title: good.minServing === 0 ? `No pod serves at the low point; traffic needs ${f.needs}` : `Only ${plural(good.minServing, 'pod')} ${good.minServing === 1 ? 'serves' : 'serve'} at the low point; traffic needs ${f.needs}`,
      detail: `For ${secs(good.under)} of the rollout fewer pods serve than peak traffic needs. \`maxUnavailable\` (${w.maxUnavailable}, ${plural(good.unavailable, 'pod')}) lets old pods go before new ones take over${w.minReady < f.lag ? `, and with \`minReadySeconds: ${w.minReady}\` a new pod counts as available before the load balancers send it anything (${secs(f.lag)})` : ''}.`,
      fields: ['spec.strategy.rollingUpdate.maxUnavailable', 'spec.minReadySeconds'],
      at: [good.minAt],
      fix: `Set \`maxUnavailable: 0\` so old pods only go once new ones are available${w.minReady < f.lag ? `, and \`minReadySeconds: ${f.lag + 2}\` so available means already receiving traffic` : ''}.`,
    })
  }

  if (w.readiness && bad.done === undefined && w.strategy === 'RollingUpdate') {
    const left = bad.ticks[bad.ticks.length - 1]!
    out.push({
      id: 'stuck',
      severity: left.serving < f.needs ? 'capacity' : left.serving < w.replicas ? 'stuck' : 'note',
      story: 'bad',
      title: `A bad release stops the rollout with ${plural(left.serving, 'pod')} serving`,
      detail: `New pods never pass readiness, so the rollout stops with ${bad.unavailable ? `${plural(bad.unavailable, 'old pod')} already gone (\`maxUnavailable\`) and ` : 'every old pod still serving and '}${plural(left.new, 'new pod')} waiting. ${bad.failedAt !== undefined ? `After \`progressDeadlineSeconds: ${w.progressDeadline}\` the Deployment reports it failed, at ${secs(bad.failedAt)},` : 'The Deployment reports it failed only later,'} but nothing rolls back: it stays like this until someone runs \`kubectl rollout undo\`.${left.serving < f.needs ? ` That is fewer than the ${f.needs} pods traffic needs.` : ''}`,
      fields: ['spec.strategy.rollingUpdate.maxUnavailable', 'spec.progressDeadlineSeconds'],
      at: [bad.failedAt ?? bad.end],
      pods: bad.pods.filter((p) => p.version === 'new').map((p) => p.id),
      fix: left.serving < f.needs ? 'Set `maxUnavailable: 0`, so a stuck rollout keeps every old pod, and alert on the Progressing condition or roll back from the deploy pipeline.' : 'Alert on the Progressing condition, or have the deploy pipeline wait with `kubectl rollout status` and undo on failure.',
    })
  }

  if (w.strategy === 'RollingUpdate' && good.done !== undefined && good.surge + good.unavailable === 1 && w.replicas >= 6) {
    out.push({
      id: 'slow',
      severity: 'slow',
      story: 'good',
      title: `Rolls one pod at a time: ${secs(good.done)}`,
      detail: `\`maxSurge: ${w.maxSurge}\` and \`maxUnavailable: ${w.maxUnavailable}\` round to ${good.surge} and ${good.unavailable} for ${w.replicas} replicas, so the rollout replaces one pod at a time.`,
      fields: ['spec.strategy.rollingUpdate'],
      at: [good.done],
      fix: 'Raise `maxSurge` (for example to 25%) to start several new pods at once without losing capacity.',
    })
  }

  if (w.preStop && !w.preStop.known) {
    out.push({ id: 'prestop-unknown', severity: 'note', story: 'good', title: 'The preStop hook is not a sleep', detail: `Surge cannot tell how long a ${w.preStop.kind === 'http' ? 'HTTP' : 'command'} \`preStop\` hook holds the pod, so it counts 0 seconds.`, fields: [`containers[${w.container}].lifecycle.preStop`], at: [], fix: 'If it waits, add the time to the hook as a sleep so the pause is explicit.' })
  }
  if (w.hpa && w.replicasFrom === 'hpa') {
    out.push({ id: 'hpa', severity: 'note', story: 'both', title: `Played with ${plural(w.replicas, 'replica')}, the autoscaler's minimum`, detail: `A HorizontalPodAutoscaler sets the replica count (${w.hpa.min} to ${w.hpa.max}). At more replicas the same percentages allow more pods to go at once.`, fields: ['HorizontalPodAutoscaler.spec.minReplicas'], at: [], fix: 'Check the rollout at the replica count you run at peak too.' })
  }
  if (w.pdb) {
    out.push({ id: 'pdb', severity: 'note', story: 'both', title: 'The PodDisruptionBudget does not limit this rollout', detail: 'A PodDisruptionBudget only limits evictions, such as node drains. A rolling update deletes pods through the ReplicaSet and is limited by `maxUnavailable` alone.', fields: ['PodDisruptionBudget'], at: [], fix: 'Keep `maxUnavailable` at least as strict as the budget.' })
  }
  if (!w.given.length) {
    out.push({ id: 'facts', severity: 'note', story: 'both', title: 'Start, drain and load balancer times are assumed', detail: `YAML does not say how long the app takes to start (${secs(f.boot)} to pull and schedule, ${secs(f.warmup)} to answer), to drain (${secs(f.drain)}), or how long load balancers take to notice a change (${secs(f.lag)}). Surge assumed these.`, fields: [], at: [], fix: 'Set them in the facts panel, or as `surge/warmup`, `surge/drain`, `surge/lag`, `surge/boot` and `surge/needs` annotations.' })
  }

  return out.sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity))
}

const uniq = (xs: number[]) => [...new Set(xs)]
