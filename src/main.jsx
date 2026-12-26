import { useState, useRef, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { MapPin, ArrowUpRight, Satellite, Plus, X, ChevronDown, Bell, Menu, Check } from 'lucide-react'
import { api, reduced } from './util'
import Terrain from './Terrain'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import './style.css'
import { Desk } from './context'
import { Export, Summary, Metrics, Reveal, Dispatches, Inventory, Incidents, History } from './Pages'
import { Drawer } from './Drawer'

const pages = ['Overview', 'Incidents', 'Inventory', 'Dispatches', 'Activity']
const title = () => pages.find((p) => p.toLowerCase() === location.hash.slice(1)) || pages[0]
function App() {
  const [state, setState] = useState(null),
    [feed, setFeed] = useState(null),
    [failed, setFailed] = useState(false),
    [busy, setBusy] = useState(false)
  const [page, setPage] = useState(title),
    [panel, setPanel] = useState(null),
    [toast, setToast] = useState(null),
    [error, setError] = useState('')
  const [mobile, setMobile] = useState(false),
    [highlight, setHighlight] = useState(),
    [fly, setFly] = useState(null)
  const [now, tick] = useState(Date.now()),
    [read, setRead] = useState(() => {
      try {
        return Number(localStorage.getItem('read')) || 0
      } catch {
        return 0
      }
    })
  useEffect(() => {
    try {
      localStorage.setItem('read', read)
    } catch {}
  }, [read])
  const pending = useRef(false),
    timer = useRef()
  function flash(message) {
    setToast(message)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToast(null), 3300)
  }
  function show(type, id) {
    setMobile(false)
    setError('')
    setPanel(type ? { type, id } : null)
  }
  function go(to) {
    setFly(null)
    show(null)
    location.hash = to.toLowerCase()
    window.scrollTo({ top: 0, behavior: 'instant' })
    setPage(to)
  }
  function locate(point) {
    go('Overview')
    setFly({ ...point })
    requestAnimationFrame(() =>
      document
        .querySelector('.map')
        ?.scrollIntoView({ block: 'center', behavior: reduced() ? 'instant' : 'smooth' }),
    )
  }
  async function load() {
    setFailed(false)
    try {
      setState(await api())
    } catch {
      setFailed(true)
    }
  }
  async function sync() {
    try {
      setFeed(await api('?feed=1'))
    } catch {
      setFeed({ rows: [], status: 'unavailable' })
    }
  }
  useEffect(() => {
    load()
    sync()
    const onBack = () => {
      setPage(title())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onBack)
    const t = setInterval(() => tick(Date.now()), 30000)
    const s = setInterval(sync, 900000)
    return () => {
      clearInterval(t)
      clearInterval(s)
      window.removeEventListener('hashchange', onBack)
    }
  }, [])
  useEffect(() => {
    document.title = 'ReliefGrid · ' + (page === 'Overview' ? 'Operations overview' : page)
    if (state && page === 'Activity') {
      const r = Date.now()
      setRead(r)
    }
  }, [page, state?.rev])
  const bell = () => {
    setRead(Date.now())
    show('updates')
  }
  async function send(action, body = {}, next) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      const db = await api('', { ...body, action, rev: state.rev })
      setState(db)
      if (next) next(db)
      flash(action === 'reset' ? 'Exercise reset' : db.events[0].message)
    } catch (e) {
      if (e.code === 409) await load()
      setError(e.message || 'Unable to save. Try again.')
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  if (!state)
    return (
      <div className="splash">
        <img src="/mark.svg" width="52" alt="" />
        {failed ? (
          <>
            <p>The workspace could not load.</p>
            <button className="btn" onClick={load}>
              Retry
            </button>
          </>
        ) : (
          'ReliefGrid'
        )}
      </div>
    )
  const active = state.incidents.filter((i) => i.status !== 'Resolved')
  const overview = page === 'Overview'
  return (
    <Desk.Provider value={{ state, active, feed, show, send, go, busy, locate, sync }}>
      <header>
        <div className="wrap navbar">
          <button className="brand" onClick={() => go('Overview')}>
            <img src="/mark.svg" alt="" />
            ReliefGrid
          </button>
          <nav className={mobile ? 'visible' : ''}>
            {pages.map((p) => (
              <a
                key={p}
                href={'#' + p.toLowerCase()}
                className={p === page ? 'current' : ''}
                onClick={() => {
                  setMobile(false)
                  setFly(null)
                }}
              >
                {p}
              </a>
            ))}
          </nav>
          <div className="account">
            <button className="workspace" onClick={() => show('about')}>
              <i className="status" />
              Demo<span>workspace</span>
              <ChevronDown size={14} />
            </button>
            <div className="vline" />
            <button className="bell square" aria-label="Notifications" onClick={bell}>
              <Bell />
              {read < state.events[0]?.at && <i />}
            </button>
            <button className="avatar" onClick={() => show('about')} aria-label="About ReliefGrid">
              AG
            </button>
            <button
              className="mobile-nav square"
              aria-label="Navigation"
              onClick={() => setMobile(!mobile)}
            >
              {mobile ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap" key={page}>
        <div className="intro enter">
          <div>
            <h1>{overview ? 'Operations overview' : page}</h1>
            <div className="meta">
              <MapPin size={15} />
              Karnataka, India
              <i />
              {new Date(now).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                timeZone: 'Asia/Kolkata',
              })}
            </div>
          </div>
          <div className="actions">
            {overview ? (
              <button className="btn" onClick={() => show('feed')}>
                <Satellite />
                NASA FIRMS
                <i className={'status ' + (feed?.status === 'current' ? '' : 'off')} />
              </button>
            ) : (
              <Export page={page} />
            )}
            {['Overview', 'Incidents'].includes(page) ? (
              <button className="btn primary" onClick={() => show('new')}>
                <Plus />
                New report
              </button>
            ) : page === 'Inventory' ? (
              <button className="btn primary" onClick={() => show('depot', state.depots[0].id)}>
                <Plus />
                Add stock
              </button>
            ) : page === 'Dispatches' ? (
              <button className="btn primary" onClick={() => show('request')}>
                <Plus />
                Request kits
              </button>
            ) : null}
          </div>
        </div>
        {overview ? (
          <>
            <div className="hero">
              <div className="enter map-shell">
                <Terrain {...{ state, feed, highlight, fly }} open={show} onHover={setHighlight} />
              </div>
              <Summary highlight={highlight} setHighlight={setHighlight} />
            </div>
            <Metrics />
            <div className="lower">
              <Reveal>
                <Dispatches compact />
              </Reveal>
              <Reveal>
                <Inventory compact />
              </Reveal>
            </div>
            <Reveal>
              <History compact />
            </Reveal>
          </>
        ) : (
          <div className="enter">
            {page === 'Incidents' ? (
              <Incidents />
            ) : page === 'Inventory' ? (
              <Inventory />
            ) : page === 'Dispatches' ? (
              <Dispatches />
            ) : (
              <History />
            )}
          </div>
        )}
      </main>
      <footer className="wrap">
        <span>
          <img src="/mark.svg" alt="" />
          ReliefGrid
        </span>
        <button onClick={() => show('about')}>
          Response exercise · About the data <ArrowUpRight size={15} />
        </button>
      </footer>
      {panel && (
        <Drawer
          key={panel.type + (panel.type === 'depot' ? '' : panel.id || '')}
          {...{ panel, error, busy }}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={18} />
          {toast}
        </div>
      )}
    </Desk.Provider>
  )
}

createRoot(document.querySelector('#root')).render(<App />)
