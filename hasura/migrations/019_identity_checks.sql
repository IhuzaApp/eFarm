-- Identity checks for sellers and veterinarians: an ID or passport photo, a selfie taken with the camera, and for vets the licence certificate.
-- The files live in the private documents bucket like every other file. The type and number of the ID are kept in a table no Hasura role can read.

alter table public.media_files add column if not exists user_id uuid references public.users (id) on delete cascade;

alter table public.media_files drop constraint if exists media_files_kind_check;
alter table public.media_files add constraint media_files_kind_check check (
  kind in ('animal_photo', 'vaccination_card', 'certificate', 'medical_document', 'seller_document', 'identity_document', 'selfie', 'vet_certificate')
);

alter table public.media_files drop constraint if exists media_files_owner;
alter table public.media_files add constraint media_files_owner check (
  (kind = 'seller_document' and seller_id is not null and animal_id is null and user_id is null)
  or (kind in ('identity_document', 'selfie', 'vet_certificate') and user_id is not null and animal_id is null and seller_id is null)
  or (kind in ('animal_photo', 'vaccination_card', 'certificate', 'medical_document') and animal_id is not null and seller_id is null and user_id is null)
);
alter table public.media_files drop constraint if exists media_files_identity_is_image;
alter table public.media_files add constraint media_files_identity_is_image check (kind not in ('identity_document', 'selfie') or content_type <> 'application/pdf');
create index if not exists media_files_user_idx on public.media_files (user_id, kind, created_at);

create table if not exists public.identity_checks (
  user_id uuid primary key references public.users (id) on delete cascade,
  id_type text not null check (id_type in ('national_id', 'passport')),
  id_number text not null check (length(id_number) between 4 and 40),
  created_at timestamptz not null default now()
);
