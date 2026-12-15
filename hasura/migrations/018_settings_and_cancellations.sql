-- Admin-editable settings, buyer order cancellation, and booking cancellation up to the visit.

-- One row. Only the server (with the admin secret) reads or writes it, so no Hasura role is granted access.
create table if not exists public.platform_settings (
  id integer primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.users (id) on delete set null
);
insert into public.platform_settings (id) values (1) on conflict (id) do nothing;

-- A deposit is whatever share the settings allow, not only 50 or 100.
alter table public.payment_attempts drop constraint if exists payment_attempts_deposit_percent_check;
alter table public.payment_attempts add constraint payment_attempts_deposit_percent_check check (deposit_percent between 1 and 100);
alter table public.escrow_payments drop constraint if exists escrow_payments_deposit_percent_check;
alter table public.escrow_payments add constraint escrow_payments_deposit_percent_check check (deposit_percent between 1 and 100);
alter table public.vet_bookings drop constraint if exists vet_bookings_deposit_percent_check;
alter table public.vet_bookings add constraint vet_bookings_deposit_percent_check check (deposit_percent between 1 and 100);

-- The buyer cancels an order. An order that is only requested or reserved costs nothing. A paid order has its held deposit
-- marked refunded here, and the server then sends the money back less the cancellation fee. Reserved stock is released.
create or replace function public.cancel_order(p_order_number text, p_buyer uuid)
returns setof public.orders
language plpgsql as $$
declare
  o public.orders;
  l public.listings;
  e public.escrow_payments;
begin
  select * into o from public.orders where order_number = p_order_number and buyer_id = p_buyer and status in ('requested', 'reserved', 'confirmed') for update;
  if not found then raise exception 'order_not_cancellable'; end if;
  select * into l from public.listings where id = o.listing_id for update;

  if o.status in ('reserved', 'confirmed') then
    if l.listing_type = 'batch' then
      update public.listings
         set stock_reserved = greatest(stock_reserved - o.quantity, 0), stock_available = stock_available + o.quantity
       where id = l.id;
    elsif l.listing_type = 'upcoming' then
      update public.listings set preordered_quantity = greatest(preordered_quantity - o.quantity, 0) where id = l.id;
    end if;
  end if;

  if o.status = 'confirmed' then
    select * into e from public.escrow_payments where order_id = o.id for update;
    if found and e.status = 'held' then
      update public.escrow_payments set status = 'refunded', resolved_by_user_id = p_buyer, resolved_at = now() where id = e.id;
    end if;
  end if;

  update public.orders set status = 'cancelled' where id = o.id;
  insert into public.audit_log (actor_user_id, actor_name, action, target, area)
  select p_buyer, coalesce(u.full_name, 'Buyer'), 'Buyer cancelled an order', o.order_number || ', ' || l.title, 'Orders' from public.users u where u.id = p_buyer;

  return query select * from public.orders where id = o.id;
end;
$$;

-- The customer can cancel a booking until the visit is close, including after the vet confirmed it. The rules about how close
-- are checked by the server from the settings. A paid fee is marked refunded here.
create or replace function public.cancel_vet_booking(p_booking uuid, p_customer uuid)
returns setof public.vet_bookings
language plpgsql as $$
declare b public.vet_bookings;
begin
  select * into b from public.vet_bookings where id = p_booking and customer_id = p_customer and status in ('awaiting_payment', 'requested', 'confirmed') for update;
  if not found then raise exception 'booking_not_cancellable'; end if;

  update public.vet_bookings
     set status = 'cancelled', payment_status = case when payment_status = 'held' then 'refunded' else payment_status end
   where id = b.id;

  return query select * from public.vet_bookings where id = b.id;
end;
$$;
