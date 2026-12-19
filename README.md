# Ledger

[Try Ledger in the portfolio](https://meesalarahul.github.io/Portfolio/expenses/). Track income and expenses in rupees, search transactions, compare spending across ten categories and export a CSV.

## Run the current release

From this directory use Node.js 24 and run `npm ci`, `npm run build`, `npm test`, then `npm start`. Visit http://127.0.0.1:8090/ and create a local test account. The local database is ledger.sqlite. Set MONGO_URL and optionally LEDGER_DB before starting for MongoDB.

Static hosting uses dist/index.html, a standalone sample with device-local data, separate from accounts. Deploy only index.html, app.js, app.css and third-party notices for static hosting. The server serves the connected version by default. Bind HOST only within trusted infrastructure, use HTTPS and NODE_ENV=production for a hosted API. Set DB_PATH to durable storage for SQLite.

The server identifies the account from its session and stores amounts as integer paise. The tests cover account isolation, editing, deletion and CSV export.
