# Aachari International Exim — Official Website

> Built by [Coffee and Codes](https://github.com/coffeeandcodes) — Web Development & AI Services, Chennai.

Export company website: product showcase, flipbook catalogue, certificates, customer enquiries, and an admin dashboard.

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack) + React 19 |
| Language | TypeScript |
| Database / Auth | Supabase (PostgreSQL + Supabase Auth) |
| Images / video | Cloudinary |
| Email | Resend |
| Rate limiting | Upstash Redis |
| Styling | Tailwind CSS 4 |
| Deployment | Vercel |

## Project structure

```
app/
  (site)/            public pages (home, products, catalogue, certificates, faq, contact…)
  (admin)/           admin login + dashboard (client UI)
  api/               public GET routes + /api/admin/* (protected)
components/          UI components (catalogue/CatalogueViewer = flipbook)
lib/
  adminAuth.ts       admin allow-list + session cookie helpers
  data.ts            server-side data loaders (ISR-cached)
  supabase.ts        anon + service-role clients
  resend.ts          enquiry email (HTML-escaped)
  ratelimit.ts       Upstash limiters
proxy.ts             API origin check, admin auth, /dashboard gate (Next 16 "proxy", formerly middleware)
scripts/
  generate_catalogue_pdf.py   build public/catalogue.pdf from Supabase
  optimize_catalogue.py       compress PDF + pre-render flipbook pages (WebP)
supabase/hardening.sql        indexes + Row Level Security policies
docs/AUDIT_REPORT.md          security / performance audit
```

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in values (see below)
npm run dev                  # http://localhost:3000
```

## Environment variables

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon (public) key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key (server only — never expose) |
| `ADMIN_EMAILS` | **Required.** Comma-separated emails allowed into the admin panel |
| `ADMIN_EMAIL` | Inbox that receives enquiry notifications (also used as admin if `ADMIN_EMAILS` is unset) |
| `RESEND_API_KEY` | Resend API key |
| `RESEND_FROM` | Sender on your verified domain, e.g. `Aachari International <noreply@aachariexim.com>` |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis (rate limits) |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary uploads |
| `INTERNAL_API_SECRET` | Optional — lets trusted server-to-server calls skip the API origin check |

## Admin access

Admins sign in with Supabase Auth. Only users listed in `ADMIN_EMAILS` (or with
`app_metadata.role = "admin"`) are accepted. The session is kept in httpOnly
cookies and refreshed automatically.

Also turn **off** public sign-ups: Supabase Dashboard → Authentication → Sign In / Providers → Email → disable "Allow new users to sign up".

## Updating the catalogue

```bash
pip install supabase reportlab pillow requests pymupdf pikepdf
python scripts/generate_catalogue_pdf.py   # builds public/catalogue.pdf
python scripts/optimize_catalogue.py       # compresses it + renders public/catalogue/pages/*.webp
```

Commit both `public/catalogue.pdf` and `public/catalogue/pages/`. The flipbook
(`/catalogue` → "View as Book", or link `/catalogue?view=book`) shows the WebP
pages; "Download PDF" serves the compressed PDF.

## Database

Run `supabase/hardening.sql` in the Supabase SQL editor to add indexes and
lock tables down with Row Level Security (public = read active rows only;
all writes go through the admin API with the service role).

## License

Private project — built and maintained by Coffee and Codes, Chennai.
All rights reserved © 2025 Aachari International Exim Pvt. Ltd.
