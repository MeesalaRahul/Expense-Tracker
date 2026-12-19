import test from 'node:test'
import assert from 'node:assert/strict'
import { parse, summarize, csv } from './ledger.mjs'
import { openBrowserLedger } from './client/browser-ledger.mjs'
const row = { date: '2026-02-01', kind: 'expense', paise: 5025, title: 'Milk', category: 'Food' }
const salary = {
  date: '2026-02-01',
  kind: 'income',
  paise: 150000,
  title: 'Pay',
  category: 'Salary',
}
const alice = { email: 'alice@example.test', password: 'only a test secret' }
const bob = { email: 'bob@example.test', password: 'only a test secret' }
function browser() {
  const data = new Map([['rm:ledger:v2', JSON.stringify([row])]])
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  }
}
test('portfolio opens empty, keeps both types of entry per user and ignores the old shared list', async () => {
  const storage = browser()
  const open = (user, register = false) => openBrowserLedger(user, register, storage)
  const first = await open(alice, true)
  assert.deepEqual(first.rows, [])
  assert.deepEqual(summarize(first.rows), { income: 0, expense: 0, groups: {} })
  const entries = [
    { id: '1', ...salary },
    { id: '2', ...row },
  ]
  await first.save(entries)
  const second = await open(bob, true)
  assert.deepEqual(second.rows, [])
  await second.save([{ id: '3', ...row, title: 'Travel', paise: 99 }])
  const returning = await open({ ...alice, email: '  ALICE@Example.Test  ' })
  assert.deepEqual(returning.rows, entries)
  assert.equal(returning.email, alice.email)
  await returning.save([{ ...entries[1], paise: 66 }])
  assert.deepEqual((await open(alice)).rows, [{ ...entries[1], paise: 66 }])
  assert.equal((await open(bob)).rows[0].title, 'Travel')
  assert.equal(storage.getItem('rm:ledger:v2'), JSON.stringify([row]))
  for (const [key, value] of storage.data)
    if (key.startsWith('rm:ledger:v3:')) {
      for (const secret of [
        alice.email,
        bob.email,
        alice.password,
        '"Travel"',
        '"Milk"',
        '"Salary"',
      ])
        assert.equal((key + value).includes(secret), false)
    }
})
test('portfolio rejects invalid and duplicate sign-ins without erasing the account', async () => {
  const storage = browser()
  const open = (user, register = false) => openBrowserLedger(user, register, storage)
  await assert.rejects(open(alice), /Check your email/)
  await assert.rejects(open({ ...alice, password: 'short' }, true), /10 to 128/)
  const a = await open(alice, true)
  await a.save([row])
  await assert.rejects(open({ ...alice, email: alice.email.toUpperCase() }, true), /already exists/)
  await assert.rejects(open({ ...alice, password: 'wrong test password' }), /Check your email/)
  assert.deepEqual((await open(alice)).rows, [row])
  const key = [...storage.data.keys()].find((id) => id.startsWith('rm:ledger:v3:'))
  storage.setItem(key, 'unreadable')
  await assert.rejects(open(alice), /could not be opened/)
  await assert.rejects(open(alice, true), /already exists/)
  assert.equal(storage.getItem(key), 'unreadable')
})
test('portfolio does not overwrite newer changes from another tab or report failed writes as saved', async () => {
  const storage = browser()
  const active = await openBrowserLedger(alice, true, storage)
  const stale = await openBrowserLedger(alice, false, storage)
  await active.save([salary])
  await assert.rejects(stale.save([row]), /another tab/)
  storage.setItem = () => {
    throw Error('Quota exceeded')
  }
  await assert.rejects(active.save([]), /not saved/)
  assert.deepEqual((await openBrowserLedger(alice, false, storage)).rows, [salary])
})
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
  async function call(path, method = 'GET', data, cookie = '', account) {
    const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method,
      headers: {
        'content-type': 'application/json',
        cookie,
        ...(account ? { 'X-Ledger-Account': encodeURIComponent(account) } : {}),
      },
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
  assert.deepEqual((await call('entries', 'GET', undefined, a)).data.rows, [])
  assert.equal((await call('register', 'POST', user)).status, 409)
  assert.equal((await call('login', 'POST', { ...user, password: 'wrong password' })).status, 401)
  const b = (await call('register', 'POST', { ...user, email: 'b@example.test' })).cookie
  assert.equal((await call('entries')).status, 401)
  const entry = await call('entries', 'POST', row, a)
  assert.equal(entry.status, 201)
  const item = 'entries/' + entry.data.id
  assert.equal((await call('entries', 'POST', salary, b, user.email)).status, 401)
  assert.equal((await call('entries', 'GET', undefined, b)).data.rows.length, 0)
  assert.equal((await call('entries', 'POST', salary, b, 'b@example.test')).status, 201)
  assert.equal((await call(item, 'PUT', row, b)).status, 404)
  assert.equal((await call(item, 'DELETE', {}, b)).status, 404)
  assert.equal((await call(item, 'PUT', { ...row, paise: 12 }, a)).data.paise, 12)
  assert.equal((await call('logout', 'POST', {}, a)).status, 200)
  assert.equal((await call('entries', 'GET', undefined, a)).status, 401)
  const c = (await call('login', 'POST', user)).cookie
  const own = (await call('entries', 'GET', undefined, c)).data.rows
  assert.equal(own.length, 1)
  assert.equal(own[0].paise, 12)
  assert.equal((await call(item, 'DELETE', {}, c)).status, 200)
  assert.deepEqual((await call('entries', 'GET', undefined, c)).data.rows, [])
  assert.equal((await call('entries', 'GET', undefined, b)).data.rows[0].paise, salary.paise)
})
