-- Veterinary services and bookings.
-- A vet lists services with fees. A customer books a slot of at most four hours and pays the fee, which is held.
-- The customer gets a confirmation code. After the visit the vet enters it, and the fee is released to the vet's wallet.

alter table public.vet_profiles add column if not exists specialties text[] not null default '{}';
alter table public.vet_profiles add column if not exists about text;

create table if not exists public.vet_services (
  id uuid primary key default gen_random_uuid(),
  vet_id uuid not null references public.users (id) on delete cascade,
  name text not null,
  description text,
  fee numeric(12, 2) not null check (fee >= 0),
  duration_minutes integer not null default 60 check (duration_minutes between 15 and 240),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists vet_services_vet_idx on public.vet_services (vet_id);

create sequence if not exists public.vet_booking_number_seq start 1000;

create table if not exists public.vet_bookings (
  id uuid primary key default gen_random_uuid(),
  booking_number text unique,
  vet_id uuid not null references public.users (id) on delete restrict,
  customer_id uuid not null references public.users (id) on delete restrict,
  service_id uuid not null references public.vet_services (id) on delete restrict,
  -- The name and fee are copied, so a later change to the service does not alter a booking that was already paid.
  service_name text not null,
  fee numeric(12, 2) not null check (fee >= 0),
  scheduled_start timestamptz not null,
  duration_minutes integer not null check (duration_minutes between 30 and 240),
  animal_id uuid references public.animals (id) on delete set null,
  animal_type text not null,
  animals_count integer not null default 1 check (animals_count >= 1),
  location text not null,
  contact_phone text not null,
  details text,
  urgency text not null default 'routine' check (urgency in ('routine', 'urgent')),
  status text not null default 'awaiting_payment' check (status in ('awaiting_payment', 'requested', 'confirmed', 'completed', 'declined', 'cancelled')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'held', 'released', 'refunded')),
  -- Only a hash and an encrypted copy of the confirmation code are stored. Never exposed to any role.
  code_hash text,
  code_ciphertext text,
  failed_attempts integer not null default 0 check (failed_attempts >= 0),
  paid_at timestamptz,
  confirmed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vet_bookings_not_self check (vet_id <> customer_id)
);
create index if not exists vet_bookings_vet_idx on public.vet_bookings (vet_id, scheduled_start);
create index if not exists vet_bookings_customer_idx on public.vet_bookings (customer_id, scheduled_start desc);
-- The registry ID the customer typed, so the vet sees it without any access to the animal's file.
alter table public.vet_bookings add column if not exists animal_public_id text;

create or replace function public.assign_vet_booking_number() returns trigger
language plpgsql as $$
begin
  if new.booking_number is null then
    new.booking_number = 'VB-' || lpad(nextval('public.vet_booking_number_seq')::text, 6, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists assign_vet_booking_number on public.vet_bookings;
create trigger assign_vet_booking_number before insert on public.vet_bookings for each row execute function public.assign_vet_booking_number();
drop trigger if exists set_updated_at on public.vet_bookings;
create trigger set_updated_at before update on public.vet_bookings for each row execute function public.set_updated_at();

-- A vet's wallet uses the same transactions table as a seller's.
alter table public.wallet_transactions alter column seller_id drop not null;
alter table public.wallet_transactions add column if not exists vet_id uuid references public.users (id) on delete cascade;
alter table public.wallet_transactions add column if not exists vet_booking_id uuid references public.vet_bookings (id) on delete set null;
alter table public.wallet_transactions drop constraint if exists wallet_one_owner;
alter table public.wallet_transactions add constraint wallet_one_owner check (num_nonnulls(seller_id, vet_id) = 1);
create index if not exists wallet_transactions_vet_idx on public.wallet_transactions (vet_id, created_at desc);

/* ---------- Each change is one transaction ---------- */

-- The vet confirms or declines a paid request. Declining returns the fee to the customer.
create or replace function public.decide_vet_booking(p_booking uuid, p_vet uuid, p_decision text)
returns setof public.vet_bookings
language plpgsql as $$
declare b public.vet_bookings;
begin
  if p_decision not in ('confirm', 'decline') then raise exception 'bad_decision'; end if;

  select * into b from public.vet_bookings where id = p_booking and vet_id = p_vet and status = 'requested' for update;
  if not found then raise exception 'booking_not_actionable'; end if;

  if p_decision = 'confirm' then
    if exists (
      select 1 from public.vet_bookings o
       where o.vet_id = b.vet_id and o.id <> b.id and o.status = 'confirmed'
         and tstzrange(o.scheduled_start, o.scheduled_start + o.duration_minutes * interval '1 minute')
          && tstzrange(b.scheduled_start, b.scheduled_start + b.duration_minutes * interval '1 minute')
    ) then
      raise exception 'slot_taken';
    end if;
    update public.vet_bookings set status = 'confirmed', confirmed_at = now() where id = b.id;
  else
    update public.vet_bookings set status = 'declined', payment_status = 'refunded' where id = b.id;
  end if;

  return query select * from public.vet_bookings where id = b.id;
end;
$$;

-- The customer gave the vet the code after the visit. Releases the fee to the vet's wallet.
create or replace function public.complete_vet_booking(p_booking uuid, p_fee_rate numeric)
returns setof public.vet_bookings
language plpgsql as $$
declare
  b public.vet_bookings;
  customer_name text;
  platform_fee numeric(12, 2);
begin
  select * into b from public.vet_bookings where id = p_booking and status = 'confirmed' and payment_status = 'held' for update;
  if not found then raise exception 'booking_not_completable'; end if;

  select full_name into customer_name from public.users where id = b.customer_id;
  platform_fee := round(b.fee * p_fee_rate, 2);

  update public.vet_bookings set status = 'completed', payment_status = 'released', completed_at = now() where id = b.id;

  if b.fee > 0 then
    insert into public.wallet_transactions (vet_id, vet_booking_id, type, amount, status, description, counterparty) values
      (b.vet_id, b.id, 'sale', b.fee, 'completed', b.service_name || ' (' || b.booking_number || ')', customer_name),
      (b.vet_id, b.id, 'fee', -platform_fee, 'completed', 'Platform fee: ' || b.booking_number, null);
  end if;

  insert into public.audit_log (actor_name, action, target, area)
  values ('System', 'Vet payment released with the customer''s code', b.booking_number || ', ' || b.service_name, 'Finance');

  return query select * from public.vet_bookings where id = b.id;
end;
$$;

-- The customer cancels before the vet has confirmed. A paid fee goes back to them.
create or replace function public.cancel_vet_booking(p_booking uuid, p_customer uuid)
returns setof public.vet_bookings
language plpgsql as $$
declare b public.vet_bookings;
begin
  select * into b from public.vet_bookings where id = p_booking and customer_id = p_customer and status in ('awaiting_payment', 'requested') for update;
  if not found then raise exception 'booking_not_cancellable'; end if;

  update public.vet_bookings
     set status = 'cancelled', payment_status = case when payment_status = 'held' then 'refunded' else payment_status end
   where id = b.id;

  return query select * from public.vet_bookings where id = b.id;
end;
$$;

-- Counts a wrong code. At p_max the booking is locked until an admin decides.
create or replace function public.record_failed_booking_code(p_booking uuid, p_max integer)
returns setof public.vet_bookings
language plpgsql as $$
declare b public.vet_bookings;
begin
  select * into b from public.vet_bookings where id = p_booking and status = 'confirmed' and payment_status = 'held' for update;
  if not found then raise exception 'booking_not_completable'; end if;

  update public.vet_bookings set failed_attempts = failed_attempts + 1 where id = b.id returning * into b;

  if b.failed_attempts = p_max then
    insert into public.audit_log (actor_name, action, target, area)
    values ('System', 'Vet booking code locked after ' || p_max || ' wrong attempts', b.booking_number, 'Finance');
  end if;

  return query select * from public.vet_bookings where id = b.id;
end;
$$;
