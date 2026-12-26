import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import desk from '../api/desk.js'

test('HTTP workspaces persist independently and stale reservations cannot overwrite inventory', async (t) => {
  // node --test isolates this file in its own process. Never read a developer's database.
  for (const name of ['VERCEL', 'MONGODB_URI', 'BLOB_READ_WRITE_TOKEN', 'FIRMS_MAP_KEY'])
    delete process.env[name]
  const cwd = process.cwd()
  const testDir = await mkdtemp(join(tmpdir(), 'reliefgrid-test-'))
  process.chdir(testDir)
  const server = desk.listen(0, '127.0.0.1')
  t.after(async () => {
    server.close()
    process.chdir(cwd)
    await rm(testDir, { recursive: true, force: true })
  })
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port + '/api/desk'
  const response = await fetch(url)
  assert.equal(response.status, 200)
  const session = response.headers.get('set-cookie')
  assert.match(session, /HttpOnly/i)
  const cookie = session.split(';')[0]
  const db = await response.json()
  const command = { rev: db.rev, action: 'reserve', id: 'RG-103' }
  const save = () =>
    fetch(url, {
      method: 'POST',
      headers: { cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    })
  const first = await save()
  assert.equal(first.status, 200)
  assert.equal((await first.json()).depots[1].stock, 10)
  assert.equal((await save()).status, 409)
  const original = await (await fetch(url, { headers: { cookie } })).json()
  const visitor = await (await fetch(url)).json()
  assert.equal(original.depots[0].stock, 0)
  assert.equal(visitor.depots[0].stock, 12)
  const result = await (await fetch(url + '?feed=1')).json()
  assert.equal(result.status, 'archive')
  assert.equal(result.rows.length, 123)
  const nearby = await (await fetch(url + '?near=hill&hours=24&km=5', { headers: { cookie } })).json()
  assert.equal(nearby.rows.filter((o) => o.source === 'Exercise').length, 2)
})
