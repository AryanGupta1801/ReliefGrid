import { useState, useRef, useEffect, useLayoutEffect, useContext } from 'react'
import {
  MapPin,
  ArrowUpRight,
  ArrowRight,
  ArrowDownToLine,
  Satellite,
  Plus,
  X,
  ChevronRight,
  Boxes,
  MapPinned,
  RotateCcw,
  Check,
} from 'lucide-react'
import { api, age, coords, formatTime, download, utc } from './util'
import { levels, open, allocation, kinds, region, distance } from '../shared/model'
import Terrain from './Terrain'
import { Desk, ID } from './context'
import { Severity, Stage, Select } from './Common'
import { History } from './Pages'

export function Drawer({ panel, error, busy }) {
  const { show, state } = useContext(Desk)
  const { type, id } = panel,
    el = useRef()
  const heading = {
    incident: 'Incident details',
    shipment: 'Kit request',
    new: 'New report',
    depot: 'Depot inventory',
    feed: 'NASA FIRMS',
    observation: 'Satellite detection',
    about: 'Demo workspace',
    request: 'Request kits',
    updates: 'Notifications',
  }
  useLayoutEffect(() => {
    const d = el.current
    d.showModal()
    document.body.classList.add('panel-open')
    return () => {
      d.close()
      document.body.classList.remove('panel-open')
    }
  }, [])
  const close = () => {
    if (!busy) show(null)
  }
  const missing =
    (type === 'shipment' && !ID(state.requests, id)) || (type === 'incident' && !ID(state.incidents, id))
  return (
    <dialog
      ref={el}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      aria-labelledby="drawer-heading"
      onClick={(e) => {
        if (e.target === el.current && e.clientX < el.current.getBoundingClientRect().left) close()
      }}
    >
      <div className="drawer-head">
        <h2 id="drawer-heading">{heading[type]}</h2>
        <button aria-label="Close" onClick={close} className="square">
          <X />
        </button>
      </div>
      <div className="drawer-body">
        {missing ? (
          <p>Record unavailable. Close to view the latest workspace.</p>
        ) : type === 'incident' ? (
          <Incident id={id} />
        ) : type === 'new' ? (
          <NewReport from={id} />
        ) : type === 'depot' ? (
          <Depot id={id} />
        ) : type === 'shipment' ? (
          <Shipment id={id} />
        ) : type === 'feed' ? (
          <Feed />
        ) : type === 'observation' ? (
          <Observation id={id} />
        ) : type === 'request' ? (
          <Request id={id} />
        ) : type === 'updates' ? (
          <History />
        ) : (
          <About />
        )}
      </div>
      {(error || busy) && (
        <div className={'notice sticky ' + (error ? 'warn' : '')} role="status">
          {error || 'Saving…'}
        </div>
      )}
    </dialog>
  )
}
function Incident({ id }) {
  const { state, show, send, locate, busy } = useContext(Desk)
  const i = ID(state.incidents, id),
    resolved = i.status === 'Resolved'
  const request = state.requests.find((r) => r.incident === id && open(r))
  const past = state.requests.filter((r) => r.incident === id && !open(r))
  const [resolve, setResolve] = useState(false)
  return (
    <>
      {i.example && (
        <div className="cover">
          <img src={'/images/' + i.kind + '.webp'} alt="" />
          <span>Exercise image</span>
        </div>
      )}
      <div className="line">
        <Severity level={i.level} />
        <Stage value={i.status} />
        <time>{age(i.at)}</time>
      </div>
      <h2 className="big">{i.title}</h2>
      <button className="link muted" onClick={() => locate(i)}>
        <MapPin size={16} />
        {i.place} · Show on map
        <ArrowUpRight size={15} />
      </button>
      <p>{i.details || 'No field notes recorded.'}</p>
      <div className="subinfo">
        {kinds[i.kind]} · {formatTime(i.at)}
        <br />
        {coords(i)}
      </div>
      {!resolved && (
        <section className="block">
          {i.status === 'Reported' ? (
            <button className="btn primary wide" disabled={busy} onClick={() => send('confirm', { id })}>
              <Check />
              Confirm incident
            </button>
          ) : request ? (
            <>
              <h3>Current kit request</h3>
              <Shipment id={request.id} embedded />
            </>
          ) : (
            <button className="btn primary wide" onClick={() => show('request', id)}>
              <Plus />
              Request kits
            </button>
          )}
        </section>
      )}
      {past.length > 0 && (
        <section className="block">
          <h3>Previous requests</h3>
          {past.map((r) => (
            <button className="between wide item" key={r.id} onClick={() => show('shipment', r.id)}>
              {r.id} · {r.qty} kits
              <Stage value={r.stage} />
              <ChevronRight size={16} />
            </button>
          ))}
        </section>
      )}
      <Matches incident={i} />
      {!resolved && !request && (
        <section className="block">
          {resolve ? (
            <>
              <p>
                Mark this incident as resolved? It will leave the active map and stay in incident
                history.
              </p>
              <div className="line">
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={() => {
                    send('resolve', { id })
                    setResolve(false)
                  }}
                >
                  Mark resolved
                </button>
                <button className="btn" onClick={() => setResolve(false)}>
                  Keep open
                </button>
              </div>
            </>
          ) : (
            <button className="btn wide" onClick={() => setResolve(true)}>
              Resolve incident
            </button>
          )}
        </section>
      )}
    </>
  )
}
function Reading({ o }) {
  return (
    <div className="reading">
      <strong>
        {o.satellite} · {o.instrument}
      </strong>{' '}
      <small>
        {o.source}
        {o.km != null ? ' · ' + o.km.toFixed(1) + ' km' : ''}
      </small>
      <small>
        {utc(o.at)} · {o.power ?? '—'} MW
      </small>
      <small>
        {coords(o)} · {o.confidence} confidence
      </small>
    </div>
  )
}
function Matches({ incident: i }) {
  const { send, busy, locate, feed } = useContext(Desk)
  const [km, setKm] = useState('5'),
    [hours, setHours] = useState('24'),
    [match, setMatch] = useState(null)
  useEffect(() => {
    let current = true
    setMatch(null)
    api('?near=' + i.id + '&km=' + km + '&hours=' + hours)
      .then((result) => {
        if (current) setMatch(result)
      })
      .catch(() => {
        if (current) setMatch({ status: 'unavailable', rows: [] })
      })
    return () => {
      current = false
    }
  }, [km, hours, i.id, feed?.at])
  const row = (o, linked) => (
    <div className="item" key={o.id}>
      <button onClick={() => locate(o)}>
        <Reading o={{ ...o, km: distance(o, i) }} />
      </button>
      {i.status !== 'Resolved' && (
        <button
          className="btn sm"
          disabled={busy}
          onClick={() => send('link', { id: i.id, observation: o.id })}
        >
          {linked ? 'Unlink' : 'Link'}
        </button>
      )}
    </div>
  )
  const filtered = match?.rows.filter((o) => !ID(i.links, o.id))
  return (
    <section className="block">
      {i.links.length > 0 && (
        <>
          <h3>Linked observations</h3>
          {i.links.map((o) => row(o, true))}
        </>
      )}
      <h3 className="line">
        <Satellite size={18} /> Nearby detections
      </h3>
      <p>
        Search either side of the report time. Exercise readings are simulated. Heat alone cannot confirm
        a fire.
      </p>
      <div className="line">
        <Select
          name="Distance"
          value={km + ' km'}
          options={[1, 5, 10, 25, 50].map((k) => k + ' km')}
          change={(k) => setKm(k.split(' ')[0])}
        />
        <Select
          name="Time window"
          value={'± ' + hours + ' h'}
          options={[1, 6, 24, 48, 72].map((k) => '± ' + k + ' h')}
          change={(k) => setHours(k.split(' ')[1])}
        />
      </div>
      {match && match.status !== 'current' && (
        <p>
          NASA feed{' '}
          {match.status === 'archive'
            ? 'showing archived data from 24–26 Dec 2026'
            : match.status === 'stale'
              ? 'showing cached data'
              : 'unavailable'}
          .
        </p>
      )}
      {!match ? (
        <p>Checking observations…</p>
      ) : filtered.length ? (
        filtered.map((o) => row(o, false))
      ) : (
        <p>No other detections in this window.</p>
      )}
    </section>
  )
}
function Shipment({ id, embedded = false }) {
  const { state, send, busy, show } = useContext(Desk)
  const r = ID(state.requests, id),
    i = ID(state.incidents, r.incident)
  const { plan, left } = allocation(state.depots, i, r.qty)
  const hold = r.stage === 'Requested'
  return (
    <div className="shipment">
      {!embedded && (
        <>
          <button className="link" onClick={() => show('incident', i.id)}>
            {i.title}
            <ArrowUpRight size={16} />
          </button>
          <h2 className="big">{r.qty} relief kits</h2>
        </>
      )}
      <div className="line">
        <strong>
          {r.id}
          {embedded ? ' · ' + r.qty + ' kits' : ''}
        </strong>
        <Stage value={r.stage} />
        <time>{age(r.at)}</time>
      </div>
      {hold && <p>Nearest available stock by straight-line distance</p>}
      {(hold ? plan : r.loads).map((l) => {
        const d = ID(state.depots, l.depot),
          reserve = l.stage === 'Reserved'
        return (
          <div className="item" key={d.id}>
            <div>
              <strong>
                {d.name} · {l.qty} kits
              </strong>
              <small>
                {distance(d, i).toFixed(1)} km · {hold ? d.stock + ' in stock' : l.stage}
              </small>
            </div>
            {!hold && (reserve || l.stage === 'In transit') && (
              <button
                className="btn sm"
                disabled={busy}
                onClick={() => send(reserve ? 'dispatch' : 'deliver', { id, depot: d.id })}
              >
                {reserve ? 'Dispatch' : 'Mark delivered'}
              </button>
            )}
          </div>
        )
      })}
      {hold &&
        (left ? (
          <div className="notice warn">
            Short by {left} kits.{' '}
            <button className="link" onClick={() => show('depot', state.depots[0].id)}>
              Add stock
            </button>
          </div>
        ) : (
          <button className="btn primary wide" disabled={busy} onClick={() => send('reserve', { id })}>
            <Boxes />
            Reserve {r.qty} kits
          </button>
        ))}
      {['Requested', 'Reserved'].includes(r.stage) && (
        <button className="subtle" disabled={busy} onClick={() => send('cancel', { id })}>
          {hold ? 'Cancel request' : 'Cancel reservation & restore stock'}
        </button>
      )}
      {r.stage === 'In transit' && <p>Cancellation is locked because a shipment has left the depot.</p>}
    </div>
  )
}
function Request({ id }) {
  const { active, show, send, state, busy } = useContext(Desk)
  const options = active.filter(
    (i) => i.status === 'Confirmed' && !state.requests.some((r) => r.incident === i.id && open(r)),
  )
  const [value, set] = useState(id || options[0]?.id)
  return options.length ? (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        send('request', { id: value, qty: +e.target.qty.value }, (db) =>
          show('shipment', db.requests[0].id),
        )
      }}
    >
      <label>
        Confirmed incident
        <select value={value} onChange={(e) => set(e.target.value)}>
          {options.map((i) => (
            <option key={i.id} value={i.id}>
              {i.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Relief kits
        <input required type="number" name="qty" min="1" max="10000" placeholder="Number of kits" />
      </label>
      <p>
        Only confirmed incidents without an open request appear here. You’ll review stock before
        reserving.
      </p>
      <button className="btn primary wide" disabled={busy}>
        Create request
      </button>
    </form>
  ) : (
    <p>
      All confirmed incidents have an open request. Confirm another report or finish an existing request
      first.
    </p>
  )
}
function Depot({ id }) {
  const { state, send, busy, locate, show } = useContext(Desk)
  const [chosen, setChosen] = useState(id)
  const d = ID(state.depots, chosen)
  const rows = state.requests.filter(
    (r) => open(r) && r.loads.some((l) => l.depot === chosen && l.stage !== 'Delivered'),
  )
  return (
    <>
      <div className="cover">
        <img src="/images/supply.webp" alt="" />
        <span>Exercise image</span>
      </div>
      <label>
        Depot
        <select value={chosen} onChange={(e) => setChosen(e.target.value)}>
          {state.depots.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </label>
      <h2 className="big">{d.stock} kits available</h2>
      <button className="link" onClick={() => locate(d)}>
        <MapPin size={16} />
        {coords(d)} · Show on map
      </button>
      <form
        className="block"
        onSubmit={(e) => {
          e.preventDefault()
          send('restock', { id: chosen, qty: +e.target.qty.value }, () => show(null))
        }}
      >
        <label>
          Incoming relief kits
          <input type="number" name="qty" required min="1" max="10000" placeholder="Quantity received" />
        </label>
        <button className="btn primary wide" disabled={busy}>
          Add stock
        </button>
      </form>
      <section className="block">
        <h3>Open shipments</h3>
        {rows.length ? (
          rows.map((r) => (
            <button className="item wide" key={r.id} onClick={() => show('shipment', r.id)}>
              {r.id} · {ID(state.incidents, r.incident).title}
              <ChevronRight size={17} />
            </button>
          ))
        ) : (
          <p>No open shipments at this depot.</p>
        )}
      </section>
    </>
  )
}
function NewReport({ from }) {
  const { feed, state, send, show, busy } = useContext(Desk)
  const reading = ID(feed?.rows || [], from)
  const [point, setPoint] = useState({ lat: reading?.lat ?? region[0], lng: reading?.lng ?? region[1] })
  const [kind, setKind] = useState('fire')
  const update = (key, v) => setPoint({ ...point, [key]: v === '' ? '' : Number(v) })
  function submit(e) {
    e.preventDefault()
    const body = Object.fromEntries(new FormData(e.target))
    send('report', { ...body, kind, level: +body.level, ...point }, (db) =>
      show('incident', db.incidents[0].id),
    )
  }
  return (
    <form onSubmit={submit}>
      <div className="notice">
        Training workspace only. This report stays in your browser’s exercise and won’t contact emergency
        services. Use fictional details.
      </div>
      <label>
        Incident title
        <input name="title" required maxLength={65} minLength={3} placeholder="e.g. Ridge trail fire" />
      </label>
      <div className="split">
        <label>
          Type
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            {Object.entries(kinds).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Severity
          <select name="level" defaultValue="2">
            {levels.map((l, j) => (
              <option key={l} value={j}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Location name
        <input
          name="place"
          required
          maxLength={65}
          minLength={2}
          placeholder="Village, road or landmark"
        />
      </label>
      <label>Drop a pin or enter coordinates</label>
      <Terrain state={state} pick={point} onPick={setPoint} />
      <div className="split">
        <label>
          Latitude
          <input
            required
            type="number"
            min="-90"
            max="90"
            step="any"
            value={point.lat}
            onChange={(e) => update('lat', e.target.value)}
          />
        </label>
        <label>
          Longitude
          <input
            required
            type="number"
            min="-180"
            max="180"
            step="any"
            value={point.lng}
            onChange={(e) => update('lng', e.target.value)}
          />
        </label>
      </div>
      <label>
        Field notes
        <textarea name="details" maxLength={600} placeholder="What did you observe?" rows="3" />
      </label>
      <button className="btn primary wide" disabled={busy}>
        Submit report
      </button>
    </form>
  )
}
function Feed() {
  const { feed, show, locate, sync } = useContext(Desk)
  const [limit, setLimit] = useState(25),
    [waiting, setWaiting] = useState(false)
  const rows = feed?.rows || []
  return (
    <>
      <div className="line">
        <Satellite size={22} />
        <h3>NOAA-20 · VIIRS</h3>
      </div>
      <p>
        Satellite heat detections{' '}
        {feed?.status === 'archive'
          ? 'recorded from 24 to 26 Dec 2026'
          : 'from the last three calendar days'}{' '}
        in and around Karnataka (11–16° N, 74–78° E). These may include industrial heat sources. Each
        detection needs local verification.
      </p>
      {feed?.at ? (
        <>
          <div className="notice">
            {feed.status === 'archive' ? (
              'Archive from NASA FIRMS · 24–26 Dec 2026. Live updates are unavailable.'
            ) : (
              <>
                {feed.status === 'stale' ? 'Cached readings · Last successful update' : 'Retrieved'}{' '}
                {formatTime(feed.at)}. Checked every 15 minutes.
              </>
            )}
          </div>
          <div className="line">
            <button className="btn primary" onClick={() => locate({ all: true })}>
              <MapPinned />
              View region
            </button>
            <button
              className="btn"
              disabled={!rows.length}
              onClick={() =>
                download(
                  rows.map(({ id, at, ...r }) => ({ ...r, acquired: utc(at) })),
                  'FIRMS',
                )
              }
            >
              <ArrowDownToLine />
              CSV
            </button>
          </div>
          <section className="block">
            <h3>{rows.length} detections</h3>
            {rows.slice(0, limit).map((o) => (
              <button key={o.id} className="wide item" onClick={() => show('observation', o.id)}>
                <Reading o={o} />
                <ChevronRight size={17} />
              </button>
            ))}
            {rows.length > limit && (
              <button className="btn wide" onClick={() => setLimit(limit + 50)}>
                Show more
              </button>
            )}
          </section>
        </>
      ) : feed ? (
        <div className="notice warn">
          {feed.status === 'unconfigured'
            ? 'NASA FIRMS is not configured for this deployment.'
            : 'NASA FIRMS is temporarily unavailable.'}{' '}
          Local exercises remain available.{' '}
          <button
            className="link"
            disabled={waiting}
            onClick={async () => {
              setWaiting(true)
              await sync()
              setWaiting(false)
            }}
          >
            {waiting ? 'Checking…' : 'Check again'}
          </button>
        </div>
      ) : (
        <p>Checking NASA FIRMS…</p>
      )}
      <p>
        Data courtesy of{' '}
        <a href="https://firms.modaps.eosdis.nasa.gov/" target="_blank" rel="noreferrer">
          NASA FIRMS
        </a>
        . Satellite acquisition times use UTC. FRP is fire radiative power in megawatts.
      </p>
    </>
  )
}
function Observation({ id }) {
  const { feed, locate, show } = useContext(Desk)
  const o = ID(feed?.rows || [], id)
  return o ? (
    <>
      <Reading o={o} />
      <p>
        This reading indicates heat at the satellite’s overpass time. Check for a local report before
        confirming an incident.
      </p>
      <button className="btn wide" onClick={() => locate(o)}>
        <MapPin />
        View on map
      </button>
      <button className="btn wide primary" onClick={() => show('new', id)}>
        <Plus />
        Draft report here
      </button>
      <button className="subtle" onClick={() => show('feed')}>
        All FIRMS detections
      </button>
    </>
  ) : (
    <p>This reading is no longer in the current feed.</p>
  )
}
function About() {
  const { show, busy, send, go } = useContext(Desk)
  const [confirm, setConfirm] = useState(false)
  return (
    <>
      <div className="brand">
        <img src="/mark.svg" alt="" />
        ReliefGrid
      </div>
      <p>
        Built by{' '}
        <a href="https://heyaryan.vercel.app/projects/reliefgrid/" target="_blank" rel="noreferrer">
          Aryan Gupta
        </a>{' '}
        to explore how field teams can verify reports and coordinate relief supplies.
      </p>
      <div className="notice">
        This is an independent training exercise. All reports, images, depots and deliveries are
        simulated. No real alerts or supplies are sent.
      </div>
      <h3>Try a two-depot reservation</h3>
      <p>
        Open Hill Road fire and reserve 20 kits. Check which depots contribute. Cancel before dispatch to
        see the stock come back, or dispatch each shipment and record its delivery.
      </p>
      <button className="btn wide" onClick={() => show('incident', 'hill')}>
        Open Hill Road fire
        <ArrowRight />
      </button>
      <section className="block">
        <h3>Data and privacy</h3>
        <p>
          NASA FIRMS readings come from the actual satellite feed when available. Terrain uses Mapzen
          elevation and OpenStreetMap data via OpenFreeMap. Illustrative images are generated for the
          exercise.
        </p>
        <p>
          {import.meta.env.MODE === 'standalone'
            ? 'This edition saves the exercise in this browser for seven days after the last change.'
            : 'A cookie identifies your private workspace for seven days after the last change.'}{' '}
          Use fictional details only. Reset replaces the reports, inventory and history for this browser.
        </p>
      </section>
      {confirm ? (
        <div className="notice warn">
          Replace your changes with the starting scenario?
          <div className="line">
            <button
              className="btn primary"
              disabled={busy}
              onClick={() => send('reset', {}, () => go('Overview'))}
            >
              Reset now
            </button>
            <button className="btn" onClick={() => setConfirm(false)}>
              Keep changes
            </button>
          </div>
        </div>
      ) : (
        <button className="btn wide" onClick={() => setConfirm(true)}>
          <RotateCcw />
          Reset exercise
        </button>
      )}
    </>
  )
}
