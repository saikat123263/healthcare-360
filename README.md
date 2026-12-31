# HealthClinic 24x7

![HealthClinic 24x7 logo](public/healthclinic-logo.svg)

A local healthcare platform demonstration built with React, Tailwind CSS, Express, Prisma and PostgreSQL. It uses synthetic accounts and records. It does not provide diagnoses, dispense medicines or support real patient use.

## Run locally

Requirements are Node.js 20 or newer and npm. From this directory run

```sh
npm install
npm run db:generate
npm run dev
```

Open http://127.0.0.1:3000. Development starts an embedded PostgreSQL instance on port 55432, applies migrations and seeds demo data. Set HC_DATA_DIR to an alternate writable location if needed. On Windows PowerShell use `$env:HC_DATA_DIR='D:\\healthcare-data\\pg'` before starting. Embedded PostgreSQL is intended for local development. If an existing PostgreSQL server is preferred, set DATABASE_URL in .env and run the same command.

## Demo accounts

All seeded accounts use **CareDemo2026!**. These accounts are for local testing only.

| Role | Email |
| --- | --- |
| Patient | patient@healthcare.test |
| Doctor | maya@healthcare.test |
| Therapist | priya@healthcare.test |
| Dentist | nisha@healthcare.test |
| Pharmacist | pharmacist@healthcare.test |
| Laboratory technician | lab@healthcare.test |
| Receptionist | reception@healthcare.test |
| Administrator | admin@healthcare.test |

Select Sign in and Fill demo login for the patient. Other roles can be entered manually.

## Architecture

The browser calls same-origin REST endpoints. Express validates requests and checks the role and resource owner. Prisma maps the normalized models to PostgreSQL. Socket.IO carries authorized consultation messages and WebRTC signaling. WebRTC uses browser peer connections and requires a secure context outside localhost.

See [architecture and ER diagrams](docs/architecture.md), [reference review](docs/reference-review.md), [API guide](docs/API.md), [test results](docs/test-results.md), [screenshots](docs/screenshots), and [TASKS.md](TASKS.md). Interactive API documentation is at http://127.0.0.1:3000/api/docs.

## Technical decisions

- HTTP-only, SameSite cookies hold short-lived signed JWTs. Passwords use bcrypt with a work factor of 12. Server-side role and ownership checks protect private data.
- Booking and inventory reservations use atomic updates inside transactions to prevent double booking and negative stock.
- Uploaded files are size-limited, signature-checked and stored in PostgreSQL. Only the owner and explicitly authorized recipients can retrieve them.
- Monetary values are integer paise. The local payment simulation is clearly labeled. Razorpay test keys enable server-side order creation and signature verification.
- React components share forms, navigation and API helpers. CSS variables support themes and responsive layouts.

## Configuration and deployment

Copy .env.example to .env and configure your own values. Never commit secrets. For a deployment, provision PostgreSQL, set NODE_ENV=production, DATABASE_URL and a random JWT_SECRET of at least 32 characters, then run

```sh
npm ci
npm run db:generate
npm run db:migrate
npm run build
npm start
```

Production requires an HTTPS reverse proxy and same-origin routing for /api and Socket.IO. Configure the proxy and bind address for the host environment. The server binds to 127.0.0.1 by default. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to test-mode credentials to enable test orders. Production does not seed demo accounts. Password reset delivery requires an email provider integration. See TASKS.md for remaining work and security limitations.

## Tests

With a running development database, set DATABASE_URL and run `npm test`. Browser checks use Playwright and an installed Chromium-compatible browser. Set BROWSER_PATH to its executable and run `npm run test:browser` while the app is running. The test results document records the actual checks performed.

## Project description for a résumé

Built a responsive healthcare platform using React, Express, PostgreSQL and Prisma. Implemented role-based dashboards, transactional appointment booking, private record consent, real-time consultation signaling and test payment workflows, with automated API and browser checks.
