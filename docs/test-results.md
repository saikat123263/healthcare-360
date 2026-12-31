# Verification results

Tested locally on 31 December 2026 with Node.js 24, PostgreSQL and Microsoft Edge.

| Check | Result |
| --- | --- |
| Prisma schema validation and initial migration | Passed |
| Production Vite build | Passed |
| Jest and Supertest integration suite | 6 of 6 passed |
| Authentication and cross-origin protection | Passed |
| Role restrictions and profile editing | Passed |
| Concurrent appointment reservation and consultation isolation | Passed |
| Private records and wellness entries | Passed |
| Order, simulated payment and lab booking | Passed |
| Support and logout | Passed |
| Playwright desktop sign-in, booking and wellness | Passed |
| Playwright mobile navigation | Passed |

Screenshots were captured by Playwright from the running application.

- [Desktop homepage](screenshots/home-desktop.png)
- [Mobile homepage](screenshots/home-mobile.png)

Live Razorpay checkout, email delivery and a two-device video call were not verified because external credentials and network infrastructure were unavailable. The API tests use synthetic data in the local database. The npm audit reported four high-severity advisories involving Prisma tooling and transitive dependencies after updating Zod. The proposed fix requires a major Prisma upgrade and remains pending. These checks are a development baseline, not a production security audit.
