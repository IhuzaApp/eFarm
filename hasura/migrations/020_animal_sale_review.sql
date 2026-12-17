-- Only animals offered for sale need eFarm's check. Private records and personal pets do not.
alter table public.animals drop constraint if exists animals_verification_status_check;
alter table public.animals
  add constraint animals_verification_status_check
  check (verification_status in ('not_required', 'pending', 'verified', 'rejected'));

-- The price a seller asks, kept on the animal until it is approved and becomes a listing.
alter table public.animals add column if not exists asking_price numeric(12, 2) check (asking_price >= 0);

update public.animals set verification_status = 'not_required' where status = 'not_for_sale' and verification_status = 'pending';
