import { useState, useRef, useEffect, useContext } from 'react'
import {
  ArrowUpRight,
  ArrowRight,
  ArrowDownToLine,
  ChevronRight,
  Warehouse,
  Search,
  Check,
  SlidersHorizontal,
} from 'lucide-react'
import { age, coords, formatTime, total, download, utc } from './util'
import { levels, kinds } from '../shared/model'
import { Art } from './Art'
import { Desk, ID } from './context'
import { Pic, Severity, Stage, Select } from './Common'

export function Reveal({ children }) {
  const el = useRef()
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.current.classList.add('seen')
          observer.disconnect()
        }
      },
      { threshold: 0.05 },
    )
    observer.observe(el.current)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={el} className="reveal">
      {children}
    </div>
  )
}
export function Export({ page }) {
  const { state } = useContext(Desk)
  const data = () =>
    page === 'Incidents'
      ? state.incidents.map(({ title, place, kind, level, at, lat, lng, status, details, links }) => ({
          title,
          place,
          type: kinds[kind],
          severity: levels[level],
          time: utc(at),
          lat,
          lng,
          status,
          details,
          detections: links.length,
        }))
      : page === 'Inventory'
        ? state.depots
        : page === 'Activity'
          ? state.events.map((e) => ({ time: utc(e.at), event: e.message }))
          : state.requests.flatMap((r) =>
              (r.loads.length ? r.loads : [{ qty: r.qty }]).map((l) => ({
                request: r.id,
                incident: ID(state.incidents, r.incident).title,
                time: utc(r.at),
                stage: l.stage || r.stage,
                depot: ID(state.depots, l.depot)?.name,
                qty: l.qty,
              })),
            )
  return (
    <button className="btn" onClick={() => download(data(), page)}>
      <ArrowDownToLine />
      Export CSV
    </button>
  )
}
export function Summary({ highlight, setHighlight }) {
  const { active, show, go } = useContext(Desk)
  const [menu, setMenu] = useState(false),
    [filter, setFilter] = useState('All')
  const list = active.filter((i) => filter === 'All' || levels[i.level] === filter)
  return (
    <section className="panel summary enter">
      <div className="panel-head">
        <h2>
          Active incidents <b>{list.length}</b>
        </h2>
        <div
          className="relative"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false)
          }}
        >
          <button
            aria-label="Filter severity"
            className={'square filter ' + (filter !== 'All' ? 'selected' : '')}
            onClick={() => setMenu(!menu)}
          >
            <SlidersHorizontal size={17} />
          </button>
          {menu && (
            <aside className="menu">
              {['All', ...levels].map((l) => (
                <button
                  key={l}
                  onClick={() => {
                    setMenu(false)
                    setFilter(l)
                  }}
                >
                  {l === 'All' ? 'All severities' : l}
                  {l === filter && <Check size={15} />}
                </button>
              ))}
            </aside>
          )}
        </div>
      </div>
      <div className="rows">
        {list.slice(0, 5).map((i) => (
          <button
            key={i.id}
            className={'incident-row ' + (highlight === i.id ? 'active' : '')}
            onMouseEnter={() => setHighlight(i.id)}
            onMouseLeave={() => setHighlight(null)}
            onFocus={() => setHighlight(i.id)}
            onBlur={() => setHighlight(null)}
            onClick={() => {
              setHighlight(null)
              show('incident', i.id)
            }}
          >
            <Pic i={i} />
            <div className="row-main">
              <h3>{i.title}</h3>
              <small>{i.place}</small>
            </div>
            <div className="row-side">
              <Severity level={i.level} />
              <time>{age(i.at)}</time>
            </div>
          </button>
        ))}
        {!list.length && <p className="empty">No active incidents in this view.</p>}
      </div>
      <button className="view-all" onClick={() => go('Incidents')}>
        View all incidents <ArrowRight size={16} />
      </button>
    </section>
  )
}
export function Metrics() {
  const { state, active, feed, show, go } = useContext(Desk)
  const rolling = state.requests.flatMap((r) => r.loads).filter((l) => l.stage === 'In transit')
  const values = [
    [
      'Active incidents',
      active.length,
      active.filter((i) => i.level === 0).length + ' critical',
      () => go('Incidents'),
    ],
    [
      'FIRMS hotspots',
      feed?.at ? feed.rows.length : '—',
      feed?.status === 'archive'
        ? 'Archive · Dec 2026'
        : feed?.at
          ? 'Regional · 3 days'
          : feed
            ? 'Feed unavailable'
            : 'Connecting…',
      () => show('feed'),
    ],
    [
      'Available kits',
      total(state.depots, 'stock'),
      'Across ' + state.depots.length + ' depots',
      () => go('Inventory'),
    ],
    [
      'Kits in transit',
      total(rolling, 'qty'),
      rolling.length + ' shipment' + (rolling.length === 1 ? '' : 's'),
      () => go('Dispatches'),
    ],
  ]
  return (
    <Reveal>
      <div className="metrics">
        {values.map(([label, note, sub, fn], j) => (
          <button key={label} className={'panel metric art' + j} onClick={fn}>
            <span>{label}</span>
            <strong>{note}</strong>
            <small>{sub}</small>
            <Art index={j} />
          </button>
        ))}
      </div>
    </Reveal>
  )
}
export function Incidents() {
  const { state, show } = useContext(Desk)
  const [search, setSearch] = useState(''),
    [status, setStatus] = useState('All statuses'),
    [level, setLevel] = useState('All severities')
  const rows = state.incidents.filter(
    (i) =>
      (i.title + ' ' + i.place + ' ' + kinds[i.kind]).toLowerCase().includes(search.toLowerCase()) &&
      (status === 'All statuses' || i.status === status) &&
      (level === 'All severities' || levels[i.level] === level),
  )
  return (
    <section className="panel">
      <div className="tools">
        <label className="search">
          <Search size={17} />
          <input
            value={search}
            placeholder="Search incidents"
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <Select
          name="Status"
          value={status}
          options={['All statuses', 'Reported', 'Confirmed', 'Resolved']}
          change={setStatus}
        />
        <Select
          name="Severity"
          value={level}
          options={['All severities', ...levels]}
          change={setLevel}
        />
      </div>
      {rows.map((i) => (
        <button key={i.id} className="full-row" onClick={() => show('incident', i.id)}>
          <Pic i={i} />
          <div className="row-main">
            <h3>{i.title}</h3>
            <small>
              {i.place} · {kinds[i.kind]}
            </small>
          </div>
          <Severity level={i.level} />
          <Stage value={i.status} />
          <time>{age(i.at)}</time>
          <ChevronRight size={17} />
        </button>
      ))}
      {!rows.length && <p className="empty">No incidents match these filters.</p>}
    </section>
  )
}
function PanelTitle({ title, to }) {
  const { go } = useContext(Desk)
  return (
    <div className="panel-head">
      <h2>{title}</h2>
      {to && (
        <button className="link" onClick={() => go(to)}>
          View all <ArrowUpRight size={16} />
        </button>
      )}
    </div>
  )
}
export function Dispatches({ compact = false }) {
  const { state, show } = useContext(Desk)
  const [filter, setFilter] = useState('All stages')
  const list = state.requests.filter((r) => filter === 'All stages' || filter === r.stage)
  return (
    <section className="panel requests">
      {compact ? (
        <PanelTitle title="Recent requests" to="Dispatches" />
      ) : (
        <div className="tools">
          <h2>Kit requests</h2>
          <Select
            name="Filter stage"
            value={filter}
            options={['All stages', 'Requested', 'Reserved', 'In transit', 'Delivered', 'Cancelled']}
            change={setFilter}
          />
        </div>
      )}
      <div className="table-head">
        <span>Incident</span>
        <span>Quantity</span>
        <span>Status</span>
      </div>
      {list.slice(0, compact ? 3 : undefined).map((r) => (
        <button key={r.id} className="request-row" onClick={() => show('shipment', r.id)}>
          <div className="row-main">
            <h3>{ID(state.incidents, r.incident).title}</h3>
            <small>
              {r.id} · {age(r.at)}
            </small>
          </div>
          <strong>{r.qty} kits</strong>
          <Stage value={r.stage} />
          <ChevronRight size={17} />
        </button>
      ))}
      {!list.length && <p className="empty">No requests in this stage.</p>}
    </section>
  )
}
export function Inventory({ compact = false }) {
  const { state, show } = useContext(Desk)
  const reserved = (d) =>
    total(
      state.requests.flatMap((r) => r.loads.filter((l) => l.depot === d.id && l.stage === 'Reserved')),
      'qty',
    )
  const depots = state.depots.map((d) => (
    <button
      className={'stock ' + (compact ? '' : 'panel')}
      key={d.id}
      onClick={() => show('depot', d.id)}
    >
      {!compact && <Warehouse size={28} />}
      <div>
        <h3>{d.name}</h3>
        {!compact && (
          <small>
            {coords(d)} · {reserved(d)} reserved
          </small>
        )}
      </div>
      <div className="bar">
        <i style={{ '--stock': Math.min(100, (d.stock / Math.max(d.initial, 1)) * 100) + '%' }} />
      </div>
      <strong>{d.stock} kits</strong>
      <ChevronRight size={16} />
    </button>
  ))
  return compact ? (
    <section className="panel inventory">
      <PanelTitle title="Depot stock" to="Inventory" />
      {depots}
    </section>
  ) : (
    <div className="inventory-list">
      {depots}
      <div className="muted">
        Bars show available kits relative to each depot’s peak stock in this exercise. Select a depot to
        receive stock.
      </div>
    </div>
  )
}
export function History({ compact = false }) {
  const { state, show } = useContext(Desk)
  return (
    <section className="panel history">
      <PanelTitle
        title={compact ? 'Latest activity' : 'Workspace history'}
        to={compact ? 'Activity' : null}
      />
      {state.events.slice(0, compact ? 4 : undefined).map((e, n) => (
        <button
          key={n}
          disabled={!e.incident}
          className="history-item"
          onClick={() => show('incident', e.incident)}
        >
          <span className="dot" />
          <span>{e.message}</span>
          <time>{compact ? age(e.at) : formatTime(e.at)}</time>
        </button>
      ))}
    </section>
  )
}
