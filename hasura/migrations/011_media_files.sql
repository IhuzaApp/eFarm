-- Photos and documents. The files live in private Supabase Storage buckets, and only the path is kept here.
-- No Hasura role can read this table: the server checks who may see a file, then streams it.
create table if not exists public.media_files (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('animal_photo', 'vaccination_card', 'certificate', 'medical_document', 'seller_document')),
  bucket text not null check (bucket in ('animal-photos', 'animal-documents')),
  path text not null unique,
  content_type text not null check (content_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes integer not null check (size_bytes > 0),
  original_name text not null,
  animal_id uuid references public.animals (id) on delete cascade,
  seller_id uuid references public.sellers (id) on delete cascade,
  uploaded_by_user_id uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint media_files_owner check (
    (kind = 'seller_document' and seller_id is not null and animal_id is null)
    or (kind <> 'seller_document' and animal_id is not null and seller_id is null)
  ),
  constraint media_files_photo_is_image check (kind <> 'animal_photo' or content_type <> 'application/pdf')
);
create index if not exists media_files_animal_idx on public.media_files (animal_id, kind, created_at);
create index if not exists media_files_seller_idx on public.media_files (seller_id, created_at);
