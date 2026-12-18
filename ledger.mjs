export const categories = [
  'Groceries',
  'Rent',
  'Salary',
  'Tip',
  'Food',
  'Medical',
  'Utilities',
  'Entertainment',
  'Transportation',
  'Other',
]
export function validDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const t = new Date(s + 'T00:00:00Z')
  return Number.isFinite(t.valueOf()) && t.toISOString().slice(0, 10) === s
}
export function parse(v = {}) {
  const title = typeof v.title === 'string' ? v.title.trim() : ''
  if (
    !title ||
    title.length > 80 ||
    !validDate(v.date) ||
    !categories.includes(v.category) ||
    !['income', 'expense'].includes(v.kind) ||
    !Number.isSafeInteger(v.paise) ||
    v.paise < 1 ||
    v.paise > 1e11
  )
    throw Object.assign(Error('Use a valid date, title and positive amount up to ₹1 billion.'), {
      status: 422,
    })
  return { title, kind: v.kind, paise: v.paise, date: v.date, category: v.category }
}
export function summarize(rows) {
  const result = { income: 0, expense: 0, groups: {} }
  for (const r of rows) {
    result[r.kind] += r.paise
    if (r.kind === 'expense') result.groups[r.category] = (result.groups[r.category] || 0) + r.paise
  }
  return result
}
export function csv(rows) {
  const quote = (value) =>
    '"' +
    String(value)
      .replace(/^[\s]*[=+@-]/, (m) => "'" + m)
      .replaceAll('"', '""') +
    '"'
  return [
    'Date,Title,Category,Type,INR',
    ...rows.map((r) =>
      [r.date, r.title, r.category, r.kind, (r.paise / 100).toFixed(2)].map(quote).join(','),
    ),
  ].join('\r\n')
}
