# Secure Wallet Frontend

[![CI](https://github.com/ThuHang2604/secure-wallet-frontend/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ThuHang2604/secure-wallet-frontend/actions/workflows/ci.yml)

Web app of a **simulated** e-wallet, built with React and TypeScript. A portfolio project: it moves no real money. The interface is in Vietnamese.

- **Live demo:** https://secure-wallet-frontend-sigma.vercel.app. The first request can take about a minute, because the free host puts the API to sleep when idle. Use an invented email and a password you use nowhere else.
- **API, architecture diagram and design decisions:** [secure-wallet-backend](https://github.com/ThuHang2604/secure-wallet-backend)

## Screenshots

All names and amounts are invented.

| Dashboard                                                                         | Confirming a transfer                                           |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| ![Dashboard with balance and recent transactions](docs/screenshots/dashboard.png) | ![Transfer confirmation](docs/screenshots/transfer-confirm.png) |
| **History**                                                                       | **Login**                                                       |
| ![Transaction history](docs/screenshots/history.png)                              | ![Login page](docs/screenshots/login.png)                       |
| **Admin: users**                                                                  | **Admin: audit log**                                            |
| ![User list with lock buttons](docs/screenshots/admin-users.png)                  | ![Audit log](docs/screenshots/admin-audit-log.png)              |

On a phone:

| Dashboard                                                      | Confirming a transfer                                                             | History                                                    |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| ![Dashboard on a phone](docs/screenshots/mobile-dashboard.png) | ![Transfer confirmation on a phone](docs/screenshots/mobile-transfer-confirm.png) | ![History on a phone](docs/screenshots/mobile-history.png) |

## Features

- **User:** register, log in, see the balance, top up, transfer money, browse the history, edit the profile, change the password.
- **Admin:** search users, lock and unlock accounts and wallets with a reason, look up transactions, read the audit log.
- **Menus by role:** each role sees only its own pages. This is for convenience; the backend enforces every permission.

## Design decisions

- **Tokens stay out of storage:** the access token is kept in memory only. The refresh token is an `HttpOnly` cookie that scripts cannot read.
- **Sessions renew themselves:** after a 401 the client refreshes the session once and repeats the request.
- **No accidental double payments:** top-ups and transfers ask for confirmation, and a retry after an error sends the same `Idempotency-Key`.
- **One origin in production:** Vercel passes `/api` on to the backend, so the refresh cookie can be `SameSite=Strict`.

## Tech stack

React 19, TypeScript, Vite, React Router, TanStack Query, Vitest, Testing Library, ESLint, Prettier.

## Run it locally

You need Node.js 22, the version CI uses, and the [backend](https://github.com/ThuHang2604/secure-wallet-backend) running on http://localhost:8080.

1. Install the dependencies:

   ```bash
   npm ci
   ```

2. Copy `.env.example` to `.env`. Change `VITE_API_BASE_URL` if the backend runs elsewhere.
3. Start the app and open http://localhost:5173:

   ```bash
   npm run dev
   ```

## Scripts

| Command                | Purpose                                  |
| ---------------------- | ---------------------------------------- |
| `npm run dev`          | Start the development server             |
| `npm test`             | Run the tests                            |
| `npm run build`        | Check the types and build for production |
| `npm run preview`      | Serve the production build locally       |
| `npm run lint`         | Run ESLint                               |
| `npm run format`       | Format the code with Prettier            |
| `npm run format:check` | Check the formatting                     |

## Project structure

```text
api/openapi.json    Copy of the backend's API contract
docs/screenshots/   Images for this README
src/
  api/              HTTP client, error codes, one file per group of endpoints
  assets/           Fonts
  components/       Shared UI components
  features/         Queries, validation and tests, by feature
  pages/            One component per route
  routes/           Route definitions and guards by login and role
  test/             Test setup
  utils/            Shared formatting functions
```

## Limitations

- There is no password reset, multi-factor authentication or notification.
- The history can be filtered by type only, not by date or status.
