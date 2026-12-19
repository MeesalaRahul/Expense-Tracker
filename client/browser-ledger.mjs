// The portfolio runs without a server. Each account has a separate encrypted
// document. Only the open tab holds its non-extractable decryption key.
const encoder = new TextEncoder()
const random = (size) => crypto.getRandomValues(new Uint8Array(size))
const decode = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0))
function encode(bytes) {
  let text = ''
  for (let i = 0; i < bytes.length; i += 8192)
    text += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(text)
}
const invalid = 'Check your email and password. Use the browser where you created this account.'
const unavailable =
  'Enable site storage and open Ledger over HTTPS or localhost to use browser accounts.'

async function derive(password, salt) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

function session(storage, id, key, salt, previous) {
  // Bind each document to the account, even if two users choose the same password.
  const additionalData = encoder.encode(id)
  async function read() {
    try {
      const { iv, data } = JSON.parse(previous)
      const bytes = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: decode(iv), additionalData },
        key,
        decode(data),
      )
      const rows = JSON.parse(new TextDecoder().decode(bytes))
      if (Array.isArray(rows)) return rows
    } catch {
      // Never replace unreadable records with a new, empty ledger.
    }
    throw Error(invalid)
  }
  async function save(rows) {
    const iv = random(12)
    const bytes = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData },
      key,
      encoder.encode(JSON.stringify(rows)),
    )
    const next = JSON.stringify({
      salt: encode(salt),
      iv: encode(iv),
      data: encode(new Uint8Array(bytes)),
    })
    // Return a promise even on a storage error so a failed write releases the lock.
    async function commit() {
      if (storage.getItem(id) !== previous) {
        if (previous === null)
          throw Error('This account already exists in this browser. Sign in instead.')
        throw Error(
          'This ledger changed in another tab. Close this form and sign in again to load the latest entries.',
        )
      }
      try {
        storage.setItem(id, next)
      } catch {
        throw Error('Changes were not saved. Check available browser storage and try again.')
      }
      previous = next
    }
    if (globalThis.navigator?.locks) await navigator.locks.request(id, commit)
    else await commit()
  }
  return { read, save }
}

export async function openBrowserLedger({ email: raw, password }, register, storage) {
  const email = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 254 ||
    typeof password !== 'string' ||
    password.length < 10 ||
    password.length > 128
  )
    throw Error('Check your email and use a password with 10 to 128 characters.')
  if (!globalThis.crypto?.subtle) throw Error(unavailable)
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(email))
  const id = 'rm:ledger:v3:' + encode(new Uint8Array(digest))
  let previous
  try {
    storage ??= globalThis.localStorage
    previous = storage.getItem(id)
  } catch {
    throw Error(unavailable)
  }
  if (register && previous !== null)
    throw Error('This account already exists in this browser. Sign in instead.')
  if (!register && previous === null) throw Error(invalid)
  let salt
  try {
    salt = register ? random(16) : decode(JSON.parse(previous).salt)
    if (salt.length !== 16) throw Error()
  } catch {
    throw Error('This account could not be opened. Its saved data has been left in place.')
  }
  const key = await derive(password, salt)
  const { read, save } = session(storage, id, key, salt, previous)
  if (register) await save([])
  return { email, rows: register ? [] : await read(), save }
}
