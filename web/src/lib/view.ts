import type { PodTrace, Rollout } from '@surge/core'

/** Pods in board order: the outgoing shift first, then the incoming one, each by creation. */
export function boardPods(r: Rollout): PodTrace[] {
  return [...r.pods.filter((p) => p.version === 'old'), ...r.pods.filter((p) => p.version === 'new')]
}

export function podLabel(r: Rollout, p: PodTrace): string {
  const same = r.pods.filter((x) => x.version === p.version)
  return `${p.version} ${same.indexOf(p) + 1}`
}

export type Segment = { from: number; to: number; kind: 'starting' | 'serving' | 'refused' | 'broken' | 'draining' }

/** A pod's life as board segments, clipped to the story's end. */
export function segments(p: PodTrace, end: number): Segment[] {
  const out: Segment[] = []
  const push = (from: number, to: number, kind: Segment['kind']) => {
    const a = Math.max(0, from)
    const b = Math.min(end, to)
    if (b > a) out.push({ from: a, to: b, kind })
  }
  const gone = p.gone ?? end
  if (p.version === 'new') {
    const listed = p.listed ?? Infinity
    push(p.created, Math.min(listed, p.deleted ?? Infinity, gone), 'starting')
    if (listed < gone) {
      if (p.answers === undefined) push(listed, p.unlisted ?? gone, 'broken')
      else {
        push(listed, Math.min(p.answers, p.unlisted ?? Infinity), 'refused')
        push(Math.max(listed, p.answers), Math.min(p.sigterm ?? Infinity, p.unlisted ?? Infinity, gone), 'serving')
      }
    }
  } else {
    push(-1, Math.min(p.sigterm ?? Infinity, p.unlisted ?? Infinity, gone), 'serving')
  }
  if (p.deleted !== undefined) {
    if (p.sigterm! < p.unlisted!) push(p.sigterm!, p.unlisted!, 'refused')
    // Out of the load balancers: held by preStop, then finishing its requests.
    push(p.unlisted!, gone, 'draining')
  }
  return out
}

/** Time-axis tick spacing that keeps labels apart at this scale (px per second). */
export function tickStep(scale: number): { minor: number; label: number } {
  for (const [minor, label] of [[1, 5], [2, 10], [5, 15], [5, 30], [10, 60], [30, 120], [60, 300], [300, 900]] as const) if (label * scale >= 56) return { minor, label }
  return { minor: 600, label: 1800 }
}

export function clockOf(s: number): string {
  const m = Math.floor(s / 60)
  return `${m}:${String(Math.round(s % 60)).padStart(2, '0')}`
}
