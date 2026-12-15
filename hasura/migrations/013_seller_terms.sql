-- Record that a seller accepted the seller terms, and which version. One seller profile per account.
alter table public.sellers add column if not exists terms_version text;
alter table public.sellers add column if not exists terms_accepted_at timestamptz;
create unique index if not exists sellers_user_id_key on public.sellers (user_id);
