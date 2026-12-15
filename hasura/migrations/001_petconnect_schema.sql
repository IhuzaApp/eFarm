-- eFarm schema. Every primary key is a UUID (gen_random_uuid()).
-- Human-readable codes (animals.public_id, orders.order_number) are separate unique columns,
-- so vets and owners can still quote "EF-DOG-1001" while relations use UUIDs.
-- Safe to re-run: everything is guarded with IF NOT EXISTS / OR REPLACE.

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

/* ---------- People ---------- */

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  auth_id text unique,
  email text not null,
  full_name text not null,
  phone text,
  city text,
  role text not null default 'buyer' check (role in ('buyer', 'seller', 'veterinarian', 'admin')),
  status text not null default 'pending' check (status in ('active', 'pending', 'suspended', 'rejected')),
  last_active_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists users_email_lower_key on public.users (lower(email));

create table if not exists public.vet_profiles (
  user_id uuid primary key references public.users (id) on delete cascade,
  clinic text not null,
  licence_number text not null unique,
  district text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sellers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete restrict,
  name text not null,
  kind text not null default 'individual' check (kind in ('individual', 'breeder', 'farm', 'rescue')),
  city text,
  district text,
  about text,
  rating numeric(2, 1) check (rating between 0 and 5),
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected', 'suspended')),
  documents jsonb not null default '[]'::jsonb,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sellers_user_id_idx on public.sellers (user_id);

/* ---------- Categories (config-driven, add rows to support new animals) ---------- */

create table if not exists public.animal_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  emoji text not null default '🐾',
  category_group text not null check (category_group in ('pet', 'farm')),
  registry_prefix text not null check (registry_prefix ~ '^[A-Z]{3}$'),
  breeds text[] not null default '{}',
  enabled boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

/* ---------- Registry: every animal or group has a permanent record ---------- */

create sequence if not exists public.animal_public_id_seq start 1000;

create table if not exists public.animals (
  id uuid primary key default gen_random_uuid(),
  public_id text unique,
  name text not null,
  category_id uuid not null references public.animal_categories (id),
  breed text,
  kind text not null default 'individual' check (kind in ('individual', 'group')),
  quantity integer not null default 1 check (quantity >= 0),
  gender text check (gender in ('male', 'female', 'unknown')),
  date_of_birth date,
  owner_user_id uuid references public.users (id) on delete set null,
  owner_seller_id uuid references public.sellers (id) on delete set null,
  status text not null default 'not_for_sale' check (status in ('not_for_sale', 'for_sale', 'adoption', 'upcoming', 'reserved', 'sold')),
  identifier_kind text,
  identifier_value text,
  city text,
  district text,
  registered_on date not null default current_date,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint animals_one_owner check (num_nonnulls(owner_user_id, owner_seller_id) = 1)
);
create index if not exists animals_owner_user_idx on public.animals (owner_user_id);
create index if not exists animals_owner_seller_idx on public.animals (owner_seller_id);
create index if not exists animals_category_idx on public.animals (category_id);
create index if not exists animals_identifier_idx on public.animals (identifier_value);

-- Gives each animal a readable ID such as EF-DOG-1001 when none is supplied.
create or replace function public.assign_animal_public_id() returns trigger
language plpgsql as $$
declare prefix text;
begin
  if new.public_id is null then
    select registry_prefix into prefix from public.animal_categories where id = new.category_id;
    new.public_id = 'EF-' || prefix || '-' || lpad(nextval('public.animal_public_id_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

create table if not exists public.animal_records (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals (id) on delete cascade,
  record_type text not null check (record_type in ('registered', 'listed', 'ownership', 'treatment', 'vaccination', 'check_up', 'weight', 'quantity', 'note')),
  record_date date not null default current_date,
  summary text not null,
  vaccine_name text,
  next_due_date date,
  vet_clinic text,
  scope text check (scope in ('animal', 'batch')),
  details jsonb,
  source text not null check (source in ('owner', 'vet', 'seller', 'system')),
  recorded_by_user_id uuid references public.users (id) on delete set null,
  recorded_by_name text not null,
  -- Seller and owner entries start unverified. Only a vet or an admin should move them to verified.
  verification_status text not null default 'unverified' check (verification_status in ('unverified', 'pending', 'verified', 'rejected')),
  created_at timestamptz not null default now()
);
create index if not exists animal_records_animal_idx on public.animal_records (animal_id, record_date desc);

create table if not exists public.health_certificates (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals (id) on delete cascade,
  title text not null,
  issued_by text not null,
  issued_on date not null,
  file_url text,
  verification_status text not null default 'pending' check (verification_status in ('unverified', 'pending', 'verified', 'rejected')),
  created_at timestamptz not null default now()
);
create index if not exists health_certificates_animal_idx on public.health_certificates (animal_id);

create table if not exists public.animal_quantity_changes (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals (id) on delete cascade,
  change integer not null check (change <> 0),
  reason text not null check (reason in ('purchased', 'sold', 'mortality', 'born_hatched', 'transferred_out', 'adjustment')),
  note text,
  changed_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists animal_quantity_changes_animal_idx on public.animal_quantity_changes (animal_id);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals (id) on delete cascade,
  owner_id uuid not null references public.users (id) on delete cascade,
  vet_id uuid references public.users (id) on delete set null,
  title text not null,
  scheduled_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists appointments_owner_idx on public.appointments (owner_id, scheduled_at);

-- Who looked up an animal's file. Owners and admins can see this.
create table if not exists public.animal_access_log (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals (id) on delete cascade,
  accessed_by uuid not null references public.users (id) on delete cascade,
  accessed_at timestamptz not null default now()
);
create index if not exists animal_access_log_animal_idx on public.animal_access_log (animal_id, accessed_at desc);

/* ---------- Marketplace ---------- */

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers (id) on delete cascade,
  animal_id uuid references public.animals (id) on delete set null,
  category_id uuid not null references public.animal_categories (id),
  title text not null,
  breed text,
  description text,
  age_text text,
  gender text check (gender in ('male', 'female', 'unknown')),
  purpose text not null default 'sale' check (purpose in ('sale', 'adoption')),
  listing_type text not null default 'individual' check (listing_type in ('individual', 'batch', 'upcoming')),
  -- Price per animal. Null for a free adoption.
  unit_price numeric(12, 2) check (unit_price >= 0),
  min_order integer not null default 1 check (min_order >= 1),
  stock_available integer not null default 0 check (stock_available >= 0),
  stock_reserved integer not null default 0 check (stock_reserved >= 0),
  stock_sold integer not null default 0 check (stock_sold >= 0),
  expected_kind text check (expected_kind in ('hatch', 'birth')),
  expected_date date,
  expected_latest_date date,
  availability text not null default 'confirmed' check (availability in ('expected', 'confirmed')),
  expected_quantity integer check (expected_quantity > 0),
  preordered_quantity integer not null default 0 check (preordered_quantity >= 0),
  deposit_percent integer check (deposit_percent between 0 and 100),
  health_status text check (health_status in ('excellent', 'good', 'fair')),
  city text,
  district text,
  is_featured boolean not null default false,
  status text not null default 'pending_review' check (status in ('draft', 'pending_review', 'active', 'flagged', 'removed', 'sold')),
  flag_reason text,
  listed_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint listings_adoption_is_individual check (purpose <> 'adoption' or listing_type = 'individual'),
  -- Upcoming listings must give an expected date no more than 90 days after listing.
  constraint listings_upcoming_dates check (
    listing_type <> 'upcoming'
    or (
      expected_kind is not null
      and expected_quantity is not null
      and expected_date is not null
      and expected_date >= listed_on
      and expected_date <= listed_on + 90
      and (expected_latest_date is null or (expected_latest_date >= expected_date and expected_latest_date <= listed_on + 90))
    )
  ),
  constraint listings_only_upcoming_expected check (listing_type = 'upcoming' or (expected_kind is null and expected_date is null))
);
create index if not exists listings_seller_idx on public.listings (seller_id);
create index if not exists listings_category_idx on public.listings (category_id);
create index if not exists listings_browse_idx on public.listings (status, listing_type, listed_on desc);

create table if not exists public.listing_images (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  url text not null,
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists listing_images_listing_idx on public.listing_images (listing_id, position);

create table if not exists public.listing_delivery_options (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  method text not null check (method in ('platform', 'seller', 'pickup')),
  enabled boolean not null default true,
  fee numeric(12, 2) not null default 0 check (fee >= 0),
  areas text[] not null default '{}',
  lead_time_days integer not null default 0 check (lead_time_days >= 0),
  notes text,
  unique (listing_id, method)
);

create table if not exists public.favorites (
  user_id uuid not null references public.users (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

/* ---------- Orders and payments ---------- */

create sequence if not exists public.order_number_seq start 1000;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique,
  listing_id uuid not null references public.listings (id) on delete restrict,
  buyer_id uuid not null references public.users (id) on delete restrict,
  seller_id uuid not null references public.sellers (id) on delete restrict,
  kind text not null default 'order' check (kind in ('order', 'preorder', 'adoption')),
  quantity integer not null check (quantity >= 1),
  unit_price numeric(12, 2) not null default 0 check (unit_price >= 0),
  delivery_method text not null check (delivery_method in ('platform', 'seller', 'pickup')),
  delivery_fee numeric(12, 2) not null default 0 check (delivery_fee >= 0),
  deposit_percent integer check (deposit_percent between 0 and 100),
  total_amount numeric(12, 2) generated always as (round(quantity * unit_price + delivery_fee, 2)) stored,
  -- The date the buyer would like the animals. Null means as soon as possible.
  preferred_date date,
  status text not null default 'requested' check (status in ('requested', 'reserved', 'confirmed', 'dispatched', 'delivered', 'cancelled', 'declined', 'disputed')),
  dispute_note text,
  delivery_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_buyer_idx on public.orders (buyer_id, created_at desc);
create index if not exists orders_seller_idx on public.orders (seller_id, created_at desc);
create index if not exists orders_listing_idx on public.orders (listing_id);

create or replace function public.assign_order_number() returns trigger
language plpgsql as $$
begin
  if new.order_number is null then
    new.order_number = 'ORD-' || lpad(nextval('public.order_number_seq')::text, 6, '0');
  end if;
  return new;
end;
$$;

-- Money is held here until the buyer's confirmation code is entered, or an admin releases or refunds it.
create table if not exists public.escrow_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id) on delete restrict,
  amount numeric(12, 2) not null check (amount > 0),
  -- Only a hash of the confirmation code is stored. The plain code is never saved, and checking it must happen server-side.
  code_hash text not null,
  failed_attempts integer not null default 0 check (failed_attempts >= 0),
  status text not null default 'held' check (status in ('held', 'released', 'refunded')),
  released_by text check (released_by in ('buyer_code', 'admin')),
  resolved_by_user_id uuid references public.users (id) on delete set null,
  note text,
  held_since timestamptz not null default now(),
  resolved_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint escrow_resolved_has_time check (status = 'held' or resolved_at is not null)
);
create index if not exists escrow_payments_status_idx on public.escrow_payments (status);

create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers (id) on delete cascade,
  order_id uuid references public.orders (id) on delete set null,
  type text not null check (type in ('sale', 'fee', 'payout', 'refund', 'deposit')),
  -- Signed: money in is positive, fees, payouts and refunds are negative.
  amount numeric(12, 2) not null,
  status text not null default 'pending' check (status in ('pending', 'completed', 'failed')),
  description text not null,
  counterparty text,
  created_at timestamptz not null default now()
);
create index if not exists wallet_transactions_seller_idx on public.wallet_transactions (seller_id, created_at desc);

create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers (id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'paid', 'rejected')),
  requested_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by_user_id uuid references public.users (id) on delete set null
);
create index if not exists payouts_seller_idx on public.payouts (seller_id);

create table if not exists public.animal_ownership_history (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals (id) on delete cascade,
  order_id uuid references public.orders (id) on delete set null,
  from_party text not null,
  to_party text not null,
  quantity integer not null default 1 check (quantity >= 1),
  verified boolean not null default false,
  transferred_at timestamptz not null default now()
);
create index if not exists animal_ownership_history_animal_idx on public.animal_ownership_history (animal_id, transferred_at desc);

/* ---------- Administration ---------- */

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references public.users (id) on delete set null,
  actor_name text not null,
  action text not null,
  target text not null,
  area text not null,
  created_at timestamptz not null default now()
);
create index if not exists audit_log_created_idx on public.audit_log (created_at desc);

/* ---------- Triggers ---------- */

do $$
declare t text;
begin
  foreach t in array array['users', 'vet_profiles', 'sellers', 'animals', 'listings', 'orders', 'escrow_payments'] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

drop trigger if exists assign_animal_public_id on public.animals;
create trigger assign_animal_public_id before insert on public.animals for each row execute function public.assign_animal_public_id();

drop trigger if exists assign_order_number on public.orders;
create trigger assign_order_number before insert on public.orders for each row execute function public.assign_order_number();

/* ---------- Views ---------- */

create or replace view public.seller_wallet_balances as
select
  s.id as seller_id,
  coalesce(sum(t.amount) filter (where t.status = 'completed'), 0)::numeric(12, 2) as available_balance,
  coalesce(sum(t.amount) filter (where t.status = 'pending'), 0)::numeric(12, 2) as pending_balance,
  coalesce(sum(t.amount) filter (where t.status = 'completed' and t.type = 'sale'), 0)::numeric(12, 2) as total_earned,
  coalesce(-sum(t.amount) filter (where t.status = 'completed' and t.type = 'payout'), 0)::numeric(12, 2) as total_paid_out,
  coalesce(-sum(t.amount) filter (where t.status = 'completed' and t.type = 'fee'), 0)::numeric(12, 2) as total_fees
from public.sellers s
left join public.wallet_transactions t on t.seller_id = s.id
group by s.id;

/* ---------- Seed: the categories the app already uses ---------- */

insert into public.animal_categories (slug, name, emoji, category_group, registry_prefix, breeds, sort_order) values
  ('dogs', 'Dogs', '🐕', 'pet', 'DOG', array['Golden Retriever', 'Labrador Retriever', 'German Shepherd', 'Boxer', 'Beagle'], 1),
  ('cats', 'Cats', '🐈', 'pet', 'CAT', array['Siamese Cat', 'Persian Cat', 'Maine Coon'], 2),
  ('birds', 'Birds', '🐦', 'pet', 'BRD', array['Parrot', 'Canary', 'Budgerigar'], 3),
  ('small-pets', 'Small pets', '🐹', 'pet', 'SML', array['Hamster', 'Guinea pig', 'Rabbit'], 4),
  ('exotic', 'Exotic', '🦎', 'pet', 'EXO', array['Bearded dragon', 'Corn snake'], 5),
  ('chickens', 'Chickens & chicks', '🐔', 'farm', 'CHK', array['Cobb 500 (broiler)', 'Isa Brown (layer)', 'Kuroiler', 'Indigenous'], 6),
  ('goats', 'Goats', '🐐', 'farm', 'GOT', array['Saanen', 'Boer', 'Toggenburg', 'Small East African'], 7),
  ('cows', 'Cows', '🐄', 'farm', 'COW', array['Friesian', 'Jersey', 'Ankole', 'Guernsey'], 8),
  ('sheep', 'Sheep', '🐑', 'farm', 'SHP', array['Dorper', 'Merino', 'Red Maasai'], 9),
  ('pigs', 'Pigs', '🐖', 'farm', 'PIG', array['Large White', 'Landrace', 'Duroc'], 10),
  ('ducks', 'Ducks', '🦆', 'farm', 'DCK', array['Pekin', 'Muscovy', 'Khaki Campbell'], 11),
  ('fish', 'Fish', '🐟', 'farm', 'FSH', array['Nile tilapia', 'African catfish'], 12),
  ('other', 'Other animals', '🐇', 'farm', 'OTH', array['Rabbit', 'Turkey', 'Guinea fowl'], 13)
on conflict (slug) do nothing;
