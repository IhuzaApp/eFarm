-- Electronic receipts. Every time money moves for a person (they pay, are refunded, earn, or are paid out) one receipt is issued and emailed as a PDF.
-- The QR code on the PDF opens /verify/<token>, which shows the receipt and what has happened to the money since.

create sequence if not exists public.receipt_number_seq start 100001;

create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('RC-' || nextval('public.receipt_number_seq')),
  -- A long random value that only the owner of the PDF and its QR code knows.
  token text not null unique,
  kind text not null check (kind in ('payment', 'earning', 'refund', 'payout')),
  user_id uuid references public.users (id) on delete set null,
  ref_type text not null check (ref_type in ('attempt', 'order', 'vet_booking', 'payout')),
  ref_id uuid not null,
  title text not null,
  -- What was on the PDF when it was issued: lines, amounts and who it was issued to.
  data jsonb not null,
  created_at timestamptz not null default now(),
  -- One receipt per event and person, so a repeated callback never sends a second one.
  unique (kind, ref_type, ref_id, user_id)
);
create index if not exists receipts_user_idx on public.receipts (user_id, created_at desc);
