alter table businesses add trial_ends_at timestamptz,
  add sms_limit int not null default 1000 check (sms_limit >= 0),
  add meta_limit int not null default 1000 check (meta_limit >= 0);
update businesses set trial_ends_at = now() + interval '30 days' where status = 'trial';
create function start_trial() returns trigger language plpgsql as $$ begin
  if new.status::text = 'trial' and old.status::text <> 'trial' then new.trial_ends_at := now() + interval '30 days'; end if;
  return new; end $$;
create trigger trial before update on businesses for each row execute function start_trial();
create function expire_trials() returns void language sql security definer set search_path = '' as $$
  update public.businesses set status = 'expired' where status::text = 'trial' and trial_ends_at <= now() $$;
create or replace function live_qr(p_token text) returns qr_codes language plpgsql security definer set search_path = '' as $$
declare r public.qr_codes;
begin
  perform public.expire_trials();
  select q.* into r from public.qr_codes q join public.businesses b on b.id = q.business_id
    where q.token = p_token and q.active and b.status::text in ('trial','active');
  return r;
end $$;
alter policy add on qr_codes with check (business_id = my_business_id() and exists (select 1 from businesses b
  where b.id = business_id and (b.status::text = 'active' or (b.status::text = 'trial' and b.trial_ends_at > now()))));
create or replace function worker_heartbeat() returns void language sql security definer set search_path = '' as $$
  select public.expire_trials();
  update public.system_settings set worker_seen_at = now() where one;
  delete from public.otp_requests where created_at < now() - interval '1 day' $$;

create table usage_counters (
  business_id uuid not null references businesses on delete cascade, month date not null,
  sms int not null default 0, meta int not null default 0, primary key (business_id, month));
alter table usage_counters enable row level security;
revoke all on usage_counters from anon, authenticated;
grant select on usage_counters to authenticated;
grant all on usage_counters to service_role;
create policy own on usage_counters for select to authenticated using (business_id = my_business_id());
create function this_month() returns date language sql stable as $$ select date_trunc('month', now() at time zone 'Asia/Kolkata')::date $$;
create function count_usage() returns trigger language plpgsql security definer set search_path = '' as $$
declare s int := 0; m int := 0;
begin
  if tg_table_name = 'otp_requests' then s := 1; else m := 1; end if;
  insert into public.usage_counters values (new.business_id, public.this_month(), s, m)
  on conflict (business_id, month) do update set sms = usage_counters.sms + s, meta = usage_counters.meta + m;
  return new;
end $$;
create trigger usage after insert on otp_requests for each row execute function count_usage();
create trigger usage after update on message_logs for each row when (old.status = 'sending' and new.status = 'sent') execute function count_usage();

-- WhatsApp stops at the monthly limit; OTPs are counted but never blocked, so customers are not turned away
alter function claim_message(uuid) rename to claim_message_raw;
create function claim_message(p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare b uuid; used int; cap int;
begin
  select business_id into b from public.message_logs where id = p_id;
  perform pg_advisory_xact_lock(hashtext(b::text));
  select coalesce((select meta from public.usage_counters where business_id = b and month = public.this_month()), 0)
    + (select count(*) from public.message_logs where business_id = b and status = 'sending') into used;
  select meta_limit into cap from public.businesses where id = b;
  if used >= cap then
    update public.message_logs set status = 'failed', error = 'Monthly message limit reached' where id = p_id and status = 'queued';
    return null;
  end if;
  return public.claim_message_raw(p_id);
end $$;
create function birthday_months() returns table(month int, total bigint, opted bigint) language sql stable set search_path = '' as $$
  select m, count(c.id), count(c.id) filter (where c.marketing_consent)
  from generate_series(1,12) m left join public.customers c on c.birth_month = m group by m order by m $$;
create function admin_usage() returns table(id uuid, name text, status text, trial_ends_at timestamptz, customers bigint, sms int, meta int, sms_limit int, meta_limit int)
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super_admin() then raise insufficient_privilege; end if;
  perform public.expire_trials();
  return query select b.id, b.name, b.status::text, b.trial_ends_at, (select count(*) from public.customers c where c.business_id = b.id),
    coalesce(u.sms,0), coalesce(u.meta,0), b.sms_limit, b.meta_limit
  from public.businesses b left join public.usage_counters u on u.business_id = b.id and u.month = public.this_month() order by b.name;
end $$;
create function set_limits(p_id uuid, p_sms int, p_meta int) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super_admin() then raise insufficient_privilege; end if;
  update public.businesses set sms_limit = p_sms, meta_limit = p_meta where id = p_id;
end $$;
revoke execute on function expire_trials(), count_usage(), claim_message(uuid), claim_message_raw(uuid), birthday_months(), admin_usage(), set_limits(uuid,int,int) from public, anon, authenticated;
grant execute on function expire_trials() to authenticated, service_role;
grant execute on function claim_message(uuid) to service_role;
grant execute on function birthday_months(), admin_usage(), set_limits(uuid,int,int) to authenticated;
