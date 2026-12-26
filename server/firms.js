import Papa from 'papaparse'
import archive from '../shared/archive.json' with { type: 'json' }
import { validCoords, point, period } from '../shared/model.js'
export function parseCSV(csv) {
  const { data, meta } = Papa.parse(csv.trim(), { header: true, skipEmptyLines: true })
  if (
    !['latitude', 'longitude', 'acq_date', 'acq_time', 'instrument', 'satellite'].every((k) =>
      meta.fields.includes(k),
    )
  )
    throw Error('Invalid FIRMS response')
  const seen = new Map()
  for (const row of data) {
    const { acq_date: date, acq_time: raw, satellite, instrument } = row
    if (
      !satellite ||
      !instrument ||
      !row.latitude?.trim() ||
      !row.longitude?.trim() ||
      !/^\d{1,4}$/.test(raw) ||
      !/^\d{4}-\d\d-\d\d$/.test(date)
    )
      continue
    const time = raw.padStart(4, '0'),
      at = Date.parse(date + 'T' + time.slice(0, 2) + ':' + time.slice(2) + ':00Z')
    const lat = Number(row.latitude),
      lng = Number(row.longitude)
    if (
      !validCoords({ lat, lng }) ||
      !Number.isFinite(at) ||
      new Date(at).toISOString().slice(0, 10) !== date
    )
      continue
    const id = [satellite, instrument, at, lat, lng].join('_')
    seen.set(id, {
      id,
      lat,
      lng,
      at,
      satellite,
      instrument,
      source: 'NASA FIRMS',
      confidence: { l: 'Low', n: 'Nominal', h: 'High' }[row.confidence] || row.confidence || 'Unknown',
      power: row.frp && Number.isFinite(+row.frp) ? +row.frp : null,
    })
  }
  return [...seen.values()].sort((a, b) => b.at - a.at)
}
export async function upsertRows(collection, rows) {
  if (!rows.length) return 0
  const res = await collection.bulkWrite(
    rows.map((row) => ({
      updateOne: {
        filter: { _id: row.id },
        update: { $set: { ...row, location: point(row), acquired: new Date(row.at) } },
        upsert: true,
      },
    })),
    { ordered: false },
  )
  return res.upsertedCount
}
export function findNearby(collection, incident, km, hours) {
  const [from, to] = period(incident, hours)
  return collection
    .find(
      {
        location: { $nearSphere: { $geometry: point(incident), $maxDistance: km * 1000 } },
        at: { $gte: from, $lte: to },
      },
      { projection: { _id: 0, location: 0, acquired: 0 } },
    )
    .limit(100)
    .toArray()
}
let cached,
  checking,
  expires = 0
export async function feed(storage) {
  const key = process.env.FIRMS_MAP_KEY
  if (!key) return archive
  if (Date.now() < expires) return cached
  if (checking) return checking
  checking = (async () => {
    try {
      // Fixed area and period. No user-controlled parameters reach NASA.
      const url =
        'https://firms.modaps.eosdis.nasa.gov/api/area/csv/' + key + '/VIIRS_NOAA20_NRT/74,11,78,16/3'
      const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(12000) })
      if (!response.ok) throw Error()
      const rows = parseCSV(await response.text())
      if (storage.observations) await upsertRows(storage.observations, rows)
      cached = { rows, at: Date.now(), status: 'current' }
      expires = Date.now() + 900000
    } catch {
      // Fetch errors can contain the credential-bearing URL.
      cached =
        cached?.status === 'current' || cached?.status === 'stale'
          ? { ...cached, status: 'stale' }
          : archive
      expires = Date.now() + 120000
    } finally {
      checking = null
    }
    return cached
  })()
  return checking
}
