# Vaultline — Virtual Number / OTP Resale Platform

A white-label reseller front-end for selling phone numbers & OTP codes
(WhatsApp, Telegram, Instagram, …) built on top of a server-side number
provider API. Next.js 14 (Vercel) + Supabase + an always-on background worker
(Heroku/Railway/Render).

> **White-label rule (critical):** the upstream provider ("MRF SMS") is never
> exposed to users, browsers, SEO content, error copy, or emails. All provider
> calls happen server-side (`lib/provider.js`, `worker/index.js`) and every
> raw upstream error is rewritten into generic site copy before it can be
> shown (`userFacingError()`).

---

## Quick start (local / preview)

```bash
npm install
npm run dev        # http://localhost:3000
```

With **no env vars** the app runs in **DEMO MODE** — a fully working
in-memory simulation of the provider + database (orders arrive OTPs, refunds
fire, chat replies, health checks tick). Perfect for previews.

Demo accounts (shown on the login screen):

| Role  | Email                  | Password   |
| ----- | ---------------------- | ---------- |
| User  | demo@vaultline.app     | demo123    |
| Admin | admin@vaultline.app    | admin123   |

## Going live (real mode)

1. **Database:** run `supabase/migration.sql` in the client's **existing**
   Supabase project (SQL Editor). It is idempotent, backfills the existing
   ~412 auth users into `app_users`, and keeps future signups in sync via a
   trigger — old email/password logins keep working unchanged.
2. **Web (Vercel):** set the env vars from `.env.example`
   (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`, `MRF_API_KEY`, `SESSION_SECRET`,
   `NEXT_PUBLIC_SITE_URL`). Real mode activates automatically — demo store is
   never used when Supabase vars exist.
3. **Worker (Heroku):** deploy the repo, scale `worker: node worker/index.js`
   (see `Procfile`) with the same Supabase + `MRF_API_KEY` env vars. The
   worker polls pending orders every ~4s, auto-expires & auto-refunds on
   timeout, credits cashback/referral bonuses, recalculates VIP tiers, and
   writes `system_health_logs` every minute for the admin health panel.
4. **SEO:** point `NEXT_PUBLIC_SITE_URL` at the domain, submit
   `/sitemap.xml` + `/robots.txt` to Search Console/Bing, and add the
   backlink from https://arslan0299.vercel.app (already-ranking site → new
   site). Site name/SEO are editable live in **Admin → Settings** (no
   redeploy).

## Architecture

```
Browser ──(only ever sees our own domain)──> Next.js API routes (Vercel)
   │                                              │
   │ Supabase Realtime push                       ├─> Supabase (Postgres/Auth/Realtime)
   ▼                                              └─> provider API (server-side only)
Orders/OTP live updates          Background worker (Heroku) ── polls provider ── writes Supabase
```

- `lib/provider.js` — the ONLY file that calls the provider. Errors are
  rewritten to generic copy; 60 req/min token bucket.
- `lib/db.js` — unified data layer (Supabase in production, demo store in
  previews). Margin resolution order: exact tier override → country →
  service → global default; VIP discount applies off the resolved margin,
  cashback credits on completion.
- `lib/store.js` — demo-mode simulation (orders, refunds, chat, health).
- `worker/index.js` — production polling loop (the demo-mode equivalent lives
  in `lib/store.js`).

## Feature map

**User:** dashboard (vault dial), buy flow with exact tier choice + live OTP
countdown ring + cancel lock, order history, wallet & manual top-ups
(JazzCash/EasyPaisa/bank), referral link + one-tap WhatsApp/Telegram share,
reviews (admin-approved), auto-refund on no-OTP, support tickets, custom
live chat widget, instant WhatsApp button, VIP tiers with discounts/cashback,
notifications, profile/2FA, light-dark mode.

**Admin:** maintenance mode, global/service/country/exact-tier margins,
live orders feed with individual + bulk cancel, manual refunds, users
(ban/adjust/sub-admins), services & countries toggles + provider sync,
settings (identity/SEO/loading animation incl. custom GIF/support number/
timeouts), referral & VIP management, top-up approvals, testimonial
moderation (approve/feature), WhatsApp-style live chat inbox, ticket inbox,
System Health (green/yellow/red), audit log, broadcast announcements.

## Open items (per spec §9)

- Final site name — currently the placeholder **Vaultline**; change it in
  Admin → Settings (propagates everywhere, no redeploy).
- Anime art style reference — hero/empty-state art slots are built for it
  (see `VaultHero` in `app/page.jsx`); drop in assets once the client picks
  a reference style.
- Online payment gateway for top-ups (manual flows implemented).

## Deploy notes

- Vercel: framework auto-detected; add env vars; done.
- Heroku: `web` + `worker` dynos per `Procfile`.
- Never commit `.env.local`. The service-role key stays server-side only.
