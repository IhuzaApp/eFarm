-- Order reservations: one buyer per single animal, and unpaid reservations expire.

alter table public.orders add column if not exists reserved_at timestamptz;
update public.orders set reserved_at = updated_at where status = 'reserved' and reserved_at is null;

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check check (
  status in ('requested', 'approved', 'meeting_scheduled', 'reserved', 'confirmed', 'dispatched', 'delivered', 'completed', 'cancelled', 'declined', 'disputed', 'expired')
);

-- A seller reserves or declines an order that is waiting for them. Reserving a batch moves the animals from available to reserved
-- stock. Reserving a single animal is refused when another buyer already holds it, and it declines the other waiting requests for it.
create or replace function public.decide_order(p_order_number text, p_seller_user uuid, p_decision text)
returns setof public.orders
language plpgsql as $$
declare
  o public.orders;
  l public.listings;
begin
  if p_decision not in ('reserve', 'decline') then
    raise exception 'bad_decision';
  end if;

  select ord.* into o
    from public.orders ord
    join public.sellers s on s.id = ord.seller_id
   where ord.order_number = p_order_number and s.user_id = p_seller_user and ord.status = 'requested'
   for update of ord;
  if not found then raise exception 'order_not_actionable'; end if;

  select * into l from public.listings where id = o.listing_id for update;

  if p_decision = 'reserve' then
    if l.listing_type = 'batch' then
      if l.stock_available < o.quantity then raise exception 'not_enough_stock'; end if;
      update public.listings
         set stock_available = stock_available - o.quantity, stock_reserved = stock_reserved + o.quantity
       where id = l.id;
    elsif l.listing_type = 'upcoming' then
      update public.listings set preordered_quantity = preordered_quantity + o.quantity where id = l.id;
    else
      if exists (
        select 1 from public.orders x
         where x.listing_id = l.id and x.id <> o.id and x.status in ('reserved', 'confirmed', 'dispatched', 'delivered')
      ) then
        raise exception 'already_reserved';
      end if;
      update public.orders set status = 'declined'
       where listing_id = l.id and id <> o.id and status = 'requested';
    end if;
    update public.orders set status = 'reserved', reserved_at = now() where id = o.id;
  else
    update public.orders set status = 'declined' where id = o.id;
  end if;

  return query select * from public.orders where id = o.id;
end;
$$;

-- Reservations that were not paid in time are released: the stock goes back and the order is marked expired. An order with a
-- payment under way, or already paid, is left alone. A payment attempt that has been open for over an hour no longer counts.
create or replace function public.expire_unpaid_orders(p_hours integer)
returns setof public.orders
language plpgsql as $$
declare
  o public.orders;
  l public.listings;
begin
  if p_hours is null or p_hours <= 0 then return; end if;

  for o in
    select ord.* from public.orders ord
     where ord.status = 'reserved'
       and ord.reserved_at is not null
       and ord.reserved_at < now() - make_interval(hours => p_hours)
       and not exists (select 1 from public.escrow_payments e where e.order_id = ord.id)
       and not exists (
         select 1 from public.payment_attempts pa
          where pa.order_id = ord.id and (pa.status = 'succeeded' or (pa.status = 'pending' and pa.created_at > now() - interval '1 hour'))
       )
     for update of ord skip locked
  loop
    select * into l from public.listings where id = o.listing_id for update;
    if l.listing_type = 'batch' then
      update public.listings
         set stock_reserved = greatest(stock_reserved - o.quantity, 0), stock_available = stock_available + o.quantity
       where id = l.id;
    elsif l.listing_type = 'upcoming' then
      update public.listings set preordered_quantity = greatest(preordered_quantity - o.quantity, 0) where id = l.id;
    end if;
    update public.orders set status = 'expired' where id = o.id;
    insert into public.audit_log (actor_user_id, actor_name, action, target, area)
    values (null, 'eFarm system', 'Reservation expired, not paid in time', o.order_number || ', ' || l.title, 'Orders');
    return next o;
  end loop;
  return;
end;
$$;
