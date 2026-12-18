import React, { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Wallet,
  Plus,
  Download,
  Pencil,
  Trash2,
  LogOut,
  Landmark,
  ShoppingBag,
  Utensils,
  Car,
  House,
  Receipt,
  Stethoscope,
  Film,
} from 'lucide-react'
import { parse, categories, summarize, csv } from '../ledger.mjs'
import { online, read, request, money, dateString } from '../request.mjs'
import { Modal } from '../modal.jsx'
import '../base.css'
import './ledger.css'

const store = 'rm:ledger:v2'
const symbol = {
  Salary: Landmark,
  Transportation: Car,
  Food: Utensils,
  Rent: House,
  Groceries: ShoppingBag,
  Medical: Stethoscope,
  Entertainment: Film,
}
const samples = [
  ['Monthly salary', 'Salary', 52500],
  ['Corner store', 'Groceries', 1420],
  ['Metro pass', 'Transportation', 720],
  ['Movie night', 'Entertainment', 560],
  ['Apartment', 'Rent', 14500],
  ['Lunch', 'Food', 395],
  ['Electricity', 'Utilities', 1120],
].map(([title, category, amount], i) => ({
  id: 'sample' + i,
  title,
  category,
  kind: i ? 'expense' : 'income',
  date: dateString(-i),
  paise: amount * 100,
}))
const colors = [
  '#10735b',
  '#ca774c',
  '#6677c4',
  '#b291c6',
  '#70a6ab',
  '#dba329',
  '#ac537b',
  '#739246',
  '#4f92cf',
  '#ab7f66',
]
const empty = { q: '', kind: '', category: '', from: '', to: '' }
const amount = (n) => money(n / 100)
function saveFile(rows) {
  const url = URL.createObjectURL(
    new Blob(['\uFEFF' + csv(rows)], { type: 'text/csv;charset=utf-8' }),
  )
  const a = Object.assign(document.createElement('a'), {
    href: url,
    download: 'ledger-' + dateString() + '.csv',
  })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
function App() {
  const [rows, setRows] = useState(() => (online ? [] : read(store, samples)))
  const [account, setAccount] = useState(online ? null : 'Demo')
  const [filter, filterBy] = useState(empty),
    [dialog, open] = useState(null),
    [error, setError] = useState(''),
    [waiting, busy] = useState(false),
    [register, toggle] = useState(false)
  const display = rows
    .filter(
      (r) =>
        (!filter.q ||
          (r.title + ' ' + r.category).toLowerCase().includes(filter.q.toLowerCase().trim())) &&
        (!filter.kind || r.kind === filter.kind) &&
        (!filter.category || filter.category === r.category) &&
        (!filter.from || r.date >= filter.from) &&
        (!filter.to || r.date <= filter.to),
    )
    .sort((a, b) => b.date.localeCompare(a.date))
  const { income, expense, groups } = summarize(display)
  const portions = Object.entries(groups).sort((a, b) => b[1] - a[1])
  let angle = 0
  const gradient = portions
    .map(([, v], i) => {
      const start = angle
      angle += (v / expense) * 360
      return colors[i] + ' ' + start + 'deg ' + angle + 'deg'
    })
    .join(',')
  const field = (k) => ({
    value: filter[k],
    onChange: (e) => filterBy({ ...filter, [k]: e.target.value }),
  })
  function close() {
    if (!waiting) {
      open(null)
      setError('')
    }
  }
  async function act(fn) {
    busy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(e.message)
      if (e.message === 'Sign in again.') {
        setAccount('')
        setRows([])
        open(null)
      }
    } finally {
      busy(false)
    }
  }
  async function load() {
    const r = await request('entries')
    setAccount(r.email)
    setRows(r.rows)
  }
  useEffect(() => {
    if (online)
      load().catch((e) => {
        setAccount('')
        if (e.message !== 'Sign in again.') setError(e.message)
      })
  }, [])
  function update(next) {
    if (!online) localStorage.setItem(store, JSON.stringify(next))
    setRows(next)
    open(null)
  }
  function submit(event) {
    event.preventDefault()
    const d = Object.fromEntries(new FormData(event.currentTarget))
    act(async () => {
      if (!account) {
        await request(register ? 'register' : 'login', 'POST', d)
        await load()
        return
      }
      const { id } = dialog
      if (dialog.reset) {
        update(samples)
        filterBy(empty)
        return
      }
      if (dialog.remove) {
        if (online) await request('entries/' + id, 'DELETE', {})
        update(rows.filter((r) => r.id !== id))
        return
      }
      const record = parse({ ...d, paise: Math.round(Number(d.amount) * 100) })
      const r = online
        ? await request(id ? 'entries/' + id : 'entries', id ? 'PUT' : 'POST', record)
        : { ...record, id: id || crypto.randomUUID() }
      update(id ? rows.map((a) => (a.id === id ? r : a)) : [r, ...rows])
      filterBy(empty)
    })
  }
  const alert = error && (
    <p role="alert" className="error">
      {error}
    </p>
  )
  return (
    <>
      <header>
        <div className="wrap">
          <div className="brand">
            <Wallet size={28} />
            Ledger
          </div>
          {account && (
            <div className="actions">
              <span className="muted">
                {online ? account : 'Sample account · This browser only'}
              </span>
              {online ? (
                <button
                  onClick={() =>
                    act(async () => {
                      await request('logout', 'POST', {})
                      setRows([])
                      setAccount('')
                      filterBy(empty)
                    })
                  }
                >
                  <LogOut size={16} />
                  Sign out
                </button>
              ) : (
                <button onClick={() => open({ reset: true })}>Reset demo</button>
              )}
            </div>
          )}
        </div>
      </header>
      <main className="wrap">
        {account === null ? (
          <p>Opening ledger…</p>
        ) : !account ? (
          <form className="panel form login" onSubmit={submit}>
            <h2>{register ? 'Create your account' : 'Welcome back'}</h2>
            <label>
              Email
              <input name="email" type="email" required autoComplete="username" />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                required
                minLength={10}
                maxLength={128}
                autoComplete={register ? 'new-password' : 'current-password'}
              />
            </label>
            <small>Use at least 10 characters.</small>
            {alert}
            <button disabled={waiting} className="primary">
              {register ? 'Create account' : 'Sign in'}
            </button>
            <button
              type="button"
              onClick={() => {
                toggle(!register)
                setError('')
              }}
            >
              {register ? 'Sign in instead' : 'Create account'}
            </button>
          </form>
        ) : (
          <>
            <div className="title">
              <div>
                <h1>Money overview</h1>
                <p className="muted">Totals reflect the transactions in view.</p>
              </div>
              <div className="actions">
                <button disabled={!display.length} onClick={() => saveFile(display)}>
                  <Download size={17} />
                  Export CSV
                </button>
                <button className="primary" onClick={() => open({})}>
                  <Plus size={18} />
                  Add transaction
                </button>
              </div>
            </div>
            {!dialog && alert}
            <div className="totals nums">
              {[
                ['Net balance', income - expense],
                ['Income', income],
                ['Expenses', expense],
              ].map(([label, n]) => (
                <div className="panel" key={label}>
                  {label}
                  <b>{amount(n)}</b>
                </div>
              ))}
            </div>
            <section className="filters panel">
              <label className="search">
                Search
                <input placeholder="Title or category" type="search" {...field('q')} />
              </label>
              <label>
                Type
                <select {...field('kind')}>
                  <option value="">All types</option>
                  <option value="income">Income</option>
                  <option value="expense">Expenses</option>
                </select>
              </label>
              <label>
                Category
                <select {...field('category')}>
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                From
                <input type="date" {...field('from')} />
              </label>
              <label>
                To
                <input type="date" {...field('to')} />
              </label>
              <button onClick={() => filterBy(empty)}>Clear</button>
            </section>
            {filter.from > filter.to && filter.to && (
              <p className="error">Choose an end date on or after the start date.</p>
            )}
            <div className="board">
              <section className="panel">
                <div className="row">
                  <h2>Transactions</h2>
                  <small>
                    {display.length} {display.length === 1 ? 'record' : 'records'}
                  </small>
                </div>
                {!display.length && (
                  <p className="empty">No transactions in this view. Add one or clear filters.</p>
                )}
                {display.map((r) => {
                  const Icon = symbol[r.category] || Receipt
                  return (
                    <article key={r.id}>
                      <div className="ico">
                        <Icon size={20} />
                      </div>
                      <div className="caption">
                        <strong>{r.title}</strong>
                        <small>
                          {r.category} ·{' '}
                          {new Date(r.date + 'T12:00').toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </small>
                      </div>
                      <b className={'nums ' + r.kind}>
                        {r.kind === 'income' ? '+' : '−'}
                        {amount(r.paise)}
                      </b>
                      <div>
                        <button
                          title="Edit"
                          aria-label={'Edit ' + r.title}
                          className="ghost"
                          onClick={() => open(r)}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          title="Delete"
                          aria-label={'Delete ' + r.title}
                          className="ghost"
                          onClick={() => open({ ...r, remove: true })}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </article>
                  )
                })}
              </section>
              <aside className="panel">
                <h2>Spending by category</h2>
                {expense ? (
                  <>
                    <div
                      className="donut"
                      style={{ background: 'conic-gradient(' + gradient + ')' }}
                    >
                      <b>{amount(expense)}</b>
                    </div>
                    {portions.map(([c, n], i) => (
                      <div className="portion" key={c}>
                        <i style={{ background: colors[i] }} />
                        <span>{c}</span>
                        <strong>{amount(n)}</strong>
                        <small>{Math.round((n / expense) * 100)}%</small>
                      </div>
                    ))}
                  </>
                ) : (
                  <p className="empty">No expenses in this view.</p>
                )}
              </aside>
            </div>
          </>
        )}
      </main>
      <footer className="wrap">
        Ledger &nbsp;/&nbsp; INR {online ? '' : ' · Sample data, saved on this device'}
      </footer>
      {dialog && (
        <Modal
          close={close}
          title={
            dialog.reset
              ? 'Restore sample data?'
              : dialog.remove
                ? 'Delete transaction?'
                : dialog.id
                  ? 'Edit transaction'
                  : 'New transaction'
          }
        >
          <form className="form" onSubmit={submit}>
            {dialog.reset || dialog.remove ? (
              <p>
                {dialog.reset
                  ? 'This replaces your demo entries with the original sample.'
                  : 'Remove ' + dialog.title + ' from this ledger?'}
              </p>
            ) : (
              <>
                <label>
                  Title
                  <input
                    name="title"
                    autoFocus
                    required
                    maxLength={80}
                    defaultValue={dialog.title}
                    placeholder="e.g. Internet bill"
                  />
                </label>
                <div className="pair">
                  <label>
                    Amount in INR
                    <input
                      type="number"
                      min="0.01"
                      step=".01"
                      required
                      name="amount"
                      defaultValue={dialog.id ? dialog.paise / 100 : ''}
                    />
                  </label>
                  <label>
                    Date
                    <input
                      required
                      name="date"
                      type="date"
                      defaultValue={dialog.date || dateString()}
                    />
                  </label>
                  <label>
                    Type
                    <select name="kind" defaultValue={dialog.kind || 'expense'}>
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                    </select>
                  </label>
                  <label>
                    Category
                    <select name="category" defaultValue={dialog.category || 'Other'}>
                      {categories.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </>
            )}
            {alert}
            <div className="actions">
              <button type="button" onClick={close}>
                Cancel
              </button>
              <button disabled={waiting} className="primary">
                {dialog.reset ? 'Reset' : dialog.remove ? 'Delete' : 'Save transaction'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
