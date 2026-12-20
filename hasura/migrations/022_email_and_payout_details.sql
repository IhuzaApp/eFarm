-- Email confirmation, and where sellers and vets want to be paid.

/* ---------- Email confirmation ---------- */

alter table public.users add column if not exists email_verified_at timestamptz;
-- Everyone who already has an account was let in before this existed, so they count as confirmed.
update public.users set email_verified_at = coalesce(created_at, now()) where email_verified_at is null;

create table if not exists public.email_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists email_verifications_user_idx on public.email_verifications (user_id, created_at desc);

/* ---------- Payout details ---------- */

create table if not exists public.payout_accounts (
  user_id uuid primary key references public.users (id) on delete cascade,
  method text not null check (method in ('mobile_money', 'bank')),
  account_name text not null,
  mobile_network text check (mobile_network in ('mtn', 'airtel')),
  mobile_number text,
  bank_name text,
  bank_country text,
  account_number text,
  swift_code text,
  branch text,
  updated_at timestamptz not null default now(),
  check (method <> 'mobile_money' or (mobile_network is not null and mobile_number is not null)),
  check (method <> 'bank' or (bank_name is not null and account_number is not null and swift_code is not null))
);

-- A payout keeps a copy of the details it was requested with, so changing them later never redirects money already asked for.
alter table public.payouts add column if not exists method text not null default 'mobile_money' check (method in ('mobile_money', 'bank'));
alter table public.payouts add column if not exists bank_details jsonb;
