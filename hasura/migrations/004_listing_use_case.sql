-- What a single farm animal is kept for, for example Dairy or Breeding. Shown on its listing.
alter table public.listings add column if not exists use_case text;
