import { kinds, levels, allocation, open, validCoords } from './model.js'
export class Validation extends Error {}
export function ensure(test, message = 'Invalid request.') {
  if (!test) throw new Validation(message)
}
const clean = (value, max, min = 1) => {
  ensure(
    typeof value === 'string' && value.trim().length >= min && value.trim().length <= max,
    `Use between ${min} and ${max} characters.`,
  )
  return value.trim()
}
function quantity(n) {
  ensure(Number.isInteger(n) && n > 0 && n <= 10000, 'Enter a whole number from 1 to 10,000.')
  return n
}
const byId = (items, id) => {
  const item = items.find((i) => i.id === id)
  ensure(item, 'That record could not be found. Refresh your workspace.')
  return item
}

export function seed(now = Date.now()) {
  const before = (m) => now - 60000 * m
  const incidents = [
    [
      'hill',
      'Hill Road fire',
      'Bhadra Wildlife Sanctuary',
      'fire',
      0,
      13.584,
      75.658,
      12,
      'Fire is spreading along the forest edge. Twenty households near Hill Road need basic relief kits at the assembly point.',
      'Confirmed',
    ],
    [
      'river',
      'Tunga River flooding',
      'Thirthahalli',
      'flood',
      1,
      13.699,
      75.324,
      28,
      'Rising water has cut access to the lower streets. Relief teams are moving families to the school.',
      'Confirmed',
    ],
    [
      'ghat',
      'Ghat road landslide',
      'Kemmannagundi',
      'landslide',
      1,
      13.556,
      75.806,
      47,
      'A slope has collapsed above a bend in the approach road. Check access with the road crew.',
      'Reported',
    ],
    [
      'forest',
      'Grassland fire',
      'Tarikere',
      'grass',
      2,
      13.77,
      75.773,
      85,
      'Dry grass is burning along a farm boundary. A field team is checking the northern edge.',
      'Confirmed',
    ],
    [
      'plume',
      'Smoke sighting',
      'Sakrebailu',
      'smoke',
      2,
      13.797,
      75.468,
      133,
      'A lookout reported smoke above the upper ridge. The source is still unknown.',
      'Reported',
    ],
  ].map(([id, title, place, kind, level, lat, lng, age, details, status]) => ({
    id,
    title,
    place,
    kind,
    level,
    lat,
    lng,
    at: before(age),
    details,
    status,
    example: true,
    links: [],
  }))
  const depots = [
    { id: 'lake', name: 'Lakkavalli', lat: 13.719, lng: 75.63, stock: 12, initial: 12 },
    { id: 'east', name: 'Tarikere', lat: 13.687, lng: 75.817, stock: 18, initial: 24 },
    { id: 'west', name: 'Koppa', lat: 13.546, lng: 75.396, stock: 46, initial: 60 },
    { id: 'north', name: 'Bhadravathi', lat: 13.831, lng: 75.678, stock: 36, initial: 36 },
  ]
  const requests = [
    { id: 'RG-103', incident: 'hill', qty: 20, stage: 'Requested', at: before(9), loads: [] },
    {
      id: 'RG-102',
      incident: 'river',
      qty: 14,
      stage: 'In transit',
      at: before(22),
      loads: [{ depot: 'west', stage: 'In transit', qty: 14 }],
    },
    {
      id: 'RG-101',
      incident: 'forest',
      qty: 6,
      stage: 'Delivered',
      at: before(69),
      loads: [{ depot: 'east', stage: 'Delivered', qty: 6 }],
    },
  ]
  const events = [
    [9, '20 kits requested for Hill Road fire', 'hill'],
    [11, 'Hill Road fire confirmed', 'hill'],
    [12, 'Hill Road fire reported', 'hill'],
    [15, '14 kits dispatched from Koppa', 'river'],
    [22, '14 kits requested for Tunga River flooding', 'river'],
    [28, 'Tunga River flooding reported', 'river'],
    [34, '6 kits delivered to Grassland fire', 'forest'],
    [47, 'Ghat road landslide reported', 'ghat'],
    [69, '6 kits requested for Grassland fire', 'forest'],
    [85, 'Grassland fire reported', 'forest'],
    [133, 'Smoke sighting reported', 'plume'],
  ].map(([m, message, incident]) => ({ message, incident, at: before(m) }))
  const samples = [
    ['N20', 13.582, 75.652, 43],
    ['N21', 13.597, 75.674, 105],
    ['N20', 13.767, 75.758, 149],
    ['N21', 13.809, 75.491, 150],
  ].map(([satellite, lat, lng, m], i) => ({
    id: 'example-' + i,
    source: 'Exercise',
    satellite,
    instrument: 'VIIRS',
    at: before(m),
    lat,
    lng,
    confidence: 'Nominal',
    power: [6.7, 3.1, 2.7, 1.5][i],
  }))
  return { incidents, depots, requests, events, samples, rev: 0, started: now }
}
export function change(db, cmd, observations = [], now = Date.now()) {
  const { incidents, requests, depots } = db
  const { action, id } = cmd
  const log = (message, incident) => {
    db.events.unshift({ message, at: now, incident })
    db.events.length = Math.min(250, db.events.length)
  }
  if (action === 'reset') return seed(now)
  if (action === 'report') {
    ensure(incidents.length < 160, 'This workspace is full. Export your data and reset the exercise.')
    const { kind, level, lat, lng } = cmd
    ensure(
      Object.hasOwn(kinds, kind) &&
        levels.includes(levels[level]) &&
        Number.isInteger(level) &&
        validCoords(cmd),
      'Check the incident type, severity and coordinates.',
    )
    const i = {
      id: crypto.randomUUID(),
      title: clean(cmd.title, 65, 3),
      place: clean(cmd.place, 65, 2),
      details: clean(cmd.details ?? '', 600, 0),
      kind,
      level,
      lat,
      lng,
      status: 'Reported',
      at: now,
      links: [],
    }
    incidents.unshift(i)
    log(i.title + ' reported', i.id)
  } else if (action === 'restock') {
    const d = byId(depots, id),
      qty = quantity(cmd.qty)
    ensure(d.stock + qty <= 50000, 'Depot storage limit reached.')
    d.stock += qty
    d.initial = Math.max(d.initial, d.stock)
    log(`${qty} kits added at ${d.name}`)
  } else if (['confirm', 'resolve', 'request', 'link'].includes(action)) {
    const i = byId(incidents, id)
    ensure(i.status !== 'Resolved', 'Incident already resolved.')
    if (action === 'confirm') {
      ensure(i.status === 'Reported', 'Incident already confirmed.')
      i.status = 'Confirmed'
      log(i.title + ' confirmed', id)
    } else if (action === 'link') {
      const index = i.links.findIndex((o) => o.id === cmd.observation)
      if (index >= 0) i.links.splice(index, 1)
      else {
        ensure(i.links.length < 40, 'Review your existing links first.')
        i.links.push(byId(observations, cmd.observation))
      }
      log((index < 0 ? 'Detection linked to ' : 'Detection unlinked from ') + i.title, id)
    } else {
      ensure(!requests.some((r) => r.incident === id && open(r)), 'Finish the open request first.')
      if (action === 'resolve') {
        i.status = 'Resolved'
        log(i.title + ' resolved', id)
      } else {
        ensure(i.status === 'Confirmed', 'Confirm the incident first.')
        ensure(requests.length < 400, 'Reset this exercise to add more requests.')
        const qty = quantity(cmd.qty)
        requests.unshift({
          id: 'RG-' + (101 + requests.length),
          incident: id,
          qty,
          stage: 'Requested',
          at: now,
          loads: [],
        })
        log(`${qty} kits requested for ${i.title}`, id)
      }
    }
  } else {
    const r = byId(requests, id),
      i = byId(incidents, r.incident)
    ensure(open(r), 'Request already closed.')
    if (action === 'reserve') {
      ensure(r.stage === 'Requested', 'Request already reserved.')
      const { plan, left } = allocation(depots, i, r.qty)
      ensure(!left, `Short by ${left} kits. Add stock before reserving.`)
      for (const l of plan) byId(depots, l.depot).stock -= l.qty
      r.loads = plan
      r.stage = 'Reserved'
      log(`${r.qty} kits reserved for ${i.title}`, i.id)
    } else if (action === 'cancel') {
      ensure(
        ['Requested', 'Reserved'].includes(r.stage),
        'Cannot cancel once a shipment has left a depot.',
      )
      for (const l of r.loads) {
        byId(depots, l.depot).stock += l.qty
        l.stage = 'Cancelled'
      }
      r.stage = 'Cancelled'
      log(r.id + ' cancelled for ' + i.title, i.id)
    } else {
      const l = r.loads.find((l) => l.depot === cmd.depot)
      ensure(l, 'Select a shipment.')
      const send = action === 'dispatch'
      ensure(
        (send && l.stage === 'Reserved') || (action === 'deliver' && l.stage === 'In transit'),
        'Invalid shipment transition.',
      )
      l.stage = send ? 'In transit' : 'Delivered'
      r.stage = r.loads.every((load) => load.stage === 'Delivered') ? 'Delivered' : 'In transit'
      log(
        `${l.qty} kits ${send ? 'dispatched from ' + byId(depots, l.depot).name : 'delivered to ' + i.title}`,
        i.id,
      )
    }
  }
  return db
}
