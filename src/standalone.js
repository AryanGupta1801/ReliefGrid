// Static hosting only. Keep exercise data in this browser and use an explicitly
// dated FIRMS capture. The standard build does all mutations on the server.
import { seed, change } from '../shared/operations.js'
import { near } from '../shared/model.js'
import archive from '../shared/archive.json'

const key = 'reliefgrid:exercise:v1'
export async function run(query, cmd) {
  const params = new URLSearchParams(query)
  if (params.has('feed')) return archive
  function execute() {
    const stored = JSON.parse(localStorage.getItem(key) || 'null')
    const valid = stored && stored.expires > Date.now()
    let db = valid ? stored.data : seed()
    if (params.has('near')) {
      const i = db.incidents.find((i) => i.id === params.get('near'))
      return {
        status: archive.status,
        rows: near(
          [...db.samples, ...archive.rows],
          i,
          Number(params.get('km')),
          Number(params.get('hours')),
        ).slice(0, 100),
      }
    }
    if (cmd) {
      if (!valid || db.rev !== cmd.rev)
        throw Object.assign(
          new Error('Another tab changed your workspace. Check the updated quantities and retry.'),
          { code: 409 },
        )
      db = change(db, cmd, [...db.samples, ...archive.rows])
      db.rev = cmd.rev + 1
    }
    if (!valid || cmd)
      localStorage.setItem(key, JSON.stringify({ data: db, expires: Date.now() + 604800000 }))
    return db
  }
  return navigator.locks ? navigator.locks.request(key, execute) : execute()
}
