This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Lead capture and API protections

The results page's low-savings and higher-cost states let a user submit an email
and optional company, role, and monthly-spend details to `POST /api/leads`.
Lead requests are limited to 8 KB; field limits are 254 characters for email,
120 for company name, 100 for role, 60 for monthly spend band, 100 for report
ID, 120 for the annual-savings label, and 2,048 for a report URL. The URL must
use HTTP or HTTPS and cannot contain credentials. Leads are inserted using the
server-only `DATABASE_URL`; apply the SQL migration in
`supabase/migrations/` before enabling capture.

Each of `POST /api/leads` and `POST /api/intake` allows up to 10 requests per IP
per 60-second window, with separate counters per route. Configure both Upstash
REST variables (or both supported KV aliases) for a shared limiter. In
development without Upstash, the limiter is in-memory. In production, lead
capture fails closed with a server error if the shared limiter is unavailable.

Plain-English intake accepts a trimmed description of 1–2,000 characters and
reserves estimated Gemini spend against a hard $5 per UTC day cap. Once the cap
is reached, `/api/intake` returns HTTP 429 and the UI falls back to manual
workload entry without making another Gemini request. If the spend ledger is
unavailable, intake returns HTTP 503 with the same manual fallback. The lead
form returns HTTP 429 when rate-limited; if saving succeeds but Resend is
unconfigured or delivery fails, it still returns HTTP 201 and reports that the
email was not sent.

Keep `DATABASE_URL` and `RESEND_API_KEY` server-side; never prefix them with
`NEXT_PUBLIC_`. See `.env.example` for placeholders.

## Shareable report snapshots

`POST /api/reports` accepts 1–8 supported workload lines, recalculates the
report with the deterministic cost engine, and stores an allowlisted snapshot
in `public.report_snapshots`. A successful response includes a 32-character
unguessable `slug`; `GET /api/reports/{slug}` retrieves that snapshot. Unknown
slugs return 404, and database failures return a generic error without exposing
database details. Apply the migration in `supabase/migrations/` to enable this
storage.

The public page is available at `/r/{slug}`. It sends `noindex, follow` page
metadata so private workload estimates are not added to search results, while
leaving crawler access enabled and providing Open Graph and X card metadata for
social previews. Its dynamic 1200×630 Open Graph image uses only the saved
savings totals and displays a generic fallback card when a snapshot is missing
or unavailable. The public page links back to `/?ref=shared-report`; this
attribution value is static and contains no user data. The results view can
create a share link, copy it, or open a fixed-text X intent containing only
that opaque link.

Snapshots retain workload volumes, models, task and quality requirements,
current and optimized spend, lever totals, per-line recommendations, and
savings. The serializer only emits these explicitly selected fields; it omits
email, company name, notes, IPs, and headers. Workload labels are user-entered,
so do not put sensitive details in them. Database access remains server-side;
the snapshot table is not directly readable by anonymous database roles.

## Decisions

1. **Use AI to extract inputs, not calculate savings.** Gemini drafts
   structured workload fields; Zod validates them, and the user reviews and
   edits them before submission. This keeps cost results deterministic and lets
   users correct inferred values, at the cost of an extra review step.
2. **Use a checked-in pricing catalog instead of live provider billing data.**
   Catalog prices and assumptions make estimates explainable and avoid needing
   access to customer provider accounts. The trade-off is that rates can become
   stale, so sources and check dates must be maintained; estimates are not
   invoice reconciliation.
3. **Make reports shareable by public slug rather than requiring accounts.** A
   random 32-character slug makes sharing simple, while an allowlisted snapshot
   omits contact details and reports use `noindex`. Anyone with the link can
   view the report, however, and user-entered workload labels may contain
   sensitive information.
4. **Use managed PostgreSQL and Upstash rather than operating the database and
   Redis ourselves.** This reduces infrastructure work and provides shared
   persistence and guardrails. It introduces service dependencies, and the
   current five-connections-per-process database pool needs careful sizing as
   deployment concurrency grows.
5. **Save leads independently of email delivery.** The app stores the lead
   first and treats Resend confirmation as best-effort, so a mail failure does
   not discard a valid lead. The trade-off is that email is currently
   attempted within the request (up to an eight-second timeout); a durable
   queue would be preferable if volume or latency grows.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
