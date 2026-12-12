// Writes a Workload back out as a minimal Deployment: only the fields Surge reads, the facts as
// annotations, the image as name:tag, commands replaced. This is what a shared link stores.

import { stringify } from 'yaml'
import type { Probe, Workload } from './workload.ts'

function probeYaml(p: Probe): Record<string, unknown> {
  const handler =
    p.kind === 'http'
      ? (() => {
          const m = /^(.*) on (.*)$/.exec(p.target)
          const port = Number(m?.[2])
          return { httpGet: { path: m?.[1] ?? '/', port: Number.isFinite(port) ? port : m?.[2] ?? 8080 } }
        })()
      : p.kind === 'tcp' || p.kind === 'grpc'
        ? (() => {
            const raw = p.target.replace(/^port /, '')
            const port = Number(raw)
            return { [p.kind === 'tcp' ? 'tcpSocket' : 'grpc']: { port: Number.isFinite(port) ? port : raw } }
          })()
        : { exec: { command: ['<command>'] } }
  return { ...handler, initialDelaySeconds: p.initialDelay, periodSeconds: p.period, timeoutSeconds: p.timeout, successThreshold: p.success, failureThreshold: p.failure }
}

export function toManifest(w: Workload): string {
  const container: Record<string, unknown> = { name: w.container, image: w.image }
  if (w.port) container.ports = [{ containerPort: w.port }]
  if (w.startup) container.startupProbe = probeYaml(w.startup)
  if (w.readiness) container.readinessProbe = probeYaml(w.readiness)
  if (w.liveness) container.livenessProbe = probeYaml(w.liveness)
  if (w.preStop) container.lifecycle = { preStop: w.preStop.known ? { sleep: { seconds: w.preStop.seconds } } : w.preStop.kind === 'http' ? { httpGet: { path: '/', port: 8080 } } : { exec: { command: ['<command>'] } } }
  const annotations: Record<string, string> = {}
  for (const k of w.given) annotations[`surge/${k}`] = String(w.facts[k])
  const docs: unknown[] = [
    {
      apiVersion: 'apps/v1',
      kind: 'Deployment',
      metadata: { name: w.name, namespace: w.namespace, ...(Object.keys(annotations).length ? { annotations } : {}) },
      spec: {
        ...(w.replicasFrom === 'hpa' ? {} : { replicas: w.replicas }),
        selector: { matchLabels: { app: w.name } },
        strategy: w.strategy === 'Recreate' ? { type: 'Recreate' } : { type: 'RollingUpdate', rollingUpdate: { maxSurge: intOrPct(w.maxSurge), maxUnavailable: intOrPct(w.maxUnavailable) } },
        minReadySeconds: w.minReady,
        progressDeadlineSeconds: w.progressDeadline,
        template: { metadata: { labels: { app: w.name } }, spec: { terminationGracePeriodSeconds: w.grace, containers: [container] } },
      },
    },
  ]
  if (w.hpa) docs.push({ apiVersion: 'autoscaling/v2', kind: 'HorizontalPodAutoscaler', metadata: { name: w.name }, spec: { scaleTargetRef: { apiVersion: 'apps/v1', kind: 'Deployment', name: w.name }, minReplicas: w.hpa.min, maxReplicas: w.hpa.max, ...(w.hpa.cpu ? { metrics: [{ type: 'Resource', resource: { name: 'cpu', target: { type: 'Utilization', averageUtilization: w.hpa.cpu } } }] } : {}) } })
  if (w.pdb) docs.push({ apiVersion: 'policy/v1', kind: 'PodDisruptionBudget', metadata: { name: w.name }, spec: { ...(w.pdb.minAvailable ? { minAvailable: intOrPct(w.pdb.minAvailable) } : {}), ...(w.pdb.maxUnavailable ? { maxUnavailable: intOrPct(w.pdb.maxUnavailable) } : {}), selector: { matchLabels: { app: w.name } } } })
  return docs.map((d) => stringify(d, { lineWidth: 0 })).join('---\n')
}

const intOrPct = (v: string) => (v.endsWith('%') ? v : Number(v))
