// Deployed Ledger API. Authentication and database binding come from the portfolio Worker.
import { parse } from './ledger.mjs'

export async function ledger(ctx) {
  const { action, body, query, user, login, fail, json, request } = ctx
  if (action === 'POST register' || action === 'POST login') {
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
      fail(422, 'Enter a valid email.')
    const account = await ctx.authenticate(email, action === 'POST register' ? { email } : null)
    if (action === 'POST register') await ctx.create(account)
    return login(account)
  }
  if (!user) fail(401, 'Sign in again.')
  const expected = request.headers.get('x-ledger-account')
  if (expected && expected !== encodeURIComponent(user.email)) fail(401, 'Sign in again.')
  if (action === 'GET entries') {
    const { results } = await query(
      'SELECT id, record FROM entries WHERE owner=? ORDER BY created DESC',
      user.id,
    ).all()
    return json({
      email: user.email,
      rows: results.map((r) => ({ ...JSON.parse(r.record), id: r.id })),
    })
  }
  if (action === 'POST entries') {
    const record = parse(body)
    const id = crypto.randomUUID()
    await query(
      'INSERT INTO entries (id,owner,record,created) VALUES (?,?,?,?)',
      id,
      user.id,
      JSON.stringify(record),
      Date.now(),
    ).run()
    return json({ id, ...record }, 201)
  }
  const item = /^(PUT|DELETE) entries\/([a-f0-9-]{36})$/.exec(action)
  if (item) {
    const [, verb, id] = item
    const record = verb === 'PUT' ? parse(body) : null
    const operation = record
      ? query(
          'UPDATE entries SET record=? WHERE owner=? AND id=?',
          JSON.stringify(record),
          user.id,
          id,
        )
      : query('DELETE FROM entries WHERE owner=? AND id=?', user.id, id)
    if (!(await operation.run()).meta.changes) fail(404, 'Transaction not found.')
    return json(record ? { id, ...record } : { ok: true })
  }
  fail(404, 'Unknown request.')
}
