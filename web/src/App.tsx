import { ChevronDown, FileText, Link2, MessageSquareText } from 'lucide-react'
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { EXAMPLES, analyze, toShared, type FactKey, type Finding } from '@surge/core'
import { FixPanel } from './components/Fix.tsx'
import { Facts, Manifest, Summary } from './components/Inputs.tsx'
import { ExplainPanel, SharePanel } from './components/Panels.tsx'
import { Stories, type StoryKey } from './components/Stories.tsx'
import { Findings, VerdictBand } from './components/Verdict.tsx'
import { load, sharedIdFromPath } from './lib/share.ts'

const FIRST = EXAMPLES[0]!

function exampleFromUrl(): string | null {
  const id = new URLSearchParams(location.search).get('e')
  return EXAMPLES.some((e) => e.id === id) ? id : null
}

export function App() {
  const startId = exampleFromUrl() ?? (sharedIdFromPath(location.pathname) ? null : FIRST.id)
  const start = EXAMPLES.find((e) => e.id === startId)
  const [text, setText] = useState(start?.text ?? '')
  const [pick, setPick] = useState(0)
  const [typed, setTyped] = useState<Partial<Record<FactKey, number>>>({})
  const [exampleId, setExampleId] = useState<string | null>(startId)
  const [which, setWhich] = useState<'current' | 'fix'>('current')
  const [story, setStory] = useState<StoryKey>('good')
  const [litPod, setLitPod] = useState<number | null>(null)
  const [litPods, setLitPods] = useState<number[]>([])
  // The left column scrolls on its own on wide screens; say so until its end is in view.
  const leftRef = useRef<HTMLDivElement>(null)
  const [leftEnd, setLeftEnd] = useState(true)
  const onLeftScroll = useCallback(() => {
    const el = leftRef.current
    if (el) setLeftEnd(el.scrollHeight - el.scrollTop - el.clientHeight < 24)
  }, [])
  useEffect(() => {
    const el = leftRef.current
    if (!el) return
    const ro = new ResizeObserver(onLeftScroll)
    ro.observe(el)
    for (const c of Array.from(el.children)) ro.observe(c)
    return () => ro.disconnect()
  }, [onLeftScroll])
  const [litAt, setLitAt] = useState<number | null>(null)
  const [litFinding, setLitFinding] = useState<number | null>(null)
  const [tab, setTab] = useState<'share' | 'explain'>('share')
  const [menu, setMenu] = useState(false)
  const [sharedId] = useState(() => sharedIdFromPath(location.pathname))
  const [loadError, setLoadError] = useState('')
  const tabsRef = useRef<HTMLElement>(null)

  // Typing stays responsive: the replay follows the text a beat behind.
  const deferredText = useDeferredValue(text)
  const deferredFacts = useDeferredValue(typed)
  const report = useMemo(() => analyze({ text: deferredText, pick, facts: deferredFacts }), [deferredText, pick, deferredFacts])
  const showFix = which === 'fix' && !!report.fix
  const play = showFix ? report.fix!.play : report.current

  useEffect(() => {
    if (!sharedId) return
    load(sharedId)
      .then(({ doc }) => {
        setText(doc.text)
        setTyped(doc.facts)
        setExampleId(null)
      })
      .catch((e: Error) => setLoadError(e.message))
  }, [sharedId])

  useEffect(() => {
    if (!menu) return
    const close = (e: MouseEvent) => !(e.target as Element).closest('.menu-wrap') && setMenu(false)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [menu])

  const clearLit = () => {
    setLitPod(null)
    setLitPods([])
    setLitAt(null)
    setLitFinding(null)
  }

  const edited = (f: () => void) => {
    f()
    clearLit()
    if (exampleId) {
      setExampleId(null)
      history.replaceState(null, '', '/')
    }
  }

  const openExample = (id: string) => {
    const e = EXAMPLES.find((x) => x.id === id)!
    setText(e.text)
    setPick(0)
    setTyped({})
    setExampleId(id)
    setWhich('current')
    setStory('good')
    clearLit()
    setMenu(false)
    history.replaceState(null, '', `/?e=${id}`)
  }

  const showFinding = useCallback(
    (f: Finding) => {
      const n = report.current!.findings.indexOf(f) + 1
      setWhich('current')
      setStory(f.story === 'bad' ? 'bad' : 'good')
      setLitAt(f.at[0] ?? null)
      setLitPod(null)
      setLitPods(f.pods ?? [])
      setLitFinding(n)
      document.getElementById('board')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    },
    [report],
  )

  const citeFinding = useCallback((n: number) => {
    setLitFinding(n)
    document.getElementById(`finding-${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [])

  const openTab = (t: 'share' | 'explain') => {
    setTab(t)
    tabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const example = EXAMPLES.find((e) => e.id === exampleId)
  const workloads = report.parsed.workloads

  return (
    <div className="app">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="Surge home">
          <svg width="30" height="22" viewBox="0 0 30 22" aria-hidden="true">
            <rect x="1" y="3" width="15" height="6" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <rect x="12" y="13" width="17" height="6" rx="1.5" fill="currentColor" />
            <path d="M1 20.5h28" stroke="currentColor" strokeWidth="1" />
          </svg>
          Surge
        </a>
        <p className="tagline">See a Kubernetes rollout before it runs</p>
        <nav className="topbar-actions" aria-label="Page actions">
          {workloads.length > 1 && (
            <label className="picker">
              <span className="visually-hidden">Deployment</span>
              <select value={report.pick} onChange={(e) => edited(() => setPick(Number(e.target.value)))}>
                {workloads.map((w, i) => (
                  <option key={i} value={i}>
                    {w.namespace}/{w.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="menu-wrap">
            <button type="button" className="btn btn-bar" aria-expanded={menu} aria-haspopup="true" onClick={() => setMenu((m) => !m)}>
              Examples <ChevronDown size={16} aria-hidden="true" />
            </button>
            {menu && (
              <ul className="menu" onKeyDown={(e) => e.key === 'Escape' && setMenu(false)}>
                {EXAMPLES.map((e) => (
                  <li key={e.id}>
                    <button type="button" onClick={() => openExample(e.id)} autoFocus={e.id === FIRST.id}>
                      <strong>{e.title}</strong>
                      <span>{e.story}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button type="button" className="btn btn-bar" onClick={() => openTab('share')}>
            <Link2 size={16} aria-hidden="true" /> Share
          </button>
          <button type="button" className="btn btn-bar" onClick={() => openTab('explain')}>
            <MessageSquareText size={16} aria-hidden="true" /> Explain
          </button>
        </nav>
      </header>

      <main className="work">
        {loadError && (
          <p className="form-error page-error" role="alert">
            {loadError}
          </p>
        )}
        <div className="col-left" ref={leftRef} onScroll={onLeftScroll}>
          <Manifest text={text} parsed={report.parsed} onText={(v) => edited(() => setText(v))} />
          {example && (
            <p className="example-story">
              <FileText size={14} aria-hidden="true" /> Example with made-up names: {example.story}
            </p>
          )}
          {report.current && (
            <>
              <Facts
                w={report.current.workload}
                typed={typed}
                onFact={(k, v) =>
                  edited(() =>
                    setTyped((t) => {
                      const next = { ...t }
                      if (v === null || !Number.isFinite(v) || v < 0) delete next[k]
                      else next[k] = v
                      return next
                    }),
                  )
                }
              />
              <Summary w={report.current.workload} surge={report.current.good.surge} unavailable={report.current.good.unavailable} />
              <section className="panel tabs" ref={tabsRef} aria-label="Share and explain">
                <div className="tablist" role="tablist">
                  <button type="button" role="tab" aria-selected={tab === 'share'} className={tab === 'share' ? 'is-on' : ''} onClick={() => setTab('share')}>
                    Share
                  </button>
                  <button type="button" role="tab" aria-selected={tab === 'explain'} className={tab === 'explain' ? 'is-on' : ''} onClick={() => setTab('explain')}>
                    Explain
                  </button>
                </div>
                {tab === 'share' ? <SharePanel sharedId={sharedId} makeDoc={(title) => toShared(report, title)} /> : <ExplainPanel report={report} onFinding={citeFinding} />}
              </section>
            </>
          )}
          {!leftEnd && (
            <button type="button" className="col-more" onClick={() => leftRef.current?.scrollBy({ top: leftRef.current.clientHeight * 0.8, behavior: 'smooth' })}>
              <ChevronDown size={16} aria-hidden="true" /> More below: the Deployment summary, Share and Explain
            </button>
          )}
        </div>
        <div className="col-right">
          {!report.current || !play ? (
            <section className="verdict is-blank" aria-labelledby="verdict-h">
              <div className="verdict-word">
                <h2 id="verdict-h">No Deployment read yet</h2>
                <p>Paste a Deployment and both rollouts play here: one for a release that works, one for a release that never gets ready.</p>
              </div>
            </section>
          ) : (
            <>
              <VerdictBand report={report} />
              <Stories
                play={play}
                story={story}
                onStory={setStory}
                which={showFix ? 'fix' : 'current'}
                hasFix={!!report.fix}
                onWhich={setWhich}
                litPods={litPod !== null ? [litPod] : showFix ? [] : litPods}
                litAt={showFix ? null : litAt}
                litLabel={litFinding ? `F${litFinding}` : undefined}
                onPod={(id) => {
                  setLitPods([])
                  setLitPod((x) => (x === id ? null : id))
                }}
              />
              <Findings report={report} highlight={litFinding} onShow={showFinding} />
              <FixPanel
                report={report}
                onReplay={() => {
                  setWhich('fix')
                  document.getElementById('board')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }}
              />
            </>
          )}
        </div>
      </main>
      <footer className="footer">
        <p>Surge plays a rolling update the way the Deployment controller and the kubelet do: surge and unavailable budgets with Kubernetes’ rounding, probe timing, minReadySeconds, endpoint removal, preStop, SIGTERM and the grace period. The facts the YAML does not hold are yours to set. Manifests stay in this tab unless you share or explain them.</p>
      </footer>
    </div>
  )
}
