-- Two payment gateways: AzamPay (primary, and the only one for cards) and PawaPay (backup for MTN and Airtel mobile money).
-- Which gateway took a payment is remembered, so it is always checked, refunded and paid out through the same one.

alter table public.payment_attempts add column if not exists gateway text not null default 'azampay';
alter table public.payment_attempts drop constraint if exists payment_attempts_gateway_check;
alter table public.payment_attempts add constraint payment_attempts_gateway_check check (gateway in ('azampay', 'pawapay'));

alter table public.payouts add column if not exists gateway text not null default 'azampay';
alter table public.payouts drop constraint if exists payouts_gateway_check;
alter table public.payouts add constraint payouts_gateway_check check (gateway in ('azampay', 'pawapay'));

-- One row of settings: which gateway mobile money goes through. 'auto' uses AzamPay and moves to PawaPay while AzamPay is down.
create table if not exists public.gateway_settings (
  id boolean primary key default true check (id),
  mode text not null default 'auto' check (mode in ('auto', 'azampay', 'pawapay')),
  updated_by uuid references public.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.gateway_settings (id) values (true) on conflict (id) do nothing;

-- The latest known state of each gateway.
create table if not exists public.gateway_health (
  gateway text primary key check (gateway in ('azampay', 'pawapay')),
  checked_at timestamptz not null default now(),
  healthy boolean not null default true,
  latency_ms integer,
  consecutive_failures integer not null default 0 check (consecutive_failures >= 0),
  last_ok_at timestamptz,
  last_failure_at timestamptz,
  last_note text,
  -- What the last active check found, such as which mobile money providers are open.
  detail jsonb
);

-- A short history, for the chart on the admin page. Old rows are pruned as new ones arrive.
create table if not exists public.gateway_checks (
  id bigserial primary key,
  gateway text not null check (gateway in ('azampay', 'pawapay')),
  ok boolean not null,
  latency_ms integer,
  note text,
  source text not null default 'probe' check (source in ('probe', 'payment')),
  checked_at timestamptz not null default now()
);
create index if not exists gateway_checks_idx on public.gateway_checks (gateway, checked_at desc);

-- Records one result, from a live payment or from a check, and keeps the gateway's health row up to date.
-- Three failures in a row make a gateway unhealthy. One success makes it healthy again.
create or replace function public.record_gateway_check(p_gateway text, p_ok boolean, p_latency integer, p_note text, p_source text, p_detail jsonb)
returns setof public.gateway_health
language plpgsql as $$
begin
  insert into public.gateway_checks (gateway, ok, latency_ms, note, source) values (p_gateway, p_ok, p_latency, left(p_note, 200), p_source);
  delete from public.gateway_checks where id in (select id from public.gateway_checks where checked_at < now() - interval '7 days' limit 50);

  insert into public.gateway_health (gateway, checked_at, healthy, latency_ms, consecutive_failures, last_ok_at, last_failure_at, last_note, detail)
  values (p_gateway, now(), true, p_latency, case when p_ok then 0 else 1 end, case when p_ok then now() end, case when p_ok then null else now() end, left(p_note, 200), p_detail)
  on conflict (gateway) do update set
    checked_at = now(),
    latency_ms = coalesce(excluded.latency_ms, public.gateway_health.latency_ms),
    consecutive_failures = case when p_ok then 0 else public.gateway_health.consecutive_failures + 1 end,
    healthy = case when p_ok then true else public.gateway_health.consecutive_failures + 1 < 3 end,
    last_ok_at = case when p_ok then now() else public.gateway_health.last_ok_at end,
    last_failure_at = case when p_ok then public.gateway_health.last_failure_at else now() end,
    last_note = case when p_ok and p_note is null then public.gateway_health.last_note else left(p_note, 200) end,
    detail = coalesce(p_detail, public.gateway_health.detail);

  return query select * from public.gateway_health where gateway = p_gateway;
end;
$$;
