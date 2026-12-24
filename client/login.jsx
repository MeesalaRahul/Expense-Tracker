import React, { useState } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Monitor, Server } from 'lucide-react'
import { online } from '../request.mjs'

function WalletArt() {
  return (
    <svg className="wallet-art" viewBox="0 0 300 180" aria-hidden="true">
      <ellipse cx="149" cy="157" rx="116" ry="12" fill="#062f2a" opacity=".52" />
      <g transform="rotate(-7 145 94)">
        <rect x="55" y="41" width="171" height="107" rx="16" fill="#7fd4ac" />
        <rect x="62" y="48" width="158" height="96" rx="11" fill="#0b493b" />
        <g transform="rotate(-10 135 60)">
          <rect x="84" y="18" width="121" height="78" rx="10" fill="#f6efd7" />
          <path d="M86 36h117v14H86z" fill="#deb16d" />
        </g>
        <g transform="rotate(12 140 84)">
          <rect x="88" y="35" width="129" height="82" rx="10" fill="#bbe8da" />
          <rect x="102" y="49" width="19" height="14" rx="3" fill="#509a83" />
          <path d="M170 56h31" stroke="#509a83" strokeWidth="4" strokeLinecap="round" />
        </g>
        <path d="M55 55q1 15 20 15h145q13 0 13 13v53q0 16-16 16H72q-17 0-17-17z" fill="#5bcb98" />
        <path d="M67 83h151v57H67z" stroke="#22785c" strokeDasharray="4 4" fill="none" />
        <rect x="178" y="94" width="63" height="33" rx="12" fill="#12654f" />
        <circle cx="194" cy="110" r="5" fill="#fff4d0" />
      </g>
      <circle cx="74" cy="129" r="31" fill="#cf8c36" />
      <circle cx="70" cy="126" r="30" fill="#f6c36e" />
      <circle cx="70" cy="126" r="24" stroke="#d1933e" strokeWidth="2" fill="none" />
      <path
        d="M61 114h19m-19 7h19m-17-7c15 0 15 14 0 14l13 12"
        stroke="#80511a"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d="M52 22v16m-8-8h16m184 6v19m-9-9h18m-1 76v10m-5-5h10"
        stroke="#fff2bc"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function Login({ submit, waiting, error, clearError }) {
  const [register, setRegister] = useState(false)
  const [visible, show] = useState(false)
  return (
    <div className="login">
      <div className="intro">
        <WalletArt />
        <h2>
          Income and expenses
          <br />
          in one place.
        </h2>
        <p>Log transactions, see where your money goes and export your records as a CSV.</p>
        <div className="storage-note">
          {online ? <Server size={19} /> : <Monitor size={19} />}
          <span>
            {online
              ? 'Sign in on any device to see your saved entries. Use fictional data for this demo.'
              : 'Saved in this browser only. Return here to sign in. Clearing site data deletes your records.'}
          </span>
        </div>
      </div>
      <form
        key={register ? 'new' : 'return'}
        className="form auth"
        onSubmit={(event) => submit(event, register)}
      >
        <div>
          <h1>{register ? 'Create account' : 'Sign in to Ledger'}</h1>
          <p className="muted">
            {register
              ? 'Start with a zero balance and no transactions.'
              : 'Enter your email and password to open your ledger.'}
          </p>
        </div>
        <div>
          <label htmlFor="email">Email address</label>
          <div className="auth-input">
            <Mail aria-hidden="true" size={18} />
            <input
              id="email"
              name="email"
              type="email"
              maxLength={254}
              required
              autoComplete="username"
              placeholder="you@example.com"
            />
          </div>
        </div>
        <div>
          <label htmlFor="password">Password</label>
          <div className="auth-input">
            <LockKeyhole aria-hidden="true" size={18} />
            <input
              id="password"
              name="password"
              type={visible ? 'text' : 'password'}
              required
              minLength={10}
              maxLength={128}
              placeholder={register ? 'At least 10 characters' : 'Enter your password'}
              autoComplete={register ? 'new-password' : 'current-password'}
            />
            <button
              type="button"
              className="ghost"
              aria-label={visible ? 'Hide password' : 'Show password'}
              onClick={() => show(!visible)}
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>
        {register && (
          <div>
            <label htmlFor="confirm">Confirm password</label>
            <div className="auth-input">
              <LockKeyhole aria-hidden="true" size={18} />
              <input
                id="confirm"
                name="confirm"
                type={visible ? 'text' : 'password'}
                required
                minLength={10}
                maxLength={128}
                autoComplete="new-password"
                placeholder="Repeat your password"
              />
            </div>
            <small>
              Use a unique password of at least 10 characters. Passwords cannot be recovered.
            </small>
          </div>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button type="submit" disabled={waiting} className="primary">
          {waiting ? 'Opening…' : register ? 'Create account' : 'Sign in'} <ArrowRight size={18} />
        </button>
        <div className="switch">
          {register ? 'Already registered?' : 'New to Ledger?'}{' '}
          <button
            type="button"
            disabled={waiting}
            onClick={() => {
              setRegister(!register)
              show(false)
              clearError()
            }}
          >
            {register ? 'Sign in' : 'Create account'}
          </button>
        </div>
      </form>
    </div>
  )
}
