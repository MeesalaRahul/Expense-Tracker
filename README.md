# Ledger

[Try Ledger in the portfolio](https://meesalarahul.github.io/Portfolio/expenses/). Track income and expenses in rupees, search transactions, compare spending across ten categories and export a CSV.

## Use the hosted app

[Open Ledger](https://meesala-rahul-portfolio.closeddell2.chatgpt.site/expenses/). Create a demo account and sign in from another browser to see your saved entries. New accounts start at zero. Use fictional data and a unique password. No earlier browser data is uploaded automatically.

The hosted API in worker.mjs uses Cloudflare Workers and D1. The [portfolio hosting code](https://github.com/MeesalaRahul/Portfolio/tree/main/hosting) supplies account sessions, database migrations and tests.

## Earlier browser-only accounts

[Open the earlier local version](https://meesalarahul.github.io/Portfolio/expenses/?local=1) in the original browser profile.

Choose **Create account**, enter a test email and choose a unique password of 10–128 characters. Each new account starts with ₹0 income, ₹0 expenses and no transactions. Add income or expenses, then use **Sign out**. Sign in with the same email and password to return to your saved entries. Email matching ignores case.

The browser version saves a separate encrypted ledger for each account on that browser profile and site. It uses Web Crypto with PBKDF2-SHA-256 and AES-GCM. The key stays in memory while the ledger is open. Refreshing the page requires signing in again. This demo sends no credentials or transactions to a server. It ignores records from the old shared demo.

Use fictional data. Accounts do not sync to other browsers or devices, and there is no password recovery. Clearing site data or closing a private browsing session can delete the ledger. Export a CSV to keep an unencrypted copy of the visible transactions.

## Run the connected version

From this directory use Node.js 24 and run `npm ci`, `npm run build`, `npm test`, then `npm start`. Visit http://127.0.0.1:8090/ and create a local test account. The local database is ledger.sqlite. Set MONGO_URL and optionally LEDGER_DB before starting for MongoDB.

The server uses its own accounts and database. Users can sign in from different browsers connected to the same server. Bind HOST only within trusted infrastructure, use HTTPS and NODE_ENV=production for a hosted API. Set DB_PATH to durable storage for SQLite.

To host the browser version independently, serve just dist/index.html, app.js, app.css and third-party notices over HTTPS or localhost.

The server identifies the account from its session and stores amounts as integer paise. The tests cover account isolation, editing, deletion and CSV export.
