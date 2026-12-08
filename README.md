# Secure Wallet Frontend

Frontend application for **Secure Wallet** (simulated portfolio e-wallet), built with Vite, React, TypeScript, React Router, TanStack Query, Vitest, Testing Library, ESLint, and Prettier.

## Tech Stack

- **Framework:** React 19 + TypeScript + Vite
- **Routing:** React Router (`react-router-dom`)
- **Server State:** TanStack Query (`@tanstack/react-query`)
- **Testing:** Vitest + React Testing Library + jsdom
- **Code Quality:** ESLint + Prettier

## Project Structure

```text
api/
  openapi.json          # Backend OpenAPI 3.1 spec (source of truth)
src/
  api/                  # Types, error code normalization, HTTP client, auth endpoints
  features/auth/        # In-memory token store, AuthContext, validation, TanStack hooks, tests
  components/           # Shared UI components (AppLayout, FormField, Alert)
  pages/                # LoginPage, RegisterPage, DashboardPage
  routes/               # ProtectedRoute, PublicOnlyRoute, AppRoutes
```

## Prerequisites

- Node.js 20+ (tested with Node 22) and npm
- Secure Wallet Spring Boot backend running on `http://localhost:8080`

## Setup & Running

1. Install dependencies:

```bash
npm install
```

2. Create a local environment file from `.env.example`:

```bash
cp .env.example .env
```

3. Configure `VITE_API_BASE_URL` in `.env` if your backend runs on another origin (defaults to `http://localhost:8080`).

4. Start the development server:

```bash
npm run dev
```

## Available Scripts

- `npm run dev` — Start Vite development server
- `npm run build` — Type-check with `tsc -b` and build production bundle
- `npm run preview` — Preview the production build locally
- `npm test` — Run unit and component tests with Vitest
- `npm run lint` — Run ESLint across the codebase
- `npm run format` — Format files with Prettier
- `npm run format:check` — Check formatting with Prettier
