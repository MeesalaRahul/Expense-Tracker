import { scrypt, randomBytes, timingSafeEqual, randomUUID, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { http, fail, start, finish } from './api.mjs'
import { parse } from './ledger.mjs'
import { openStore } from './db.mjs'
const hash = promisify(scrypt)
const db = await openStore()
const cookie = 'rm_ledger'
const sessionId = (req) =>
  createHash('sha256')
    .update((req.get('cookie') || '').match(/(?:^|; *)rm_ledger=([a-f0-9]{64})/)?.[1] || '')
    .digest('hex')
const recent = new Map()
http.post(['/api/login', '/api/register'], async (req, res) => {
  const now = Date.now()
  const count = (recent.get(req.ip) || []).filter((t) => t > now - 60000)
  if (count.length >= 12) fail(429, 'Too many attempts. Please wait a minute.')
  recent.set(req.ip, [...count, now])
  const { email: raw, password } = req.body || {}
  const email = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 254 ||
    typeof password !== 'string' ||
    password.length < 10 ||
    password.length > 128
  )
    fail(422, 'Check the email and enter a password between 10 and 128 characters.')
  const account = await db.find('accounts', email),
    salt = account?.salt || randomBytes(16).toString('hex')
  const derived = await hash(password, salt, 64, { N: 32768, maxmem: 64 * 1024 ** 2 })
  if (req.path === '/api/register') {
    if (account) fail(409, 'Account already registered.')
    await db.insert('accounts', email, { salt, digest: derived.toString('hex') })
  } else if (!account || !timingSafeEqual(Buffer.from(account.digest, 'hex'), derived))
    fail(401, 'Invalid email or password.')
  const token = randomBytes(32).toString('hex'),
    maxAge = 86400000
  await db.insert('sessions', createHash('sha256').update(token).digest('hex'), {
    email,
    expiry: new Date(now + maxAge),
  })
  res
    .cookie(cookie, token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production',
      maxAge,
      path: '/',
    })
    .json({ email })
})
http.use('/api', async (req, res, next) => {
  const session = await db.find('sessions', sessionId(req))
  if (!session || new Date(session.expiry).valueOf() <= Date.now()) fail(401, 'Sign in again.')
  // A different tab can replace the cookie. Reject stale forms before saving.
  // Only the server-side session determines which account owns each entry.
  const expected = req.get('X-Ledger-Account')
  if (expected && expected !== encodeURIComponent(session.email)) fail(401, 'Sign in again.')
  res.locals.owner = session.email
  next()
})
http.post('/api/logout', async (req, res) => {
  await db.remove('sessions', sessionId(req))
  res.clearCookie(cookie).json({ ok: true })
})
http.get('/api/entries', async (req, res) =>
  res.json({ email: res.locals.owner, rows: await db.list(res.locals.owner) }),
)
http.post('/api/entries', async (req, res) => {
  const id = randomUUID(),
    v = parse(req.body)
  await db.insert('entries', id, { id, ...v, owner: res.locals.owner })
  res.status(201).json({ id, ...v })
})
http.put('/api/entries/:id', async (req, res) => {
  const { id } = req.params,
    v = parse(req.body)
  if (!(await db.edit(id, res.locals.owner, v))) fail(404, 'Transaction not found.')
  res.json({ id, ...v })
})
http.delete('/api/entries/:id', async (req, res) => {
  if (!(await db.remove('entries', req.params.id, res.locals.owner)))
    fail(404, 'Transaction not found.')
  res.json({ ok: true })
})
finish()
export { http, db }
if (!process.env.LEDGER_TEST) start(8090)
