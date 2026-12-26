import { MongoClient } from 'mongodb'
import { get, put, BlobPreconditionFailedError } from '@vercel/blob'

export async function mongoStore(client) {
  const db = client.db(),
    work = db.collection('workspaces'),
    observations = db.collection('observations')
  await Promise.all([
    observations.createIndex({ location: '2dsphere', at: 1 }),
    observations.createIndex({ acquired: 1 }, { expireAfterSeconds: 86400 * 14 }),
    work.createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
  ])
  return {
    observations,
    async load(key) {
      const doc = await work.findOne({ _id: key })
      return doc ? { data: doc.data, etag: doc.data.rev } : null
    },
    async save(key, data, etag) {
      const expires = new Date(Date.now() + 7 * 86400000)
      try {
        const res = await work.replaceOne(
          { _id: key, 'data.rev': etag ?? -1 },
          { _id: key, data, expires },
          { upsert: etag == null },
        )
        return Boolean(res.matchedCount || res.upsertedCount)
      } catch (e) {
        if (e.code === 11000) return false
        throw e
      }
    },
  }
}
const path = (key) => 'reliefgrid/v1/' + key + '.json'
export const blobStore = {
  async load(key) {
    const item = await get(path(key), {
      access: 'private',
      useCache: false,
      headers: { 'accept-encoding': 'identity' },
    })
    if (!item) return null
    return { data: await new Response(item.stream).json(), etag: item.blob.etag }
  },
  async save(key, data, etag) {
    try {
      await put(path(key), JSON.stringify(data), {
        access: 'private',
        contentType: 'application/json',
        ttlDays: 8,
        addRandomSuffix: false,
        ...(etag ? { ifMatch: etag } : { allowOverwrite: false }),
      })
      return true
    } catch (e) {
      if (
        e instanceof BlobPreconditionFailedError ||
        (!etag && /already exists|overwrite is not allowed/i.test(e.message))
      )
        return false
      throw e
    }
  },
}
export async function storage() {
  if (process.env.MONGODB_URI) {
    const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 6000 })
    return mongoStore(client)
  }
  if (process.env.BLOB_READ_WRITE_TOKEN) return blobStore
  if (process.env.VERCEL) throw Error('Configure persistence first')
  const { DatabaseSync } = await import('node:sqlite')
  const { mkdirSync } = await import('node:fs')
  mkdirSync('data', { recursive: true })
  const sql = new DatabaseSync('data/reliefgrid.db')
  sql.exec(
    'CREATE TABLE IF NOT EXISTS workspace(id TEXT PRIMARY KEY, data TEXT, rev INTEGER, updated INTEGER)',
  )
  sql.prepare('DELETE FROM workspace WHERE updated < ?').run(Date.now() - 7 * 86400000)
  return {
    load(key) {
      const doc = sql.prepare('SELECT * FROM workspace WHERE id=?').get(key)
      return doc ? { data: JSON.parse(doc.data), etag: doc.rev } : null
    },
    save(key, data, etag) {
      return (
        sql
          .prepare(
            'INSERT INTO workspace VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data, rev=excluded.rev, updated=excluded.updated WHERE workspace.rev=?',
          )
          .run(key, JSON.stringify(data), data.rev, Date.now(), etag ?? -1).changes === 1
      )
    },
  }
}
