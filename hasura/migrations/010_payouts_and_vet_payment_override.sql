-- Paying wallets out, and an admin override for vet booking payments.

-- A payout can be to a seller or to a vet, like a wallet entry.
alter table public.payouts alter column seller_id drop not null;
alter table public.payouts add column if not exists vet_id uuid references public.users (id) on delete cascade;
alter table public.payouts add column if not exists note text;
alter table public.payouts drop constraint if exists payouts_one_owner;
alter table public.payouts add constraint payouts_one_owner check (num_nonnulls(seller_id, vet_id) = 1);
create index if not exists payouts_vet_idx on public.payouts (vet_id);

-- The ledger row for a payout points back at the payout, so the two can be traced together.
alter table public.wallet_transactions add column if not exists payout_id uuid references public.payouts (id) on delete set null;

-- What a wallet holds that is ready to be paid out: its completed entries added up.
create or replace function public.wallet_available(p_seller uuid, p_vet uuid) returns numeric
language sql stable as $$
  select coalesce(sum(amount), 0)
    from public.wallet_transactions
   where status = 'completed'
     and ((p_seller is not null and seller_id = p_seller) or (p_vet is not null and vet_id = p_vet));
$$;

-- Moves a payout request along. Approving and rejecting change only the request. Paying takes the money out of the wallet.
create or replace function public.decide_payout(p_payout uuid, p_actor uuid, p_decision text)
returns setof public.payouts
language plpgsql as $$
declare
  p public.payouts;
  actor_name text;
  owner_name text;
begin
  if p_decision not in ('approve', 'pay', 'reject') then raise exception 'bad_decision'; end if;

  select * into p from public.payouts where id = p_payout for update;
  if not found then raise exception 'payout_not_found'; end if;

  -- One payout at a time per wallet, so two admins cannot pay the same balance twice.
  if p.seller_id is not null then perform 1 from public.sellers where id = p.seller_id for update;
  else perform 1 from public.users where id = p.vet_id for update; end if;

  select full_name into actor_name from public.users where id = p_actor;
  select coalesce((select name from public.sellers where id = p.seller_id), (select full_name from public.users where id = p.vet_id)) into owner_name;

  if p_decision = 'approve' then
    if p.status <> 'pending' then raise exception 'payout_not_actionable'; end if;
    update public.payouts set status = 'approved', resolved_by_user_id = p_actor where id = p.id;
  elsif p_decision = 'reject' then
    if p.status not in ('pending', 'approved') then raise exception 'payout_not_actionable'; end if;
    update public.payouts set status = 'rejected', resolved_at = now(), resolved_by_user_id = p_actor where id = p.id;
  else
    if p.status <> 'approved' then raise exception 'payout_not_actionable'; end if;
    if public.wallet_available(p.seller_id, p.vet_id) < p.amount then raise exception 'insufficient_balance'; end if;
    update public.payouts set status = 'paid', resolved_at = now(), resolved_by_user_id = p_actor where id = p.id;
    insert into public.wallet_transactions (seller_id, vet_id, payout_id, type, amount, status, description, counterparty)
    values (p.seller_id, p.vet_id, p.id, 'payout', -p.amount, 'completed', 'Payout from eFarm', 'eFarm');
  end if;

  insert into public.audit_log (actor_user_id, actor_name, action, target, area)
  values (
    p_actor, coalesce(actor_name, 'Admin'),
    case p_decision when 'approve' then 'Approved payout' when 'reject' then 'Rejected payout' else 'Paid out wallet' end,
    owner_name || ', ' || p.amount::text, 'Finance'
  );

  return query select * from public.payouts where id = p.id;
end;
$$;

-- An admin pays a wallet out straight away: the payout is recorded as paid and the money leaves the wallet in one step.
create or replace function public.create_payout(p_seller uuid, p_vet uuid, p_amount numeric, p_actor uuid)
returns setof public.payouts
language plpgsql as $$
declare
  new_id uuid;
  actor_name text;
  owner_name text;
begin
  if num_nonnulls(p_seller, p_vet) <> 1 then raise exception 'one_owner'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'bad_amount'; end if;

  if p_seller is not null then perform 1 from public.sellers where id = p_seller for update;
  else perform 1 from public.users where id = p_vet for update; end if;

  if public.wallet_available(p_seller, p_vet) < p_amount then raise exception 'insufficient_balance'; end if;

  insert into public.payouts (seller_id, vet_id, amount, status, resolved_at, resolved_by_user_id)
  values (p_seller, p_vet, p_amount, 'paid', now(), p_actor)
  returning id into new_id;

  insert into public.wallet_transactions (seller_id, vet_id, payout_id, type, amount, status, description, counterparty)
  values (p_seller, p_vet, new_id, 'payout', -p_amount, 'completed', 'Payout from eFarm', 'eFarm');

  select full_name into actor_name from public.users where id = p_actor;
  select coalesce((select name from public.sellers where id = p_seller), (select full_name from public.users where id = p_vet)) into owner_name;
  insert into public.audit_log (actor_user_id, actor_name, action, target, area)
  values (p_actor, coalesce(actor_name, 'Admin'), 'Paid out wallet', owner_name || ', ' || p_amount::text, 'Finance');

  return query select * from public.payouts where id = new_id;
end;
$$;

-- An admin releases or refunds a vet booking payment that is stuck, for example after three wrong codes.
create or replace function public.admin_resolve_vet_booking(p_booking uuid, p_actor uuid, p_decision text, p_fee_rate numeric)
returns setof public.vet_bookings
language plpgsql as $$
declare
  b public.vet_bookings;
  actor_name text;
begin
  if p_decision not in ('release', 'refund') then raise exception 'bad_decision'; end if;

  select * into b from public.vet_bookings where id = p_booking and payment_status = 'held' and status in ('requested', 'confirmed') for update;
  if not found then raise exception 'booking_not_actionable'; end if;

  select full_name into actor_name from public.users where id = p_actor;

  if p_decision = 'release' then
    -- Only a visit the vet confirmed can be paid out. Paying for a visit the vet never accepted makes no sense.
    if b.status <> 'confirmed' then raise exception 'booking_not_confirmed'; end if;
    perform public.complete_vet_booking(b.id, p_fee_rate);
  else
    update public.vet_bookings set status = 'cancelled', payment_status = 'refunded' where id = b.id;
  end if;

  insert into public.audit_log (actor_user_id, actor_name, action, target, area)
  values (p_actor, coalesce(actor_name, 'Admin'), case p_decision when 'release' then 'Manually released vet payment' else 'Refunded vet booking' end, b.booking_number || ', ' || b.service_name, 'Finance');

  return query select * from public.vet_bookings where id = b.id;
end;
$$;
