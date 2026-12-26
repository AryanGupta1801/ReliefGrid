import { near } from '../shared/model.js'
import { randomUUID } from 'node:crypto'
import express from 'express'
import { storage } from '../server/store.js'
import { seed, change, ensure, Validation } from '../shared/operations.js'
import { feed, findNearby } from '../server/firms.js'

const app = express()
let connection
app.disable('x-powered-by')
app.use(express.json({ limit: '8kb' }))
app.use(async (req, res) => {
  res.set('Cache-Control', 'private, no-store')
  const get = req.method === 'GET'
  ensure(
    get ||
      (req.method === 'POST' &&
        req.is('application/json') &&
        req.get('sec-fetch-site') !== 'cross-site' &&
        req.body),
    'Expected JSON.',
  )
  const store = await (connection ??= storage().catch((e) => {
    connection = null
    throw e
  }))
  if (get && req.query.feed) return res.json(await feed(store))
  const session = req.headers.cookie?.match(/(?:^|;\s*)relief=([0-9a-f-]{36})(?:;|$)/)?.[1]
  const key = session || randomUUID()
  const current = session ? await store.load(key) : null
  const data = current?.data ?? seed()
  const conflict = () =>
    res
      .status(409)
      .json({ error: 'This workspace changed. Check the updated quantities and try again.' })
  if (!get && (!current || req.body.rev !== data.rev)) return conflict()
  if (get && req.query.near) {
    const i = data.incidents.find((i) => i.id === req.query.near)
    const km = +req.query.km,
      hours = +req.query.hours
    ensure(i && [1, 5, 10, 25, 50].includes(km) && [1, 6, 24, 48, 72].includes(hours))
    const { rows, status } = await feed(store)
    const observed =
      store.observations && status !== 'archive'
        ? await findNearby(store.observations, i, km, hours)
        : rows
    return res.json({ status, rows: near([...observed, ...data.samples], i, km, hours).slice(0, 100) })
  }
  let next = data
  if (!get) {
    let choices = []
    if (req.body.action === 'link') {
      const { rows } = await feed(store)
      choices = [...rows, ...data.samples]
      if (store.observations && typeof req.body.observation === 'string') {
        const historic = await store.observations.findOne(
          { _id: req.body.observation },
          { projection: { _id: 0, location: 0, acquired: 0 } },
        )
        if (historic) choices.push(historic)
      }
    }
    next = change(data, req.body, choices)
    next.rev = req.body.rev + 1
  }
  if (!get || !current) {
    if (!(await store.save(key, next, current?.etag))) return conflict()
    res.cookie('relief', key, {
      httpOnly: true,
      maxAge: 7 * 86400000,
      sameSite: 'lax',
      secure: !!process.env.VERCEL,
      path: '/',
    })
  }
  res.json(next)
})
app.use((err, req, res, next) => {
  const bad = err instanceof Validation
  res
    .status(bad || err.status === 400 ? 400 : err.status === 413 ? 413 : 503)
    .json({ error: bad ? err.message : 'Could not process the request. Please retry.' })
})
export default app
