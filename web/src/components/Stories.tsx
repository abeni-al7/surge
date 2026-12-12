import { secs, type Play, type Rollout } from '@surge/core'
import { Board } from './Board.tsx'
import { boardPods, clockOf, podLabel } from '../lib/view.ts'

export type StoryKey = 'good' | 'bad'

interface Props {
  play: Play
  story: StoryKey
  onStory: (s: StoryKey) => void
  which: 'current' | 'fix'
  hasFix: boolean
  onWhich: (w: 'current' | 'fix') => void
  litPods: number[]
  litAt: number | null
  litLabel?: string
  onPod: (id: number) => void
}

function storyNote(r: Rollout, needs: number): string {
  const end = r.done !== undefined ? `Done at ${clockOf(r.done)}` : r.failedAt !== undefined ? `Stopped; reported failed at ${clockOf(r.failedAt)}, nothing rolls back` : `Not finished after ${secs(r.end)}`
  const low = `lowest ${r.minServing} serving at ${clockOf(r.minAt)} against ${needs} needed`
  const fail = r.errorSeconds ? `requests fail in ${secs(r.errorSeconds)}, worst ${Math.round(r.peakShare * 100)}% at once` : 'no request fails'
  return `${end}; ${low}; ${fail}.`
}

export function Stories(p: Props) {
  const r = p.play[p.story]
  const needs = p.play.workload.facts.needs
  return (
    <section className="panel stories" id="board" aria-labelledby="board-h">
      <div className="panel-head">
        <h2 id="board-h" className="panel-title">
          The rollout
        </h2>
        <div className="seg" role="tablist" aria-label="Which fields">
          <button type="button" role="tab" aria-selected={p.which === 'current'} className={p.which === 'current' ? 'is-on' : ''} onClick={() => p.onWhich('current')}>
            Your fields
          </button>
          <button type="button" role="tab" aria-selected={p.which === 'fix'} disabled={!p.hasFix} className={p.which === 'fix' ? 'is-on is-blue' : ''} onClick={() => p.onWhich('fix')} title={p.hasFix ? undefined : 'Nothing to change'}>
            Suggested
          </button>
        </div>
      </div>
      <div className="story-tabs" role="tablist" aria-label="Which release">
        {(['good', 'bad'] as const).map((s) => {
          const x = p.play[s]
          return (
            <button key={s} type="button" role="tab" aria-selected={p.story === s} className={`story-tab${p.story === s ? ' is-on' : ''}`} onClick={() => p.onStory(s)}>
              <span className="story-name">{s === 'good' ? 'A good release' : 'A release that never gets ready'}</span>
              <span className="story-sum mono">
                {x.done !== undefined ? (s === 'bad' ? `live and broken at ${clockOf(x.done)}` : `done ${clockOf(x.done)}`) : x.ticks.at(-1)!.serving ? `stuck, ${x.ticks.at(-1)!.serving} serving` : 'never finishes'}
                {x.errorSeconds ? `, fails ${secs(x.errorSeconds)}` : ''}
              </span>
            </button>
          )
        })}
      </div>
      <p className="board-note">
        {storyNote(r, needs)} The top line counts pods serving; the green line is what traffic needs. Below, one strip per pod: outlined while starting, filled while serving, hatched red while it is sent requests it cannot answer, pale while it drains.
        {p.which === 'fix' ? ' Drawn with the suggested fields.' : ''}
      </p>
      <Board rollout={r} needs={needs} marker={p.which === 'fix' ? 'blue' : 'ink'} litPods={p.litPods} litAt={p.litAt} litLabel={p.litLabel} onPod={p.onPod} label={`${p.story === 'good' ? 'Good' : 'Bad'} release, pods over time`} />
      <ul className="legend" aria-label="Key">
        <li>
          <span className="key key-old" /> outgoing pod
        </li>
        <li>
          <span className="key key-new" /> incoming pod
        </li>
        <li>
          <span className="key key-starting" /> starting
        </li>
        <li>
          <span className="key key-refused" /> sent requests it cannot answer
        </li>
        <li>
          <span className="key key-draining" /> draining
        </li>
      </ul>
      <PodTable r={r} litPods={p.litPods} onPod={p.onPod} />
    </section>
  )
}

function PodTable({ r, litPods, onPod }: { r: Rollout; litPods: number[]; onPod: (id: number) => void }) {
  const at = (t?: number) => (t === undefined ? '' : clockOf(Math.max(0, t)))
  return (
    <details className="pod-list">
      <summary>List every pod’s times</summary>
      <div className="table-scroll">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Pod</th>
              <th scope="col" className="num">Created</th>
              <th scope="col" className="num">Answers</th>
              <th scope="col" className="num">In LB</th>
              <th scope="col" className="num">Deleted</th>
              <th scope="col" className="num">Out of LB</th>
              <th scope="col" className="num">SIGTERM</th>
              <th scope="col" className="num">Gone</th>
              <th scope="col">Notes</th>
            </tr>
          </thead>
          <tbody>
            {boardPods(r).map((p) => (
              <tr key={p.id} className={litPods.includes(p.id) ? 'is-lit' : ''}>
                <th scope="row">
                  <button type="button" className="pod-btn" onClick={() => onPod(p.id)}>
                    {podLabel(r, p)}
                  </button>
                </th>
                <td className="num mono">{p.version === 'old' ? 'before' : at(p.created)}</td>
                <td className="num mono">{p.version === 'old' ? 'before' : p.answers === undefined ? 'never' : at(p.answers)}</td>
                <td className="num mono">{p.version === 'old' ? 'before' : p.listed === undefined ? 'never' : at(p.listed)}</td>
                <td className="num mono">{at(p.deleted)}</td>
                <td className="num mono">{at(p.unlisted)}</td>
                <td className="num mono">{at(p.sigterm)}</td>
                <td className="num mono">{at(p.gone)}</td>
                <td className="notes">{[p.restarts.length ? `restarted ${p.restarts.length}×` : '', p.killed ? 'killed mid-request' : ''].filter(Boolean).join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
