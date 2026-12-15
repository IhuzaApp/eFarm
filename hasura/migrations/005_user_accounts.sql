-- Real accounts: a password hash, contact and location details, and sign-in throttling.
-- password_hash is only ever read by the server. No Hasura role can select it.
alter table public.users add column if not exists password_hash text;
alter table public.users add column if not exists country text;
alter table public.users add column if not exists district text;
alter table public.users add column if not exists failed_logins integer not null default 0 check (failed_logins >= 0);
alter table public.users add column if not exists locked_until timestamptz;
alter table public.users add column if not exists last_login_at timestamptz;
