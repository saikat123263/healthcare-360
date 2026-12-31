# API guide

The interactive OpenAPI endpoint is /api/docs and the JSON specification is /api/openapi.json. Requests and responses use JSON except record uploads, which use multipart form data. Sign in first to receive the HTTP-only session cookie.

## Examples

```http
POST /api/auth/login
Content-Type: application/json

{"email":"patient@healthcare.test","password":"CareDemo2026!"}
```

```http
GET /api/directory?kind=doctors&q=cardiology&page=1
GET /api/providers/PROVIDER_ID/slots
```

```http
POST /api/appointments
Content-Type: application/json

{"slotId":"SLOT_ID","mode":"VIDEO"}
```

```http
PATCH /api/appointments/APPOINTMENT_ID
Content-Type: application/json

{"action":"reschedule","slotId":"NEW_SLOT_ID"}
```

## Access rules

Public endpoints include health, directory, provider slots and authentication. Patients manage their own appointments, orders, lab bookings, records, wellness entries and tickets. Providers access their appointments and records shared with their account. Pharmacists review orders. Lab technicians update bookings. Receptionists manage beds and admissions for their hospital. Administrators manage users, content, inventory and support.

Record uploads accept PDF, JPEG and PNG up to 2 MB. Record sharing requires explicit patient consent, which can be revoked. Chat and signaling are restricted to appointment participants.

## Payments

POST /api/payments/INVOICE_ID creates a Razorpay test order when test credentials are configured. The browser opens test checkout and sends the returned signature to POST /api/payments/INVOICE_ID/verify. Development without credentials uses a local simulation. Production requires configured test credentials.

## Errors

The API returns an error message with an appropriate HTTP status. Authentication failures return 401, permission failures 403, missing resources 404 and booking or inventory conflicts 409.
