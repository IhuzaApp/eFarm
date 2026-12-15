-- Real payments through the AzamPay gateway (MTN Mobile Money and cards), and payouts back out through it.
-- Nothing here is readable by any Hasura role: only the server, using the admin secret, touches these tables.

create table if not exists public.payment_attempts (
  id uuid primary key default gen_random_uuid(),
  purpose text not null check (purpose in ('order', 'vet_booking')),
  order_id uuid references public.orders (id) on delete restrict,
  booking_id uuid references public.vet_bookings (id) on delete restrict,
  payer_user_id uuid not null references public.users (id) on delete restrict,
  method text not null check (method in ('mtn', 'airtel', 'card')),
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null default 'RWF' check (currency = 'RWF'),
  -- Our own reference, sent to the gateway. Unique, so one attempt can never be charged twice.
  merchant_reference text not null unique,
  pg_reference text,
  -- What the gateway last said, and our own reading of it.
  provider_status text,
  status text not null default 'created' check (status in ('created', 'pending', 'succeeded', 'failed', 'expired', 'cancelled')),
  failure_code text,
  checkout_url text,
  -- The MTN number that paid. Kept so a refund can go back to the same wallet.
  payer_account text,
  provider_version integer not null default 0,
  -- Set once the money has been applied to the order or booking. Applying it twice is impossible.
  settled_at timestamptz,
  settle_note text,
  refund_status text not null default 'none' check (refund_status in ('none', 'pending', 'succeeded', 'failed')),
  refund_reference text,
  refund_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint payment_one_target check (num_nonnulls(order_id, booking_id) = 1)
);
create index if not exists payment_attempts_order_idx on public.payment_attempts (order_id);
create index if not exists payment_attempts_booking_idx on public.payment_attempts (booking_id);
create index if not exists payment_attempts_payer_idx on public.payment_attempts (payer_user_id, created_at desc);
create index if not exists payment_attempts_pg_idx on public.payment_attempts (pg_reference);
create index if not exists payment_attempts_refund_idx on public.payment_attempts (refund_status) where refund_status in ('pending', 'failed');

drop trigger if exists set_updated_at on public.payment_attempts;
create trigger set_updated_at before update on public.payment_attempts for each row execute function public.set_updated_at();

-- Every webhook has an ID. Remembering it means a repeated delivery changes nothing.
create table if not exists public.payment_events (
  event_id text primary key,
  event_type text,
  received_at timestamptz not null default now()
);

/* ---------- Money in: applying a paid attempt to its order or booking ---------- */

-- Called once the server has confirmed with the gateway that the attempt was paid. In one transaction it holds the money
-- (an escrow row for an order, a held fee for a booking) and stores the hash of the confirmation code.
-- If the order or booking can no longer take the payment, the attempt is marked for refund instead of being lost.
create or replace function public.settle_payment(p_attempt uuid, p_hash text, p_cipher text)
returns setof public.payment_attempts
language plpgsql as $$
declare
  a public.payment_attempts;
  o public.orders;
  b public.vet_bookings;
begin
  select * into a from public.payment_attempts where id = p_attempt for update;
  if not found then raise exception 'payment_not_found'; end if;
  if a.status <> 'succeeded' then raise exception 'payment_not_succeeded'; end if;
  if a.settled_at is not null or a.refund_status <> 'none' then
    return query select * from public.payment_attempts where id = a.id;
    return;
  end if;

  if a.purpose = 'order' then
    select * into o from public.orders where id = a.order_id for update;
    if found and o.status = 'reserved' and o.total_amount = a.amount
       and not exists (select 1 from public.escrow_payments where order_id = o.id) then
      insert into public.escrow_payments (order_id, amount, code_hash, code_ciphertext, status)
      values (o.id, a.amount, p_hash, p_cipher, 'held');
      update public.orders set status = 'confirmed' where id = o.id;
      update public.payment_attempts set settled_at = now() where id = a.id;
      insert into public.audit_log (actor_name, action, target, area)
      values ('System', 'Payment received and held', o.order_number || ' via ' || upper(a.method), 'Finance');
      return query select * from public.payment_attempts where id = a.id;
      return;
    end if;
  else
    select * into b from public.vet_bookings where id = a.booking_id for update;
    if found and b.status = 'awaiting_payment' and b.fee = a.amount then
      update public.vet_bookings
         set status = 'requested', payment_status = 'held', code_hash = p_hash, code_ciphertext = p_cipher, paid_at = now()
       where id = b.id;
      update public.payment_attempts set settled_at = now() where id = a.id;
      insert into public.audit_log (actor_name, action, target, area)
      values ('System', 'Payment received and held', b.booking_number || ' via ' || upper(a.method), 'Finance');
      return query select * from public.payment_attempts where id = a.id;
      return;
    end if;
  end if;

  -- Paid, but the order or booking was cancelled, or changed, while the customer was paying. The money goes back.
  update public.payment_attempts
     set settle_note = 'target_not_payable', refund_status = 'pending'
   where id = a.id;
  insert into public.audit_log (actor_name, action, target, area)
  values ('System', 'Payment received but could not be applied, refund started', a.merchant_reference, 'Finance');
  return query select * from public.payment_attempts where id = a.id;
end;
$$;

/* ---------- Money out: payouts to a seller's or vet's MTN number ---------- */

alter table public.payouts add column if not exists destination_account text;
alter table public.payouts add column if not exists merchant_reference text;
alter table public.payouts add column if not exists pg_reference text;
alter table public.payouts add column if not exists provider_status text;
alter table public.payouts add column if not exists failure_code text;
alter table public.payouts add column if not exists processing_started_at timestamptz;
create unique index if not exists payouts_merchant_reference_idx on public.payouts (merchant_reference) where merchant_reference is not null;

alter table public.payouts drop constraint if exists payouts_status_check;
alter table public.payouts add constraint payouts_status_check check (status in ('pending', 'approved', 'processing', 'paid', 'rejected'));

-- What a wallet can still ask for: its balance minus payouts that are already waiting, approved or being sent.
create or replace function public.wallet_requestable(p_seller uuid, p_vet uuid) returns numeric
language sql stable as $$
  select public.wallet_available(p_seller, p_vet) - coalesce((
    select sum(amount) from public.payouts
     where status in ('pending', 'approved', 'processing')
       and ((p_seller is not null and seller_id = p_seller) or (p_vet is not null and vet_id = p_vet))
  ), 0);
$$;

-- A seller or vet asks to be paid out. The amount can never be more than what is free in the wallet.
create or replace function public.request_payout(p_seller uuid, p_vet uuid, p_amount numeric, p_account text)
returns setof public.payouts
language plpgsql as $$
declare new_id uuid;
begin
  if num_nonnulls(p_seller, p_vet) <> 1 then raise exception 'one_owner'; end if;
  if p_amount is null or p_amount < 1 or p_amount <> trunc(p_amount) then raise exception 'bad_amount'; end if;

  if p_seller is not null then perform 1 from public.sellers where id = p_seller for update;
  else perform 1 from public.users where id = p_vet for update; end if;

  if public.wallet_requestable(p_seller, p_vet) < p_amount then raise exception 'insufficient_balance'; end if;

  insert into public.payouts (seller_id, vet_id, amount, status, destination_account)
  values (p_seller, p_vet, p_amount, 'pending', p_account)
  returning id into new_id;

  return query select * from public.payouts where id = new_id;
end;
$$;

-- An admin sends an approved payout. It becomes 'processing' with its own reference until the gateway answers.
create or replace function public.start_payout(p_payout uuid, p_actor uuid, p_reference text)
returns setof public.payouts
language plpgsql as $$
declare
  p public.payouts;
  actor_name text;
  owner_name text;
begin
  select * into p from public.payouts where id = p_payout for update;
  if not found then raise exception 'payout_not_found'; end if;
  if p.status <> 'approved' then raise exception 'payout_not_actionable'; end if;

  if p.seller_id is not null then perform 1 from public.sellers where id = p.seller_id for update;
  else perform 1 from public.users where id = p.vet_id for update; end if;

  -- This payout already counts as open, so a negative result means the wallet is over-committed.
  if public.wallet_requestable(p.seller_id, p.vet_id) < 0 then raise exception 'insufficient_balance'; end if;

  update public.payouts
     set status = 'processing', merchant_reference = p_reference, resolved_by_user_id = p_actor, processing_started_at = now(), failure_code = null
   where id = p.id;

  select full_name into actor_name from public.users where id = p_actor;
  select coalesce((select name from public.sellers where id = p.seller_id), (select full_name from public.users where id = p.vet_id)) into owner_name;
  insert into public.audit_log (actor_user_id, actor_name, action, target, area)
  values (p_actor, coalesce(actor_name, 'Admin'), 'Sent payout', owner_name || ', ' || p.amount::text, 'Finance');

  return query select * from public.payouts where id = p.id;
end;
$$;

-- The gateway has given a final answer. Success takes the money out of the wallet once. Failure puts the payout back to approved.
create or replace function public.finish_payout(p_payout uuid, p_success boolean, p_pg_reference text, p_status text, p_failure text)
returns setof public.payouts
language plpgsql as $$
declare
  p public.payouts;
begin
  select * into p from public.payouts where id = p_payout for update;
  if not found then raise exception 'payout_not_found'; end if;
  if p.status <> 'processing' then return query select * from public.payouts where id = p.id; return; end if;

  if p_success then
    update public.payouts
       set status = 'paid', resolved_at = now(), pg_reference = coalesce(p_pg_reference, pg_reference), provider_status = p_status, failure_code = null
     where id = p.id;
    insert into public.wallet_transactions (seller_id, vet_id, payout_id, type, amount, status, description, counterparty)
    values (p.seller_id, p.vet_id, p.id, 'payout', -p.amount, 'completed', 'Payout to MTN ' || coalesce(right(p.destination_account, 4), ''), 'eFarm');
    insert into public.audit_log (actor_name, action, target, area)
    values ('System', 'Payout delivered', p.merchant_reference, 'Finance');
  else
    update public.payouts
       set status = 'approved', pg_reference = coalesce(p_pg_reference, pg_reference), provider_status = p_status, failure_code = p_failure
     where id = p.id;
    insert into public.audit_log (actor_name, action, target, area)
    values ('System', 'Payout failed: ' || coalesce(p_failure, 'unknown'), p.merchant_reference, 'Finance');
  end if;

  return query select * from public.payouts where id = p.id;
end;
$$;
