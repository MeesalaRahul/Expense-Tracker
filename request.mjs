export const online = document.documentElement.dataset.mode === 'server'
export async function request(url, method = 'GET', data, account) {
  const r = await fetch('./api/' + url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(account ? { 'X-Ledger-Account': encodeURIComponent(account) } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
  })
  const body = await r.json()
  if (!r.ok) throw Error(body.error || 'Could not save the change')
  return body
}
const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
})
const withPaise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
export const money = (n) => (Number.isInteger(n) ? rupees : withPaise).format(n)
export function dateString(days = 0) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
