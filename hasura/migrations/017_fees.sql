-- Fees and deposits.
-- A buyer pays a deposit (50% or 100% of the price) plus a separate buyer service fee. What goes into escrow, or is held for a booking, is the deposit only.
-- eFarm keeps: the seller or vet fee (taken from the released deposit), the buyer service fee, a cancellation fee, and a flat payout fee.
-- The gateway's own collection fee is an estimate kept per payment, so eFarm can see what is left of what it charged.

alter table public.payment_attempts add column if not exists deposit_percent integer not null default 100 check (deposit_percent in (50, 100));
-- What goes to the order or booking. The charge (amount) is this plus service_fee.
alter table public.payment_attempts add column if not exists base_amount numeric(12, 2);
alter table public.payment_attempts add column if not exists service_fee numeric(12, 2) not null default 0 check (service_fee >= 0);
alter table public.payment_attempts add column if not exists cancel_fee numeric(12, 2) not null default 0 check (cancel_fee >= 0);
alter table public.payment_attempts add column if not exists gateway_fee numeric(12, 2) not null default 0 check (gateway_fee >= 0);

alter table public.escrow_payments add column if not exists deposit_percent integer not null default 100 check (deposit_percent in (50, 100));
alter table public.vet_bookings add column if not exists deposit_percent integer not null default 100 check (deposit_percent in (50, 100));
alter table public.vet_bookings add column if not exists paid_amount numeric(12, 2);
alter table public.payouts add column if not exists fee numeric(12, 2) not null default 0 check (fee >= 0);

-- Applies a paid attempt. The deposit must be exactly the chosen share of the price.
create or replace function public.settle_payment(p_attempt uuid, p_hash text, p_cipher text)
returns setof public.payment_attempts
language plpgsql as $$
declare
  a public.payment_attempts;
  o public.orders;
  b public.vet_bookings;
  base numeric(12, 2);
begin
  select * into a from public.payment_attempts where id = p_attempt for update;
  if not found then raise exception 'payment_not_found'; end if;
  if a.status <> 'succeeded' then raise exception 'payment_not_succeeded'; end if;
  if a.settled_at is not null or a.refund_status <> 'none' then
    return query select * from public.payment_attempts where id = a.id;
    return;
  end if;
  base := coalesce(a.base_amount, a.amount);

  if a.purpose = 'order' then
    select * into o from public.orders where id = a.order_id for update;
    if found and o.status = 'reserved' and round(o.total_amount * a.deposit_percent / 100.0) = base
       and not exists (select 1 from public.escrow_payments where order_id = o.id) then
      insert into public.escrow_payments (order_id, amount, code_hash, code_ciphertext, status, deposit_percent)
      values (o.id, base, p_hash, p_cipher, 'held', a.deposit_percent);
      update public.orders set status = 'confirmed' where id = o.id;
      update public.payment_attempts set settled_at = now() where id = a.id;
      insert into public.audit_log (actor_name, action, target, area)
      values ('System', 'Payment received and held', o.order_number || ' via ' || upper(a.method), 'Finance');
      return query select * from public.payment_attempts where id = a.id;
      return;
    end if;
  else
    select * into b from public.vet_bookings where id = a.booking_id for update;
    if found and b.status = 'awaiting_payment' and round(b.fee * a.deposit_percent / 100.0) = base then
      update public.vet_bookings
         set status = 'requested', payment_status = 'held', code_hash = p_hash, code_ciphertext = p_cipher, paid_at = now(),
             paid_amount = base, deposit_percent = a.deposit_percent
       where id = b.id;
      update public.payment_attempts set settled_at = now() where id = a.id;
      insert into public.audit_log (actor_name, action, target, area)
      values ('System', 'Payment received and held', b.booking_number || ' via ' || upper(a.method), 'Finance');
      return query select * from public.payment_attempts where id = a.id;
      return;
    end if;
  end if;

  update public.payment_attempts
     set settle_note = 'target_not_payable', refund_status = 'pending'
   where id = a.id;
  insert into public.audit_log (actor_name, action, target, area)
  values ('System', 'Payment received but could not be applied, refund started', a.merchant_reference, 'Finance');
  return query select * from public.payment_attempts where id = a.id;
end;
$$;

-- The vet is credited the deposit that was held, and the platform fee comes off it.
create or replace function public.complete_vet_booking(p_booking uuid, p_fee_rate numeric)
returns setof public.vet_bookings
language plpgsql as $$
declare
  b public.vet_bookings;
  customer_name text;
  held numeric(12, 2);
  platform_fee numeric(12, 2);
begin
  select * into b from public.vet_bookings where id = p_booking and status = 'confirmed' and payment_status = 'held' for update;
  if not found then raise exception 'booking_not_completable'; end if;

  select full_name into customer_name from public.users where id = b.customer_id;
  held := coalesce(b.paid_amount, b.fee);
  platform_fee := round(held * p_fee_rate, 2);

  update public.vet_bookings set status = 'completed', payment_status = 'released', completed_at = now() where id = b.id;

  if held > 0 then
    insert into public.wallet_transactions (vet_id, vet_booking_id, type, amount, status, description, counterparty) values
      (b.vet_id, b.id, 'sale', held, 'completed', b.service_name || ' (' || b.booking_number || ')', customer_name),
      (b.vet_id, b.id, 'fee', -platform_fee, 'completed', 'Platform fee: ' || b.booking_number, null);
  end if;

  insert into public.audit_log (actor_name, action, target, area)
  values ('System', 'Vet payment released with the customer''s code', b.booking_number || ', ' || b.service_name, 'Finance');

  return query select * from public.vet_bookings where id = b.id;
end;
$$;
