-- ============================================================================
-- VAULTLINE — Supabase migration (run in the client's EXISTING project via
-- SQL Editor). Adds new tables alongside existing data. Existing auth users
-- (the ~412 accounts) are backfilled into app_users automatically and a
-- trigger keeps new signups in sync, so old email/password logins keep
-- working unchanged.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) app_users — links 1:1 to auth.users
-- ---------------------------------------------------------------------------
create table if not exists public.app_users (
  id                  uuid primary key references auth.users(id) on delete cascade,
  email               text unique not null,
  full_name           text,
  wallet_balance      numeric(10,2) not null default 0,
  role                text not null default 'user' check (role in ('user','admin','superadmin','support')),
  status              text not null default 'active' check (status in ('active','banned')),
  referral_code       text unique,
  referred_by         uuid references public.app_users(id),
  total_spend         numeric(12,2) not null default 0,
  vip_tier_id         int,
  two_fa_enabled      boolean not null default false,
  last_seen           timestamptz,
  created_at          timestamptz not null default now()
);

create index if not exists app_users_role_idx on public.app_users (role);

-- backfill EXISTING auth users (does nothing for rows that already exist)
insert into public.app_users (id, email, full_name)
select u.id, u.email, coalesce(u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1))
from auth.users u
on conflict (id) do nothing;

-- keep future signups in sync automatically
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.app_users (id, email, full_name, referral_code, referred_by)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    'VLT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
    (select id from public.app_users where referral_code = new.raw_user_meta_data->>'ref' limit 1)
  )
  on conflict (id) do nothing;
  -- record the referral link, if any
  insert into public.referrals (referrer_id, referred_id, bonus_amount, status)
  select r.id, new.id, 100, 'pending'
  from public.app_users r
  where r.referral_code = new.raw_user_meta_data->>'ref'
  on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 2) catalog: services / countries / tiers
-- ---------------------------------------------------------------------------
create table if not exists public.services (
  id                      serial primary key,
  service_type            text unique not null,
  service_name            text not null,
  icon_url                text,
  enabled_on_site         boolean not null default true,
  default_margin_percent  numeric(5,2),
  updated_at              timestamptz not null default now()
);

create table if not exists public.countries (
  id                      serial primary key,
  mrf_country_id          int unique not null,
  name                    text not null,
  code                    text,
  flag_emoji              text,
  default_margin_percent  numeric(5,2)
);

create table if not exists public.service_country_tiers (
  id                        serial primary key,
  service_id                int not null references public.services(id) on delete cascade,
  country_id                int not null references public.countries(id) on delete cascade,
  tier_number               int not null,
  tier_rank                 text,
  mrf_base_price            numeric(10,2) not null default 0,
  margin_override_percent   numeric(5,2),
  is_active                 boolean not null default true,
  last_synced_at            timestamptz,
  unique (service_id, country_id, tier_number)
);
create index if not exists sct_service_country_idx on public.service_country_tiers (service_id, country_id);

-- ---------------------------------------------------------------------------
-- 3) orders
-- ---------------------------------------------------------------------------
create table if not exists public.orders (
  id                    uuid primary key default gen_random_uuid(),
  provider_order_id     text unique,          -- upstream reference (never exposed to users)
  user_id               uuid not null references public.app_users(id),
  service_id            int not null references public.services(id),
  country_id            int not null references public.countries(id),
  tier_number           int not null,         -- EXACT tier the user picked
  tier_rank             text,
  phone_number          text,
  cost_price            numeric(10,2),
  sold_price            numeric(10,2) not null,
  status                text not null default 'pending' check (status in ('pending','active','completed','expired','cancelled')),
  otp_code              text,
  cancel_locked_until   timestamptz,
  expires_at            timestamptz,
  created_at            timestamptz not null default now(),
  completed_at          timestamptz,
  refunded              boolean not null default false
);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_user_created_idx on public.orders (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 4) wallet transactions
-- ---------------------------------------------------------------------------
create table if not exists public.wallet_transactions (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.app_users(id),
  order_id          uuid references public.orders(id),
  type              text not null check (type in ('purchase','refund','topup','admin_adjustment','referral_bonus','cashback','payout')),
  amount            numeric(10,2) not null,
  balance_after     numeric(10,2),
  created_at        timestamptz not null default now()
);
create index if not exists wallet_txn_user_idx on public.wallet_transactions (user_id, created_at desc);

-- atomic wallet adjustment used by API routes and the worker
create or replace function public.adjust_wallet(p_user_id uuid, p_delta numeric)
returns numeric language plpgsql security definer set search_path = public as $$
declare new_bal numeric(10,2);
begin
  update public.app_users
     set wallet_balance = wallet_balance + p_delta
   where id = p_user_id
  returning wallet_balance into new_bal;
  return new_bal;
end $$;

create or replace function public.bump_total_spend(p_user_id uuid, p_amount numeric)
returns void language sql security definer set search_path = public as $$
  update public.app_users set total_spend = total_spend + p_amount where id = p_user_id;
$$;

-- ---------------------------------------------------------------------------
-- 5) platform settings (single row, id = 1)
-- ---------------------------------------------------------------------------
create table if not exists public.platform_settings (
  id                          int primary key default 1 check (id = 1),
  global_margin_percent       numeric(5,2) not null default 25,
  maintenance_mode            boolean not null default false,
  maintenance_message         text default 'We are upgrading the vault. Back shortly.',
  site_name                   text default 'Vaultline',
  seo_title                   text default 'Vaultline — Virtual Numbers & Instant OTPs',
  seo_meta_description        text default 'Buy virtual numbers and receive OTP codes instantly. Automatic refund if no OTP arrives. A project by arslan0299.',
  seo_keywords                text default 'virtual numbers, otp, whatsapp otp, vaultline, arslan0299',
  loading_style               text default 'ring' check (loading_style in ('ring','dots','pulse-orb','custom-gif')),
  loading_gif_url             text,
  support_whatsapp_number     text,
  otp_wait_timeout_seconds    int not null default 300,
  cancel_lock_seconds         int not null default 17,
  referral_commission_percent numeric(5,2) not null default 10,
  referral_min_payout         numeric(10,2) not null default 500,
  updated_at                  timestamptz,
  updated_by                  uuid references public.app_users(id)
);

insert into public.platform_settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 6) vip tiers
-- ---------------------------------------------------------------------------
create table if not exists public.vip_tiers (
  id                        serial primary key,
  tier_name                 text not null check (tier_name in ('Bronze','Silver','Gold')),
  min_total_spend           numeric(10,2) not null default 0,
  margin_discount_percent   numeric(5,2) not null default 0,
  cashback_percent          numeric(5,2) not null default 0,
  priority_support          boolean not null default false,
  updated_at                timestamptz
);

insert into public.vip_tiers (id, tier_name, min_total_spend, margin_discount_percent, cashback_percent, priority_support)
values
  (1, 'Bronze', 0,     0, 1,   false),
  (2, 'Silver', 5000,  5, 2.5, true),
  (3, 'Gold',   20000, 10, 5,  true)
on conflict (id) do nothing;

update public.app_users u set vip_tier_id = 1 where u.vip_tier_id is null;

-- ---------------------------------------------------------------------------
-- 7) referrals / topups / testimonials / tickets / chat / notifications
-- ---------------------------------------------------------------------------
create table if not exists public.referrals (
  id             uuid primary key default gen_random_uuid(),
  referrer_id    uuid not null references public.app_users(id),
  referred_id    uuid not null references public.app_users(id),
  bonus_amount   numeric(10,2) not null default 100,
  status         text not null default 'pending' check (status in ('pending','credited')),
  created_at     timestamptz not null default now(),
  unique (referrer_id, referred_id)
);

create table if not exists public.topup_requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.app_users(id),
  amount      numeric(10,2) not null,
  method      text not null,
  reference   text not null,
  status      text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at  timestamptz not null default now()
);

create table if not exists public.testimonials (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.app_users(id),
  rating      int not null check (rating between 1 and 5),
  comment     text not null,
  approved    boolean not null default false,
  featured    boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.support_tickets (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.app_users(id),
  subject     text not null,
  status      text not null default 'open' check (status in ('open','closed')),
  priority    text not null default 'normal' check (priority in ('normal','high')),
  messages    jsonb not null default '[]',
  created_at  timestamptz not null default now()
);

-- custom in-house live chat (NOT a third-party widget)
create table if not exists public.chat_threads (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null unique references public.app_users(id),
  status            text not null default 'open' check (status in ('open','closed')),
  last_message_at   timestamptz,
  unread_by_admin   boolean not null default false,
  unread_by_user    boolean not null default false
);

create table if not exists public.chat_messages (
  id            uuid primary key default gen_random_uuid(),
  thread_id     uuid not null references public.chat_threads(id) on delete cascade,
  sender_type   text not null check (sender_type in ('user','admin')),
  sender_id     uuid not null,
  message       text not null,
  created_at    timestamptz not null default now()
);
create index if not exists chat_msg_thread_idx on public.chat_messages (thread_id, created_at);

create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.app_users(id),
  title       text not null,
  body        text,
  read        boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.announcements (
  id          uuid primary key default gen_random_uuid(),
  message     text not null,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 8) system health + admin audit log
-- ---------------------------------------------------------------------------
create table if not exists public.system_health_logs (
  id          uuid primary key default gen_random_uuid(),
  check_type  text not null check (check_type in ('mrf_api','supabase_db','heroku_worker','stuck_orders','vercel_functions')),
  status      text not null check (status in ('ok','warning','critical')),
  message     text,
  checked_at  timestamptz not null default now()
);
create index if not exists health_checked_idx on public.system_health_logs (checked_at desc);

create table if not exists public.admin_audit_log (
  id          uuid primary key default gen_random_uuid(),
  admin_id    uuid references public.app_users(id),
  action      text not null,
  target      text,
  old_value   jsonb,
  new_value   jsonb,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 9) Realtime — push order/chat/notification updates to browsers
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.chat_messages;
alter publication supabase_realtime add table public.chat_threads;
alter publication supabase_realtime add table public.notifications;

-- ---------------------------------------------------------------------------
-- 10) Row Level Security — users see only their own rows; the web app and
-- worker use the service-role key (bypasses RLS) and admin checks happen
-- server-side. These policies are a safety net for direct client access.
-- ---------------------------------------------------------------------------
alter table public.app_users            enable row level security;
alter table public.orders               enable row level security;
alter table public.wallet_transactions  enable row level security;
alter table public.topup_requests       enable row level security;
alter table public.testimonials         enable row level security;
alter table public.support_tickets      enable row level security;
alter table public.chat_threads         enable row level security;
alter table public.chat_messages        enable row level security;
alter table public.notifications        enable row level security;
alter table public.referrals            enable row level security;

drop policy if exists "own profile" on public.app_users;
create policy "own profile" on public.app_users
  for select using (id = auth.uid());

drop policy if exists "own orders" on public.orders;
create policy "own orders" on public.orders
  for select using (user_id = auth.uid());

drop policy if exists "own wallet" on public.wallet_transactions;
create policy "own wallet" on public.wallet_transactions
  for select using (user_id = auth.uid());

drop policy if exists "own topups" on public.topup_requests;
create policy "own topups" on public.topup_requests
  for select using (user_id = auth.uid());

drop policy if exists "own tickets" on public.support_tickets;
create policy "own tickets" on public.support_tickets
  for all using (user_id = auth.uid());

drop policy if exists "own thread" on public.chat_threads;
create policy "own thread" on public.chat_threads
  for select using (user_id = auth.uid());

drop policy if exists "public testimonials" on public.testimonials;
create policy "public testimonials" on public.testimonials
  for select using (approved = true or user_id = auth.uid());

drop policy if exists "own notifications" on public.notifications;
create policy "own notifications" on public.notifications
  for select using (user_id = auth.uid());

drop policy if exists "own referrals" on public.referrals;
create policy "own referrals" on public.referrals
  for select using (referrer_id = auth.uid() or referred_id = auth.uid());

-- NOTE: table creation is idempotent (IF NOT EXISTS) — safe to re-run.
-- Existing tables/data in this project were intentionally not touched.
