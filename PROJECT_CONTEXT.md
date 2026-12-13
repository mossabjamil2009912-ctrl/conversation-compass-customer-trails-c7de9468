# ACTES — project handoff context

Read this first after importing the repository into a new Lovable project, then continue from where the previous conversation stopped.

## What is where
- Code + rules: `AGENTS.md` files (root, `src/components`, `src/lib`, `src/lib/telemetry`, `src/components/monitoring/station`, `scripts`) hold every technical decision with its reason.
- Full previous conversation (owner requests and replies, oldest first, secrets redacted): `docs/conversation-history.md`.
- Open tasks: `roadmap.md`.
- Database snapshot: `data/backup/*.json` (+ `_summary.json`). Restore with `scripts/import-data.mjs` after the schema migrations under `supabase/migrations/` are applied.
- Images/logos/catalog files: `src/assets/**` (`.asset.json` pointers + PNGs) and `src/assets/catalog-library/index.json`; private storage files re-upload with `scripts/import-storage.mjs` from `data/storage/` when mirrored.

## Not stored in Git (must be set up again in a new workspace)
- Secrets (Project Settings → Secrets): `DEYE_APP_ID`, `DEYE_APP_SECRET`, `DEYE_EMAIL`, `DEYE_PASSWORD`, `DEYE_EMAIL_2`, `DEYE_PASSWORD_2`, Solis keys, `DASHBOARD_PASSWORD`, `ENGINEER_ADDER_CODE`, `BOT_INGEST_SECRET`, SMS / Firebase / WhatsApp keys — ask the owner for values.
- Connectors: GitHub API, n8n.
- Scheduled job: `telemetry-poll` every 15 min (`4-59/15 * * * *`) → `/api/public/jobs/telemetry-poll`; also study SMS and daily backup jobs.
- Sign-in user accounts (use the Lovable Cloud database export for those).

## State at handoff (2026-12-13)
- Monitoring: big Solis / Deye picker; 2 Deye accounts (19 stations) + Solis; orange alerts = working, no SMS; red alerts message the linked customer; list shows working stations, stopped ones only under «متوقفة», alerts list shows red only.
- Station logos in `STATION_PHOTOS` (MonitoringAdmin); stations without a logo show the ACTES logo in a blue (Deye) / orange (Solis) circle.
- Pending: assistant voice may fall back to the device (female) voice because `/api/public/assistant-speech` rejects proxied origins; remaining station logos from the owner.
