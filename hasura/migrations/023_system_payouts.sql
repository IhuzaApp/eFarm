-- Payouts that eFarm sends by itself have no admin behind them, so the audit log says "System" instead of "Admin".

create or replace function public.decide_payout(p_payout uuid, p_actor uuid, p_decision text)
returns setof public.payouts
language plpgsql as $$
declare
  p public.payouts;
  actor_name text;
  owner_name text;
begin
  if p_decision not in ('approve', 'pay', 'reject') then raise exception 'bad_decision'; end if;

  select * into p from public.payouts where id = p_payout for update;
  if not found then raise exception 'payout_not_found'; end if;

  -- One payout at a time per wallet, so two admins cannot pay the same balance twice.
  if p.seller_id is not null then perform 1 from public.sellers where id = p.seller_id for update;
  else perform 1 from public.users where id = p.vet_id for update; end if;

  select full_name into actor_name from public.users where id = p_actor;
  select coalesce((select name from public.sellers where id = p.seller_id), (select full_name from public.users where id = p.vet_id)) into owner_name;

  if p_decision = 'approve' then
    if p.status <> 'pending' then raise exception 'payout_not_actionable'; end if;
    update public.payouts set status = 'approved', resolved_by_user_id = p_actor where id = p.id;
  elsif p_decision = 'reject' then
    if p.status not in ('pending', 'approved') then raise exception 'payout_not_actionable'; end if;
    update public.payouts set status = 'rejected', resolved_at = now(), resolved_by_user_id = p_actor where id = p.id;
  else
    if p.status <> 'approved' then raise exception 'payout_not_actionable'; end if;
    if public.wallet_available(p.seller_id, p.vet_id) < p.amount then raise exception 'insufficient_balance'; end if;
    update public.payouts set status = 'paid', resolved_at = now(), resolved_by_user_id = p_actor where id = p.id;
    insert into public.wallet_transactions (seller_id, vet_id, payout_id, type, amount, status, description, counterparty)
    values (p.seller_id, p.vet_id, p.id, 'payout', -p.amount, 'completed', 'Payout from eFarm', 'eFarm');
  end if;

  insert into public.audit_log (actor_user_id, actor_name, action, target, area)
  values (
    p_actor, coalesce(actor_name, case when p_actor is null then 'System (automatic payout)' else 'Admin' end),
    case p_decision when 'approve' then 'Approved payout' when 'reject' then 'Rejected payout' else 'Marked payout as sent by hand' end,
    owner_name || ', ' || p.amount::text, 'Finance'
  );

  return query select * from public.payouts where id = p.id;
end;
$$;

create or replace function public.start_payout(p_payout uuid, p_actor uuid, p_reference text)
returns setof public.payouts
language plpgsql as $$
declare
  p public.payouts;
  actor_name text;
  owner_name text;
begin
  select * into p from public.payouts where id = p_payout for update;
  if not found then raise exception 'payout_not_found'; end if;
  if p.status <> 'approved' then raise exception 'payout_not_actionable'; end if;

  if p.seller_id is not null then perform 1 from public.sellers where id = p.seller_id for update;
  else perform 1 from public.users where id = p.vet_id for update; end if;

  -- This payout already counts as open, so a negative result means the wallet is over-committed.
  if public.wallet_requestable(p.seller_id, p.vet_id) < 0 then raise exception 'insufficient_balance'; end if;

  update public.payouts
     set status = 'processing', merchant_reference = p_reference, resolved_by_user_id = p_actor, processing_started_at = now(), failure_code = null
   where id = p.id;

  select full_name into actor_name from public.users where id = p_actor;
  select coalesce((select name from public.sellers where id = p.seller_id), (select full_name from public.users where id = p.vet_id)) into owner_name;
  insert into public.audit_log (actor_user_id, actor_name, action, target, area)
  values (p_actor, coalesce(actor_name, case when p_actor is null then 'System (automatic payout)' else 'Admin' end), 'Sent payout', owner_name || ', ' || p.amount::text, 'Finance');

  return query select * from public.payouts where id = p.id;
end;
$$;
