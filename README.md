# Janakalyan

Janakalyan is an independent community engagement platform starter. It is not affiliated with the Government of West Bengal, and submissions are not official complaints. The UI clearly labels sample content as demonstration data. This project is a learning/demo foundation, not a production-ready public service.

## Run locally

1. Install Node.js 20+.
2. Copy `.env.example` to `.env.local`.
3. Optionally add your Supabase project URL and publishable/anon key to `.env.local`.
4. Run `npm install`, then `npm run dev`.

Without Supabase credentials, sample issue/project/announcement pages remain usable. Demo reports are saved only in the current browser and use a `CV-DEMO-…` tracking ID. Demo sign-in, comments, voting and applications are not simulated as real accounts or server submissions.

## Supabase setup

Create a Supabase project, then apply `supabase/migrations/202611240001_initial_schema.sql` using the Supabase CLI or SQL editor. Configure email confirmation, password reset and administrator MFA in Supabase Auth. Add the URL and publishable/anon key to `.env.local`; never expose a service-role key in browser code.

The migration establishes UUID-based relational tables, row-level policies, report IDs, one-vote and one-rating constraints, status history, area/role checks, a private evidence bucket, basic database rate limits, privacy requests, consent records and audit records. Admin roles must be granted by a trusted server-side process. Configure geographic areas and corresponding scoped roles before enabling administration.

## Deliberate limitations

- Evidence files are not uploaded. The browser checks declared file type and size only; secure server-side signature checks, metadata removal, quarantine and review are required before enabling uploads.
- Location permission is requested only after the user presses the location button. Coordinates are rounded for public display; manual coordinates and locality are editable. A map is not bundled because no tile provider has been selected; choose a provider with suitable terms, attribution and usage capacity before adding Leaflet.
- The migration includes private tables and access controls, but a full admin console, verified source-ingestion workflow, transactional email setup, notification delivery, and end-user moderation/reporting workflows still need implementation and operational testing.
- Free-tier services may work for a classroom demonstration and are not represented as appropriate for production at large scale.
- Add qualified privacy/legal review, retention and deletion procedures, monitoring, backups and abuse-response processes before collecting real citizen data.

No sample government projects or schemes are represented as verified. Real public records must include their source URL, publishing authority, verification label and last-checked date.
