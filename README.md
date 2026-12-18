# Ledger

A React expense tracker with ten categories, searchable income and expense history, rupee totals, category shares, editing, deletion and CSV export.

## Run the current release

From this directory use Node.js 24 and run `npm ci`, `npm run build`, `npm test`, then `npm start`. Visit http://127.0.0.1:8090/ and create a local test account. The local database is ledger.sqlite. Set MONGO_URL and optionally LEDGER_DB before starting for MongoDB. The new collections are separate from legacy data. No automatic migration occurs.

Static hosting uses dist/index.html, a standalone sample with device-local data, separate from accounts. Deploy only index.html, app.js, app.css and third-party notices for static hosting. The server serves the connected version by default. Bind HOST only within trusted infrastructure, use HTTPS and NODE_ENV=production for a hosted API. Set DB_PATH to durable storage for SQLite.

The root scripts are the supported entry points. The previous CRA frontend and original backend are retained for migration only. Do not deploy legacy folders independently. The new server derives ownership from expiring sessions and never accepts a user id for ledger access. It handles amounts as integer paise. Password recovery and legacy avatars are outside this release.
