-- Changes needed to run the app on this database: order statuses used by pet orders, the animal an order
-- hands over, listing display fields, and the functions that move money and animals atomically.

alter table public.sellers add column if not exists review_count integer not null default 0 check (review_count >= 0);

alter table public.listings add column if not exists location text;
alter table public.listings add column if not exists rating numeric(2, 1) check (rating between 0 and 5);
alter table public.listings add column if not exists review_count integer not null default 0 check (review_count >= 0);

alter table public.orders add column if not exists animal_id uuid references public.animals (id) on delete set null;
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check check (
  status in ('requested', 'approved', 'meeting_scheduled', 'reserved', 'confirmed', 'dispatched', 'delivered', 'completed', 'cancelled', 'declined', 'disputed')
);

-- The buyer sees their code again later, so an encrypted copy is kept next to the hash.
-- Both columns are only ever read by the server, never exposed to any Hasura role.
alter table public.escrow_payments add column if not exists code_ciphertext text;

/* ---------- Money and ownership move together, in one transaction ---------- */

-- Releases a held payment to the seller, then hands the animal to the buyer.
-- p_released_by is 'buyer_code' (the code was entered) or 'admin' (manual release by p_actor).
create or replace function public.release_escrow(p_order_id uuid, p_released_by text, p_actor uuid, p_fee_rate numeric)
returns setof public.escrow_payments
language plpgsql as $$
declare
  e public.escrow_payments;
  o public.orders;
  l public.listings;
  grp text;
  buyer_name text;
  seller_name text;
  actor_name text;
  fee numeric(12, 2);
  target_animal uuid;
  source_animal public.animals;
begin
  if p_released_by not in ('buyer_code', 'admin') then
    raise exception 'bad_release_source';
  end if;

  select * into e from public.escrow_payments where order_id = p_order_id for update;
  if not found then raise exception 'escrow_not_found'; end if;
  if e.status <> 'held' then raise exception 'escrow_not_held'; end if;

  select * into o from public.orders where id = p_order_id for update;
  select * into l from public.listings where id = o.listing_id for update;
  select c.category_group into grp from public.animal_categories c where c.id = l.category_id;
  select full_name into buyer_name from public.users where id = o.buyer_id;
  select name into seller_name from public.sellers where id = o.seller_id;
  fee := round(e.amount * p_fee_rate, 2);

  update public.escrow_payments
     set status = 'released',
         released_by = p_released_by,
         resolved_by_user_id = case when p_released_by = 'admin' then p_actor else null end,
         resolved_at = now()
   where id = e.id;

  update public.orders set status = case when grp = 'farm' then 'delivered' else 'completed' end where id = o.id;

  insert into public.wallet_transactions (seller_id, order_id, type, amount, status, description, counterparty) values
    (o.seller_id, o.id, 'sale', e.amount, 'completed', 'Sale: ' || l.title || ' (' || o.order_number || ')', buyer_name),
    (o.seller_id, o.id, 'fee', -fee, 'completed', 'Platform fee: ' || o.order_number, null);

  -- A single animal moves as it is. A batch order creates the buyer's own record for the animals they bought.
  target_animal := o.animal_id;
  if target_animal is null and l.listing_type = 'individual' then
    target_animal := l.animal_id;
  end if;

  if target_animal is not null then
    update public.animals
       set owner_user_id = o.buyer_id, owner_seller_id = null, status = 'not_for_sale'
     where id = target_animal;
  else
    select * into source_animal from public.animals where id = l.animal_id;
    insert into public.animals (name, category_id, breed, kind, quantity, owner_user_id, status, identifier_kind, identifier_value, verification_status)
    values (
      l.title, l.category_id, l.breed,
      case when l.listing_type = 'individual' then 'individual' else 'group' end,
      o.quantity, o.buyer_id, 'not_for_sale',
      source_animal.identifier_kind, source_animal.identifier_value, 'verified'
    )
    returning id into target_animal;
  end if;

  update public.orders set animal_id = target_animal where id = o.id and animal_id is null;

  insert into public.animal_ownership_history (animal_id, order_id, from_party, to_party, quantity, verified)
  values (target_animal, o.id, seller_name, buyer_name, o.quantity, true);

  insert into public.animal_records (animal_id, record_type, summary, source, recorded_by_name, verification_status)
  values (
    target_animal, 'ownership',
    'Ownership transferred from ' || seller_name || ' to ' || buyer_name || ' (order ' || o.order_number || ', payment released)',
    'system', 'eFarm', 'verified'
  );

  if l.listing_type = 'individual' then
    update public.listings set status = 'sold' where id = l.id;
  else
    update public.listings
       set stock_reserved = greatest(stock_reserved - o.quantity, 0), stock_sold = stock_sold + o.quantity
     where id = l.id;
  end if;

  select full_name into actor_name from public.users where id = p_actor;
  insert into public.audit_log (actor_user_id, actor_name, action, target, area) values (
    case when p_released_by = 'admin' then p_actor else null end,
    case when p_released_by = 'admin' then coalesce(actor_name, 'Admin') else 'System' end,
    case when p_released_by = 'admin' then 'Manually released payment' else 'Payment released with the buyer''s code' end,
    o.order_number || ', ' || l.title,
    'Finance'
  );

  return query select * from public.escrow_payments where id = e.id;
end;
$$;

-- Returns a held payment to the buyer and puts the animals back on sale.
create or replace function public.refund_escrow(p_order_id uuid, p_actor uuid)
returns setof public.escrow_payments
language plpgsql as $$
declare
  e public.escrow_payments;
  o public.orders;
  l public.listings;
  actor_name text;
begin
  select * into e from public.escrow_payments where order_id = p_order_id for update;
  if not found then raise exception 'escrow_not_found'; end if;
  if e.status <> 'held' then raise exception 'escrow_not_held'; end if;

  select * into o from public.orders where id = p_order_id for update;
  select * into l from public.listings where id = o.listing_id for update;

  update public.escrow_payments
     set status = 'refunded', resolved_by_user_id = p_actor, resolved_at = now()
   where id = e.id;
  update public.orders set status = 'cancelled' where id = o.id;

  if l.listing_type <> 'individual' then
    update public.listings
       set stock_reserved = greatest(stock_reserved - o.quantity, 0), stock_available = stock_available + o.quantity
     where id = l.id;
  end if;

  select full_name into actor_name from public.users where id = p_actor;
  insert into public.audit_log (actor_user_id, actor_name, action, target, area)
  values (p_actor, coalesce(actor_name, 'Admin'), 'Refunded buyer', o.order_number || ', ' || l.title, 'Finance');

  return query select * from public.escrow_payments where id = e.id;
end;
$$;

-- Counts a wrong confirmation code. At p_max_attempts the payment is locked until an admin decides.
create or replace function public.record_failed_code_attempt(p_order_id uuid, p_max_attempts integer)
returns setof public.escrow_payments
language plpgsql as $$
declare
  e public.escrow_payments;
  o public.orders;
begin
  select * into e from public.escrow_payments where order_id = p_order_id and status = 'held' for update;
  if not found then raise exception 'escrow_not_held'; end if;

  update public.escrow_payments set failed_attempts = failed_attempts + 1 where id = e.id returning * into e;

  if e.failed_attempts = p_max_attempts then
    select * into o from public.orders where id = p_order_id;
    insert into public.audit_log (actor_name, action, target, area)
    values ('System', 'Confirmation code locked after ' || p_max_attempts || ' wrong attempts', o.order_number, 'Finance');
  end if;

  return query select * from public.escrow_payments where id = e.id;
end;
$$;
