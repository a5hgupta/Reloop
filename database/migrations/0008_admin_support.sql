alter table subscriptions add ended_at timestamptz;
create function mark_ended() returns trigger language plpgsql as $$ begin
  if new.status in ('cancelled','expired') then
    if old.last_event_at is not null then new.ended_at := coalesce(old.ended_at, now()); end if; -- never-charged ones are not churn
  else new.ended_at := null; end if;
  return new; end $$;
create trigger ended before update on subscriptions for each row execute function mark_ended();
alter table system_settings add worker_seen_at timestamptz;
create table support_tickets (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  subject text not null check (length(trim(subject)) between 3 and 120),
  message text not null check (length(trim(message)) between 3 and 2000),
  status text not null default 'open' check (status in ('open','in_progress','closed')),
  reply text, created_at timestamptz not null default now());
alter table support_tickets enable row level security;
revoke all on support_tickets from anon, authenticated;
grant select, insert (business_id, subject, message) on support_tickets to authenticated;
grant all on support_tickets to service_role;
create policy read on support_tickets for select to authenticated using (business_id = my_business_id() or is_super_admin());
create policy add on support_tickets for insert to authenticated with check (business_id = my_business_id());
create function answer_ticket(p_id uuid, p_status text, p_reply text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super_admin() then raise insufficient_privilege; end if;
  update public.support_tickets set status = p_status, reply = nullif(trim(p_reply),'') where id = p_id;
  if not found then raise exception 'ticket not found'; end if;
end $$;
create function worker_heartbeat() returns void language sql security definer set search_path = '' as $$
  update public.system_settings set worker_seen_at = now() where one;
  delete from public.otp_requests where created_at < now() - interval '1 day' $$;
-- totals only: no customer personal data reaches the super admin
create function admin_overview() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare m numeric; active int; churned int;
begin
  if not public.is_super_admin() then raise insufficient_privilege; end if;
  select coalesce(sum(case plan when 'monthly' then 1499 else 15999.0/12 end),0), count(*) into m, active from public.subscriptions where status = 'active';
  select count(*) into churned from public.subscriptions where ended_at > now() - interval '30 days';
  return jsonb_build_object('metrics', jsonb_build_object(
    'MRR (₹)', round(m,2), 'ARR (₹)', round(m*12,2), 'Active subscriptions', active,
    'Monthly subscribers', (select count(*) from public.subscriptions where status='active' and plan='monthly'),
    'Yearly subscribers', (select count(*) from public.subscriptions where status='active' and plan='yearly'),
    'New subscriptions (30 days)', (select count(distinct s.id) from public.subscriptions s where s.last_event_at is not null and s.created_at > now() - interval '30 days'),
    'Ended (30 days)', churned,
    'Approximate churn, 30 days (%)', case when active + churned = 0 then 0 else round(churned*100.0/(active+churned),1) end,
    'Failed charge events (30 days)', (select count(*) from public.billing_events where event='subscription.pending' and created_at > now() - interval '30 days'),
    'Cash collected, all time (₹)', (select coalesce(sum(amount),0) from public.payment_transactions),
    'Cash collected, 30 days (₹)', (select coalesce(sum(amount),0) from public.payment_transactions where created_at > now() - interval '30 days'),
    'Restaurants', (select count(*) from public.businesses),
    'Customers', (select count(*) from public.customers),
    'Marketing opt-ins', (select count(*) from public.customers where marketing_consent),
    'Messages sent', (select count(*) from public.message_logs where status in ('sent','delivered','read'))),
    'worker_seen_at', (select worker_seen_at from public.system_settings),
    'failures', (select coalesce(jsonb_agg(f), '[]') from (select l.id, b.name, l.error, l.updated_at from public.message_logs l join public.businesses b on b.id=l.business_id where l.status='failed' order by l.updated_at desc limit 20) f));
end $$;
revoke execute on function mark_ended(), answer_ticket(uuid,text,text), worker_heartbeat(), admin_overview() from public, anon, authenticated;
grant execute on function answer_ticket(uuid,text,text), admin_overview() to authenticated;
grant execute on function worker_heartbeat() to service_role;
