-- A seller reserves or declines an order that is waiting for them. Reserving moves the animals from
-- available to reserved stock in the same transaction.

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
    end if;
    update public.orders set status = 'reserved' where id = o.id;
  else
    update public.orders set status = 'declined' where id = o.id;
  end if;

  return query select * from public.orders where id = o.id;
end;
$$;
