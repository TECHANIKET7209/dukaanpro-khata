# DukaanPro Khata — MVP website

Responsive browser prototype for an owner-managed, multi-shop udhaar ledger. Includes shop switching, customer records, credit/payment entries, running balances, printable receipts, CSV exports and WhatsApp share links.

## Run locally

No build tools are needed. Open `index.html` in a modern browser, or serve the folder:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000.

## Important current limitations

This deliverable is a functional **local demo**, not a production-ready multi-tenant SaaS. Demo login is only a local name/PIN form; data is stored in this browser's localStorage. It is not secure authentication, not shared across devices, and clearing browser data can remove records. The WhatsApp action opens a prefilled `wa.me` chat; it does **not** send messages automatically. Do not use this demo to store real customer financial records until the production backend and security controls are configured.

## Production architecture

- Flutter (Android) and Flutter Web or a dedicated web frontend.
- Supabase Auth + PostgreSQL with Row Level Security on every tenant-owned table.
- Server-side transaction RPC that atomically writes invoice/ledger entry and a notification outbox record.
- Supabase Edge Function / worker sends approved WhatsApp Cloud API templates using secrets stored server-side only.
- WhatsApp webhook records sent/delivered/failed statuses.
- Idempotency keys, retry/backoff, audit log, database backups, consent capture and data export.
- Offline support requires a local database and conflict-safe sync; it is not implemented in this web demo.

See `supabase/schema.sql` and `supabase/functions/whatsapp-notify/index.ts` for starter backend artifacts. Never put a Supabase service-role key or Meta access token in browser JavaScript.
