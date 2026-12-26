import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seed, change } from '../shared/operations.js'
import { distance } from '../shared/model.js'

const id = 'RG-103'
const stocks = (db) => db.depots.map((d) => d.stock)
test('Hill Road allocates the nearest 12 + 8 and cancellation releases them exactly once', () => {
  const db = seed()
  const before = stocks(db)
  change(db, { action: 'reserve', id })
  assert.deepEqual(stocks(db), [0, 10, 46, 36])
  assert.deepEqual(
    db.requests[0].loads.map((l) => l.qty),
    [12, 8],
  )
  assert.throws(() => change(db, { action: 'reserve', id }), /already/)
  change(db, { action: 'cancel', id })
  assert.deepEqual(stocks(db), before)
  assert.throws(() => change(db, { action: 'cancel', id }), /closed/)
  assert.deepEqual(stocks(db), before)
})
test('first departure locks cancellation until both deliveries complete', () => {
  const db = seed()
  change(db, { action: 'reserve', id })
  assert.throws(() => change(db, { action: 'deliver', id, depot: 'lake' }))
  change(db, { action: 'dispatch', id, depot: 'lake' })
  assert.throws(() => change(db, { action: 'cancel', id }), /left/)
  change(db, { action: 'deliver', id, depot: 'lake' })
  assert.equal(db.requests[0].stage, 'In transit')
  assert.throws(() => change(db, { action: 'resolve', id: 'hill' }), /open/)
  change(db, { action: 'dispatch', id, depot: 'east' })
  change(db, { action: 'deliver', id, depot: 'east' })
  assert.equal(db.requests[0].stage, 'Delivered')
  change(db, { action: 'resolve', id: 'hill' })
  assert.equal(db.incidents[0].status, 'Resolved')
  assert.deepEqual(stocks(db), [0, 10, 46, 36])
})
test('insufficient stock leaves every depot intact, restock unlocks allocation', () => {
  const db = seed()
  change(db, { action: 'request', id: 'forest', qty: 120 })
  assert.throws(() => change(db, { action: 'reserve', id: 'RG-104' }), /Short by 8/)
  assert.deepEqual(stocks(db), [12, 18, 46, 36])
  change(db, { action: 'restock', qty: 8, id: 'west' })
  change(db, { action: 'reserve', id: 'RG-104' })
  assert.deepEqual(stocks(db), [0, 0, 0, 0])
})
test('detections never initiate aid and a report must be confirmed to request kits', () => {
  const db = seed()
  const report = {
    action: 'report',
    title: 'Market street',
    place: 'Koppa',
    kind: 'fire',
    lat: 13.5,
    lng: 75.3,
    level: 0,
  }
  assert.throws(() => change(db, { ...report, lat: -100 }))
  change(db, report)
  const id = db.incidents[0].id
  for (const sample of db.samples.slice(0, 2))
    change(db, { action: 'link', id, observation: sample.id }, db.samples)
  assert.equal(db.requests.length, 3)
  assert.equal(db.incidents[0].links.length, 2)
  const request = { action: 'request', id, qty: 8 }
  assert.throws(() => change(db, request), /Confirm/)
  change(db, { action: 'confirm', id })
  for (const qty of [0, -1, 4.5, '8', null, 10001]) assert.throws(() => change(db, { ...request, qty }))
  change(db, request)
  assert.throws(() => change(db, request), /open/)
  assert.equal(db.requests.length, 4)
})
test('distance crosses the antimeridian via the short arc', () => {
  const km = distance({ lat: 0, lng: 179.95 }, { lat: 0, lng: -179.95 })
  assert.ok(km > 11 && km < 12)
})
