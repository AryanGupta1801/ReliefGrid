import { near } from '../shared/model.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseCSV, upsertRows, findNearby } from '../server/firms.js'
import { point } from '../shared/model.js'
import { MongoClient } from 'mongodb'
import { mongoStore } from '../server/store.js'
import { randomUUID } from 'node:crypto'
const csv = `latitude,longitude,acq_date,acq_time,satellite,instrument,confidence,frp
12.961,77.60,2026-02-01,724,N20,VIIRS,n,3.4
12.961,78.60,2026-02-01,0724,N20,VIIRS,l,5.1
12.961,77.60,2026-02-01,1200,N21,VIIRS,h,4.1
12.961,77.60,2026-02-01,0724,N20,VIIRS,n,3.6`
const incident = { lat: 12.96, lng: 77.6, at: Date.parse('2026-02-01T07:30Z') }
test('stable IDs deduplicate overpasses and preserve UTC and GeoJSON axis order', () => {
  const rows = parseCSV(csv)
  assert.equal(rows.length, 3)
  const matches = near(rows, incident, 1, 0.5)
  assert.equal(matches.length, 1)
  assert.deepEqual(point(matches[0]).coordinates, [77.6, 12.961])
  assert.equal(new Date(matches[0].at).toISOString(), '2026-02-01T07:24:00.000Z')
  assert.equal(matches[0].power, 3.6)
})
test('bad dates, empty latitude, and non-CSV upstream responses cannot create detections', () => {
  const bad =
    csv.split('\n')[0] + '\n,77.6,2026-03-01,724,N20,VIIRS,h,1\n12,77,2026-02-31,900,N21,VIIRS,n,3'
  assert.deepEqual(parseCSV(bad), [])
  assert.throws(() => parseCSV('service unavailable'))
})
test(
  'MongoDB geospatial import, time filtering and conflicting writers',
  { skip: !process.env.TEST_MONGODB_URI },
  async () => {
    const client = new MongoClient(process.env.TEST_MONGODB_URI, { dbName: 'test_' + randomUUID() })
    try {
      const store = await mongoStore(client)
      const rows = parseCSV(csv)
      // Keep fixtures within the 14-day retention window.
      const offset = Date.now() - incident.at - 86400000
      rows.forEach((r) => {
        r.at += offset
        r.id = r.id + '_' + offset
      })
      assert.equal(await upsertRows(store.observations, rows), 3)
      assert.equal(await upsertRows(store.observations, rows), 0)
      const found = await findNearby(
        store.observations,
        { ...incident, at: incident.at + offset },
        1,
        0.5,
      )
      assert.equal(found.length, 1)
      assert.equal(found[0].power, 3.6)
      assert.ok(await store.save('demo', { rev: 0 }))
      const results = await Promise.all([
        store.save('demo', { rev: 1 }, 0),
        store.save('demo', { rev: 1 }, 0),
      ])
      assert.equal(results.filter(Boolean).length, 1)
      assert.equal((await store.load('demo')).etag, 1)
    } finally {
      await client.db().dropDatabase()
      await client.close()
    }
  },
)
