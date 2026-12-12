import { useEffect, useMemo, useRef, useState } from 'react'
import { secs, type Rollout } from '@surge/core'
import { boardPods, clockOf, podLabel, segments, tickStep } from '../lib/view.ts'

interface Props {
  rollout: Rollout
  needs: number
  /** Blue marker for the suggested fields. */
  marker: 'ink' | 'blue'
  litPods: number[]
  litAt: number | null
  /** What the second marker shows, such as the finding's number. */
  litLabel?: string
  onPod: (id: number) => void
  label: string
}

const LABELS = 92
const FLOOR_H = 112
const ROW = 22
const RAIL = 26
const PAD = 12
const MAX_ROWS = 30

function useWidth(ref: React.RefObject<HTMLDivElement | null>): number {
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e!.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return w
}

export function Board({ rollout: r, needs, marker, litPods, litAt, litLabel, onPod, label }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const width = Math.max(320, useWidth(box) || 800)
  const end = Math.max(r.end, 10)
  const plot = width - LABELS - PAD
  const scale = plot / end
  const x = (t: number) => LABELS + t * scale
  const pods = useMemo(() => boardPods(r), [r])
  const shown = pods.slice(0, MAX_ROWS)
  const top = Math.max(needs, ...r.ticks.map((t) => t.serving + t.failing), 1) + 1
  const fy = (n: number) => 8 + (FLOOR_H - 16) * (1 - n / top)
  const stripsTop = FLOOR_H + RAIL
  const height = stripsTop + shown.length * ROW + 8
  const { minor, label: every } = tickStep(scale)

  const serving = useMemo(() => {
    let d = `M${x(0)} ${fy(r.ticks[0]?.serving ?? 0)}`
    for (let i = 1; i < r.ticks.length; i++) d += ` H${x(i)} V${fy(r.ticks[i]!.serving)}`
    return d + ` H${x(r.ticks.length)}`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r, scale, top])
  const under = useMemo(() => {
    const spans: [number, number][] = []
    r.ticks.forEach((t, i) => {
      if (t.serving >= needs) return
      const last = spans.at(-1)
      if (last && last[1] === i) last[1] = i + 1
      else spans.push([i, i + 1])
    })
    return spans
  }, [r, needs])
  const failing = useMemo(() => r.ticks.filter((t) => t.failing > 0).map((t) => t.t), [r])

  const ticks: number[] = []
  for (let t = 0; t <= end; t += minor) ticks.push(t)

  return (
    <div className={`board marker-${marker}`} ref={box}>
      <svg width={width} height={height} role="img" aria-label={label} className="board-svg">
        <defs>
          <pattern id="hatch-red" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="5" height="5" className="hatch-ground" />
            <line x1="0" y1="0" x2="0" y2="5" className="hatch-line" />
          </pattern>
        </defs>

        {/* The time grid stays visible behind everything. */}
        {ticks.map((t) => (
          <line key={t} x1={Math.round(x(t)) + 0.5} x2={Math.round(x(t)) + 0.5} y1={4} y2={height - 4} className={t % every === 0 ? 'grid is-major' : 'grid'} />
        ))}

        {/* The floor: pods serving against the safe-staffing line. */}
        <g className="floor">
          <text x={LABELS - 10} y={fy(needs) + 4} textAnchor="end" className="floor-label is-needs">
            needs {needs}
          </text>
          <text x={LABELS - 10} y={20} textAnchor="end" className="floor-label">
            serving
          </text>
          {under.map(([a, b]) => (
            <rect key={a} x={x(a)} y={fy(needs)} width={Math.max(1, x(b) - x(a))} height={FLOOR_H - 8 - fy(needs)} fill="url(#hatch-red)" className="under">
              <title>{`${secs(b - a)} with fewer than ${needs} pods serving, from ${clockOf(a)}`}</title>
            </rect>
          ))}
          <line x1={x(0)} x2={x(end)} y1={Math.round(fy(needs)) + 0.5} y2={Math.round(fy(needs)) + 0.5} className="needs-line" />
          <path d={serving} className="serving-line" />
          <line x1={LABELS} x2={width - PAD} y1={FLOOR_H - 8 + 0.5} y2={FLOOR_H - 8 + 0.5} className="baseline" />
          {[0, needs].filter((n, i, a) => a.indexOf(n) === i).map((n) => (
            <text key={n} x={LABELS - 10} y={fy(n) + 4} textAnchor="end" className="floor-num" aria-hidden="true">
              {n === 0 ? '0' : ''}
            </text>
          ))}
        </g>

        {/* The time rail: labels, and a red tick for every second some request fails. */}
        <g className="rail">
          {failing.map((t) => (
            <rect key={t} x={x(t)} y={FLOOR_H - 4} width={Math.max(1, scale)} height={6} className="fail-tick" />
          ))}
          {ticks
            .filter((t) => t % every === 0 && x(t) + 34 < width)
            .map((t) => (
              <text key={t} x={x(t) + 3} y={FLOOR_H + 15} className="rail-label">
                {clockOf(t)}
              </text>
            ))}
          {r.done !== undefined && <Mark x={x(r.done)} y1={4} y2={height - 4} text={`done ${clockOf(r.done)}`} kind="done" />}
          {r.failedAt !== undefined && <Mark x={x(r.failedAt)} y1={4} y2={height - 4} text={`deadline ${clockOf(r.failedAt)}`} kind="deadline" />}
          {litAt !== null && <LitAt x={Math.max(x(litAt), LABELS + 1)} width={width} height={height} text={`${litLabel ? `${litLabel} ` : ''}${clockOf(litAt)}`} />}
        </g>

        {/* One magnetic strip per pod: the outgoing shift, then the incoming one. */}
        {shown.map((p, k) => {
          const y = stripsTop + k * ROW
          const lit = litPods.includes(p.id)
          const segs = segments(p, end)
          const name = podLabel(r, p)
          return (
            <g key={p.id} className={`pod pod-${p.version}${lit ? ' is-lit' : ''}`} onClick={() => onPod(p.id)}>
              <title>{podTitle(r, p.id, name)}</title>
              <rect x={0} y={y} width={width} height={ROW} className="pod-hit" />
              <text x={8} y={y + 15} className="pod-name">
                {name}
              </text>
              {segs.map((s, i) => (
                <rect
                  key={i}
                  x={x(s.from)}
                  y={y + 5}
                  width={Math.max(1.5, x(s.to) - x(s.from))}
                  height={ROW - 10}
                  rx={2}
                  className={`seg seg-${s.kind}`}
                  fill={s.kind === 'refused' || s.kind === 'broken' ? 'url(#hatch-red)' : undefined}
                />
              ))}
              {p.restarts.filter((t) => t < end).map((t) => (
                <path key={t} d={`M${x(t) - 4} ${y + 4} l8 ${ROW - 8} M${x(t) + 4} ${y + 4} l-8 ${ROW - 8}`} className="restart" />
              ))}
              {p.killed && p.gone !== undefined && <path d={`M${x(p.gone)} ${y + 2} v${ROW - 4}`} className="killed" />}
            </g>
          )
        })}
      </svg>
      {pods.length > MAX_ROWS && <p className="board-more">{pods.length - MAX_ROWS} more pods are in the pod table below.</p>}
    </div>
  )
}

function LitAt({ x, width, height, text }: { x: number; width: number; height: number; text: string }) {
  const w = text.length * 7 + 12
  // The tag hangs right of the line unless that would run off the board.
  const tx = x + w > width - PAD ? Math.round(x) - w + 1 : Math.round(x) - 1
  return (
    <g className="lit-at" aria-hidden="true">
      <line x1={Math.round(x)} x2={Math.round(x)} y1={22} y2={height - 4} />
      <rect x={tx} y={22} width={w} height={17} className="lit-at-tag" />
      <text x={tx + 6} y={34}>
        {text}
      </text>
    </g>
  )
}

function Mark({ x, y1, y2, text, kind }: { x: number; y1: number; y2: number; text: string; kind: 'done' | 'deadline' }) {
  const left = x > 140
  return (
    <g className={`mark mark-${kind}`}>
      <line x1={Math.round(x) + 0.5} x2={Math.round(x) + 0.5} y1={y1} y2={y2} />
      <text x={left ? x - 5 : x + 5} y={16} textAnchor={left ? 'end' : 'start'}>
        {text}
      </text>
    </g>
  )
}

function podTitle(r: Rollout, id: number, name: string): string {
  const p = r.pods.find((x) => x.id === id)!
  const at = (t?: number) => (t === undefined ? 'never' : clockOf(Math.max(0, t)))
  if (p.version === 'old') return `${name}: deleted ${at(p.deleted)}, SIGTERM ${at(p.sigterm)}, out of the load balancers ${at(p.unlisted)}, gone ${at(p.gone)}${p.killed ? ' (killed)' : ''}`
  return `${name}: created ${at(p.created)}, running ${at(p.started)}, answers ${at(p.answers)}, ready ${at(p.ready)}, in the load balancers ${at(p.listed)}${p.restarts.length ? `, restarted ${p.restarts.length}×` : ''}`
}
