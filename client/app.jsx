import React, { useState, useEffect, useRef } from 'react'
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
import { online, request, money, dateString } from '../request.mjs'
import { openBrowserLedger } from './browser-ledger.mjs'
import { Login } from './login.jsx'
import { Modal } from '../modal.jsx'
import '../base.css'
import './ledger.css'

const symbol = {
  Salary: Landmark,
  Transportation: Car,
  Food: Utensils,
  Rent: House,
  Groceries: ShoppingBag,
  Medical: Stethoscope,
  Entertainment: Film,
}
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
  const [rows, setRows] = useState([])
  const [account, setAccount] = useState(online ? null : '')
  const saveLocal = useRef(null)
  const channel = useRef(null)
  const [filter, filterBy] = useState(empty),
    [dialog, open] = useState(null),
    [error, setError] = useState(''),
    [waiting, busy] = useState(false)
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
  function lock() {
    saveLocal.current = null
    setRows([])
    setAccount('')
    filterBy(empty)
    open(null)
    setError('')
  }
  async function act(fn) {
    if (waiting) return
    busy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      if (e.message === 'Sign in again.') lock()
      setError(e.message)
    } finally {
      busy(false)
    }
  }
  function unlock({ email, rows, save }) {
    saveLocal.current = save
    setAccount(email)
    setRows(rows)
    filterBy(empty)
    open(null)
  }
  useEffect(() => {
    const restore = (event) => {
      if (event.persisted) window.location.reload()
    }
    window.addEventListener('pageshow', restore)
    if (online) {
      if (window.BroadcastChannel) {
        channel.current = new BroadcastChannel('ledger-session')
        channel.current.onmessage = lock
      }
      request('entries')
        .then(unlock)
        .catch((e) => {
          setAccount('')
          if (e.message !== 'Sign in again.') setError(e.message)
        })
    }
    return () => {
      window.removeEventListener('pageshow', restore)
      channel.current?.close()
    }
  }, [])
  function authenticate(event, register) {
    event.preventDefault()
    const { email, password, confirm } = Object.fromEntries(new FormData(event.currentTarget))
    act(async () => {
      if (register && password !== confirm) throw Error('The passwords do not match.')
      if (!online) return unlock(await openBrowserLedger({ email, password }, register))
      const user = await request(register ? 'register' : 'login', 'POST', { email, password })
      channel.current?.postMessage('changed')
      unlock(await request('entries', 'GET', undefined, user.email))
    })
  }
  function signOut() {
    act(async () => {
      if (online) {
        await request('logout', 'POST', {}, account)
        channel.current?.postMessage('changed')
      }
      lock()
    })
  }
  async function update(next) {
    if (!online) await saveLocal.current(next)
    setRows(next)
    open(null)
  }
  function submit(event) {
    event.preventDefault()
    const d = Object.fromEntries(new FormData(event.currentTarget))
    act(async () => {
      const { id } = dialog
      if (dialog.remove) {
        if (online) await request('entries/' + id, 'DELETE', {}, account)
        await update(rows.filter((r) => r.id !== id))
        return
      }
      const record = parse({ ...d, paise: Math.round(Number(d.amount) * 100) })
      const r = online
        ? await request(id ? 'entries/' + id : 'entries', id ? 'PUT' : 'POST', record, account)
        : { ...record, id: id || crypto.randomUUID() }
      await update(id ? rows.map((a) => (a.id === id ? r : a)) : [r, ...rows])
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
          {account ? (
            <div className="actions identity">
              <span className="muted">{account}</span>
              <button disabled={waiting} onClick={signOut}>
                <LogOut size={16} /> Sign out
              </button>
            </div>
          ) : (
            <span className="muted">Personal expense tracker</span>
          )}
        </div>
      </header>
      <main className={account ? 'wrap' : 'wrap welcome'}>
        {account === null ? (
          <p>Opening ledger…</p>
        ) : !account ? (
          <Login
            submit={authenticate}
            error={error}
            waiting={waiting}
            clearError={() => setError('')}
          />
        ) : (
          <>
            <div className="title">
              <div>
                <h1>Money overview</h1>
                <p className="muted">
                  {rows.length
                    ? 'Totals reflect the transactions in view.'
                    : 'Add your first income or expense to get started.'}
                </p>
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
            {rows.length > 0 && (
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
            )}
            {filter.from > filter.to && filter.to && (
              <p className="error">Choose an end date on or after the start date.</p>
            )}
            <div className={rows.length ? 'board' : 'board fresh'}>
              <section className="panel">
                <div className="row">
                  <h2>Transactions</h2>
                  <small>
                    {display.length} {display.length === 1 ? 'record' : 'records'}
                  </small>
                </div>
                {!rows.length ? (
                  <div className="empty first-entry">
                    <Receipt size={32} aria-hidden="true" />
                    <h3>No transactions yet</h3>
                    <div className="actions">
                      <button onClick={() => open({ kind: 'income', category: 'Salary' })}>
                        <Plus size={16} /> Add income
                      </button>
                      <button onClick={() => open({ kind: 'expense' })}>
                        <Plus size={16} /> Add expense
                      </button>
                    </div>
                  </div>
                ) : (
                  !display.length && <p className="empty">No transactions match your filters.</p>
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
                  <p className="empty">
                    {rows.length
                      ? 'No expenses in this view.'
                      : 'Your chart will appear after you add an expense.'}
                  </p>
                )}
              </aside>
            </div>
          </>
        )}
      </main>
      <footer className="wrap">
        Ledger &nbsp;/&nbsp; INR{' '}
        {online ? ' · Saved to your account' : ' · Saved in this browser only'}
      </footer>
      {dialog && (
        <Modal
          close={close}
          title={
            dialog.remove
              ? 'Delete transaction?'
              : dialog.id
                ? 'Edit transaction'
                : 'New transaction'
          }
        >
          <form className="form" onSubmit={submit}>
            {dialog.remove ? (
              <p>Remove {dialog.title} from this ledger?</p>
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
                {dialog.remove ? 'Delete' : 'Save transaction'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
