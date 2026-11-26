# Accord — a DocuSign-style e-signature reference implementation

A reference implementation inspired by **DocuSign**. Accord is a full-stack
signature workspace built with Next.js 16 (App Router), React 19, Tailwind 4,
TypeScript, MongoDB/Mongoose, bcryptjs, `jose` JWT cookies and zod.

It is deliberately more than a demo: recipient state machines, positioned
fields, tamper-evident hashing, audit logging, permissions, pagination and
controlled edge cases are real application logic. Only the external boundary —
document bytes and delivery — is simulated, behind swappable adapters.

## Features

- **Accounts** — registration, login, logout, HTTP-only JWT session, duplicate-email
  handling, guarded workspace routes.
- **Templates** — create from an uploaded document or the bundled sample, place
  signature / initials / date / text / checkbox fields by percentage coordinates,
  edit the layout, search by name, sort and page, reuse across envelopes.
- **Envelopes** — build from a template or an uploaded file, recipient list with
  signing order and role, subject/message, draft or immediate send, draft editing
  and deletion, per-user isolation.
- **Workflow** — private single-recipient signing links (7-day expiry), send,
  remind, void, decline, reassign, out-of-order signing, partial-signature voids.
- **Signing** — typed or drawn (pointer/canvas) signatures, per-field validation,
  required-field enforcement, live signer status, read-only response view.
- **Integrity** — SHA-256 of document bytes verified before every signature;
  canonical SHA-256 of the signed field payload; combined seal; completion
  certificate with a public verification page.
- **Engagement** — append-only audit trail with actor, role, IP, user agent and
  timestamps; notification log for invites, reminders, completion, voids,
  declines and reassignments; dashboard counters and activity.
- **UI** — an original identity: "Accord" serif display type, paper/ink neutrals,
  petrol-teal accent with amber/red status, 10px radii, bespoke inline SVG icon
  set, responsive layouts, loading/empty/error states, visible focus and labels.

## Quick start

Requires Node 20.9+ and a local MongoDB at `mongodb://127.0.0.1:27017`.

```bash
npm install
cp .env.example .env.local      # adjust URI / JWT secret if needed
npm run seed                    # creates docusign_ref dataset (re-runnable)
npm run dev                     # http://localhost:3000
```

The repository ships a `.env.local` pointing at `mongodb://127.0.0.1:27017/docusign_ref`.
Set `JWT_SECRET` to a long random value outside local development.

### Local deployment

```bash
npm run lint
npm run typecheck
npm run build
npm run start -- -p 3236
```

The production build is the local deploy readiness check. `npm run build` uses
Turbopack; `cacheComponents` and partial prefetching are intentionally off.

### Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Turbopack dev server |
| `npm run build` | Production build |
| `npm run start` | Production server |
| `npm run lint` | ESLint flat config |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run seed` | Wipe and rebuild **only** `docusign_ref` with realistic data |

Seed output: 8 users, 12 templates, 64 envelopes, 147 field values, 254 audit
events, 130 notifications, 18 certificates. `data/demo.json` (gitignored) contains
the demo signing tokens used by the verification run.

### Demo accounts

| Email | Password | Notes |
| --- | --- | --- |
| `avery@northstar.example` | `password123` | owns 8 seeded envelopes and 2 templates |
| `grace@meridian.example` | `password123` | owns the partial-signature fixture |
| `dana@northstar.example` | `password123` | cross-user isolation checks |

Every seeded user uses `password123`. A valid public signing link is printed by
`npm run seed`.

## API

All sender endpoints require the `acrd_session` cookie. List endpoints accept
`page` (1+, no upper cap) and `limit` (clamped 1–100).

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | create account (409 on duplicate email) |
| POST | `/api/auth/login` | sign in (rate limited) |
| POST | `/api/auth/logout` | clear session |
| GET | `/api/auth/me` | current session |
| GET / POST | `/api/templates` | searchable, sortable, paginated list / create |
| GET / PATCH / DELETE | `/api/templates/[id]` | template detail / edit / delete |
| GET | `/api/templates/[id]/document` | source bytes with hash header |
| GET / POST | `/api/envelopes` | filter by `status`, `q`, `sort`, `page`, `limit` / create |
| GET / PATCH / DELETE | `/api/envelopes/[id]` | detail / draft edit / draft delete |
| GET | `/api/envelopes/[id]/document` | sender document access |
| POST | `/api/envelopes/[id]/send` | draft → sent, issues links |
| POST | `/api/envelopes/[id]/void` | void with reason (409 if completed) |
| POST | `/api/envelopes/[id]/remind` | daily-idempotent reminder log |
| POST | `/api/envelopes/[id]/reassign` | replace a pending recipient, revoke old link |
| GET | `/api/envelopes/[id]/audit` | paginated audit + notification log |
| GET / POST | `/api/sign/[token]` | public signing view / submit signed fields |
| GET | `/api/sign/[token]/document` | public document bytes after hash check |
| POST | `/api/sign/[token]/decline` | recipient declines |

Error codes: `400` validation/required fields, `401` unauthenticated, `403` not
permitted, `404` missing or foreign resource, `409` state conflict/hash mismatch,
`410` expired/closed link, `429` rate limit, `500` unexpected.

## Simulation boundary

**No real external service is contacted.** Two boundaries are simulated and
explicit:

1. **Document storage** — `lib/storage.ts` exposes `StorageAdapter`
   (`put`/`get`/`delete`) and currently writes validated keys to
   `data/documents/` on local disk. Swap path: implement the same interface with
   S3/GCS/Azure Blob and export that implementation as `storage`; envelope and
   template records keep only an opaque `storageKey`, so no schema change is
   needed. Keys are restricted to `^[A-Za-z0-9_-]{1,80}\.(txt|pdf|bin)$` and file
   uploads are capped at 2 MB.
2. **Delivery / notification** — `lib/notify.ts` exposes `Notifier.deliver()`
   and the local `logNotifier` writes to MongoDB with a unique idempotency key.
   Delivery never leaves the process. Swap path: implement `Notifier` with
   SES/SendGrid/Postmark; callers already pass idempotency keys and link paths.

Everything else is real: bcrypt hashing, jose JWT cookies, zod validation,
permission checks, recipient state transitions, SHA-256 hashing and certificate
generation. The UI never asks for payment, map or crypto-provider credentials.

## Scalability notes

- Cached Mongoose connection with bounded pool (`maxPoolSize: 10`, `minPoolSize: 2`)
  in `lib/db.ts`.
- Indexes on every sort/filter path: `sender+status+createdAt`, `sender+createdAt`,
  `status+createdAt`, `recipients.tokenHash`, `recipients.email`, text indexes
  on template/envelope search fields, audit `{envelope, createdAt}`, notification
  `{envelope, type, sentAt}`.
- Unique compound indexes enforce invariants: template name per owner,
  `FieldValue {envelope, recipientId, fieldKey}` (also makes submission upserts
  idempotent), one certificate per envelope, one notification per idempotency key.
- All list queries use `.lean()` with explicit projections and bounded `skip/limit`;
  no N+1 loops — signer fields are fetched in one `$in`-free indexed query and
  stats use aggregation.
- Counters use atomic `$inc` (`signedCount`, template `useCount`); recipient and
  envelope transitions use guarded conditional updates.
- Embedded arrays are capped in validation (50 recipients, 200 fields, 50
  certificate signers); audit and notification records live in their own
  collections.
- Rate limits protect public endpoints (login, signing view/submit/decline/document,
  reminders) with a bounded in-memory token map.
- `explain()` on the dashboard query shows
  `IXSCAN sender_1_status_1_createdAt_-1`; the field-value lookup uses the unique
  `envelope_1_recipientId_1_fieldKey_1` index. The only `$in` usages contain two
  status literals — no unbounded arrays.

## Known limitations

- Local disk storage is single-instance; the swap path above is required for
  horizontal scaling.
- The in-memory rate limiter is per process and resets on restart; use Redis in
  production.
- Signing order is advisory by design; every pending signer can sign at any time.
- Certificate hashes prove consistency of stored bytes and submitted payload;
  they are not a cryptographic signature or a trusted timestamp authority.
- Text documents are previewed in an iframe; PDF rendering is browser-dependent.
- Drawn signatures are stored as PNG data URLs up to 700 KB each.

## Top improvements

1. Move storage and notifications to managed providers via the existing adapters.
2. Add real PDF field rendering/overlay and positional auto-detection.
3. Add timestamping plus per-signer key-based signatures for stronger non-repudiation.
