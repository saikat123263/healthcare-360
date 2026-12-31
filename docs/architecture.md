# System architecture

```mermaid
flowchart LR
  Browser[React browser client] -->|HTTPS REST| API[Express controllers]
  Browser <-->|Authorized events| Socket[Socket.IO]
  Browser <-->|WebRTC media| Peer[Consultation peer]
  Socket --> API
  API --> Auth[JWT and role checks]
  API --> Prisma[Prisma ORM]
  Prisma --> PG[(PostgreSQL)]
  API --> Pay[Razorpay test API]
```

The server owns authorization. A signed cookie identifies a user, and the database supplies the current role. Resource ownership and explicit consent control record access. Socket rooms are limited to appointment participants.

## Entity relationships

```mermaid
erDiagram
  HOSPITAL ||--o{ USER : employs
  HOSPITAL ||--o{ DEPARTMENT : contains
  HOSPITAL ||--o{ BED : contains
  BED ||--o{ ADMISSION : assigned
  USER ||--o{ SLOT : offers
  SLOT ||--o{ APPOINTMENT : schedules
  USER ||--o{ APPOINTMENT : books
  APPOINTMENT ||--o{ MESSAGE : contains
  USER ||--o{ MEDICAL_RECORD : owns
  APPOINTMENT ||--o{ MEDICAL_RECORD : produces
  USER ||--o{ CONSENT : grants
  USER ||--o{ ORDER : places
  ORDER ||--|{ ORDER_ITEM : contains
  PRODUCT ||--o{ ORDER_ITEM : ordered
  ORDER ||--o| INVOICE : billed
  USER ||--o{ LAB_BOOKING : books
  LAB_TEST ||--o{ LAB_BOOKING : selected
  LAB_BOOKING ||--o| INVOICE : billed
  USER ||--o{ MOOD : records
  USER ||--o{ JOURNAL : writes
  USER ||--o{ TICKET : opens
  USER ||--o{ NOTIFICATION : receives
```

The Prisma schema is the source of truth for all columns and relations. Admission patient IDs and consent record IDs are validated by the application and are not foreign keys in this initial schema.
