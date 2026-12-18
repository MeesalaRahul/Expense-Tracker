import test from 'node:test'
import assert from 'node:assert/strict'
import { parse, summarize, csv } from './ledger.mjs'
const row = { date: '2026-02-01', kind: 'expense', paise: 5025, title: 'Milk', category: 'Food' }
test('validates dates and precision, escapes spreadsheet formulas', () => {
  assert.throws(() => parse({ ...row, date: '2026-02-30' }))
  assert.throws(() => parse({ ...row, paise: 1.5 }))
  assert.equal(summarize([row, row]).expense, 10050)
  assert.match(csv([{ ...row, title: '=2+3' }]), /'=2/)
})
test('sign up, isolation, CRUD, logout and sign in', async (t) => {
  process.env.DB_PATH = ':memory:'
  delete process.env.MONGO_URL
  process.env.LEDGER_TEST = '1'
  const { http, db } = await import('./server.mjs')
  const server = http.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  t.after(() => {
    server.close()
    db.close()
  })
  const home = await fetch('http://127.0.0.1:' + server.address().port + '/')
  assert.match(await home.text(), /data-mode="server"/)
  async function call(path, method = 'GET', data, cookie = '') {
    const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method,
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify(data),
    })
    return {
      status: r.status,
      data: await r.json(),
      cookie: r.headers.get('set-cookie')?.split(';')[0],
    }
  }
  const user = { email: 'a@example.test', password: 'example password' }
  const a = (await call('register', 'POST', user)).cookie
  const b = (await call('register', 'POST', { ...user, email: 'b@example.test' })).cookie
  assert.equal((await call('entries')).status, 401)
  const entry = await call('entries', 'POST', row, a)
  assert.equal(entry.status, 201)
  const item = 'entries/' + entry.data.id
  assert.equal((await call('entries', 'GET', undefined, b)).data.rows.length, 0)
  assert.equal((await call(item, 'PUT', row, b)).status, 404)
  assert.equal((await call(item, 'DELETE', {}, b)).status, 404)
  assert.equal((await call(item, 'PUT', { ...row, paise: 12 }, a)).data.paise, 12)
  assert.equal((await call('logout', 'POST', {}, a)).status, 200)
  assert.equal((await call('entries', 'GET', undefined, a)).status, 401)
  const c = (await call('login', 'POST', user)).cookie
  assert.equal((await call('entries', 'GET', undefined, c)).data.rows[0].paise, 12)
  assert.equal((await call(item, 'DELETE', {}, c)).status, 200)
})
