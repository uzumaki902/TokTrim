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

## Screenshots

Screenshots of the live app are available in the [`screenshots/`](./screenshots/) folder.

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
