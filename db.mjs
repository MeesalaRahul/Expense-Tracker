import { DatabaseSync } from 'node:sqlite'
import { MongoClient } from 'mongodb'
import { fail } from './api.mjs'
export async function openStore() {
  const collections = ['accounts', 'sessions', 'entries']
  if (process.env.MONGO_URL) {
    const conn = await new MongoClient(process.env.MONGO_URL, {
      serverSelectionTimeoutMS: 4000,
    }).connect()
    const db = conn.db(process.env.LEDGER_DB || 'ledger_v2')
    await db.collection('entries').createIndex({ owner: 1 })
    await db.collection('sessions').createIndex({ expiry: 1 }, { expireAfterSeconds: 0 })
    return {
      async insert(t, id, v) {
        try {
          await db.collection(t).insertOne({ ...v, _id: id })
        } catch (e) {
          if (e.code === 11000) fail(409, 'Account already registered.')
          throw e
        }
      },
      async find(t, id) {
        return db.collection(t).findOne({ _id: id }, { projection: { _id: 0 } })
      },
      async list(owner) {
        return db
          .collection('entries')
          .find({ owner }, { projection: { _id: 0, owner: 0 } })
          .toArray()
      },
      async edit(id, owner, v) {
        return (await db.collection('entries').updateOne({ _id: id, owner }, { $set: v }))
          .matchedCount
      },
      async remove(t, id, owner) {
        return (await db.collection(t).deleteOne({ _id: id, ...(owner ? { owner } : {}) }))
          .deletedCount
      },
      close: () => conn.close(),
    }
  }
  const db = new DatabaseSync(process.env.DB_PATH || 'ledger.sqlite')
  db.exec('PRAGMA busy_timeout = 3000')
  for (const t of collections)
    db.exec(
      'CREATE TABLE IF NOT EXISTS ' + t + ' (id TEXT PRIMARY KEY,owner TEXT,doc TEXT NOT NULL)',
    )
  db.exec('CREATE INDEX IF NOT EXISTS owner_idx ON entries(owner)')
  db.prepare("DELETE FROM sessions WHERE json_extract(doc,'$.expiry') < ?").run(
    new Date().toISOString(),
  )
  return {
    insert(t, id, v) {
      if (
        !db
          .prepare('INSERT OR IGNORE INTO ' + t + ' VALUES(?,?,?)')
          .run(id, v.owner || '', JSON.stringify(v)).changes
      )
        fail(409, 'Account already registered.')
    },
    find(t, id) {
      const r = db.prepare('SELECT doc FROM ' + t + ' WHERE id=?').get(id)
      return r && JSON.parse(r.doc)
    },
    list(owner) {
      return db
        .prepare('SELECT doc FROM entries WHERE owner=?')
        .all(owner)
        .map((x) => {
          const { owner, ...r } = JSON.parse(x.doc)
          return r
        })
    },
    edit(id, owner, v) {
      return db
        .prepare('UPDATE entries SET doc=? WHERE id=? AND owner=?')
        .run(JSON.stringify({ ...v, id, owner }), id, owner).changes
    },
    remove(t, id, owner = '') {
      return db.prepare('DELETE FROM ' + t + ' WHERE id=? AND owner=?').run(id, owner).changes
    },
    close() {
      db.close()
    },
  }
}
