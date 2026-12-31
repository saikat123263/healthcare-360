# Development tracker

## Completed

- [x] Review accessible reference pages and document verification limits.
- [x] Responsive React interface, navigation, global search, light and dark themes.
- [x] PostgreSQL schema, initial migration, synthetic seed data and Prisma client.
- [x] Registration, login, logout, profile, reset token flow and role checks.
- [x] Provider search, availability, booking, cancellation and rescheduling.
- [x] Hospital directory, departments, beds and admission transactions.
- [x] Consultation chat, WebRTC signaling and clinical record entry.
- [x] Mood tracking, private journals and therapist and dental booking.
- [x] Catalog, cart, inventory reservation, prescription record review and orders.
- [x] Lab bookings, home collection, notifications and support tickets.
- [x] Role-specific dashboard views and administrator management.
- [x] API documentation, architecture and database diagrams.
- [x] Basic navigation chatbot and educational topic links.
- [x] English, Hindi and Bengali homepage and navigation labels.

## Partial or pending

- [ ] Translate all dashboard, form and directory text. English fallback is used outside the main navigation and homepage.
- [ ] Connect transactional email for password resets and scheduled reminders. Development returns reset tokens for testing. Production currently has no delivery channel.
- [ ] Verify Razorpay checkout with test credentials. The checkout client and signature verification are implemented. Development without keys uses a local simulation.
- [ ] Add TURN infrastructure and call lifecycle controls for reliable remote video. Current peer signaling works on reachable networks and localhost.
- [ ] Add comprehensive condition fields and clinical review workflow. Current guide links to curated MedlinePlus summaries and provides educational navigation.
- [ ] Add structured hospital billing, lab report issuance and full admission lists. Orders and lab bookings have invoices, and authorized clinicians can create records.
- [ ] Add production security review, encryption at rest, audit logging, retention policy and operational monitoring before any real patient use. The npm audit reports four high-severity advisories in Prisma tooling and its dependencies. A major Prisma upgrade needs compatibility testing.
- [ ] Add full translation review and comprehensive accessibility testing.
- [x] Push main and feature branches to the private GitHub repository.

## Verification

See docs/test-results.md for checks actually run and known limitations.
