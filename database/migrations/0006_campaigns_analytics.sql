create table campaigns (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  template_name text not null check (template_name ~ '^[a-z0-9_]+$'),
  language text not null default 'en',
  percent numeric not null check (percent > 0 and percent <= 100),
  min_bill numeric not null default 0 check (min_bill >= 0),
  max_discount numeric check (max_discount > 0),
  valid_days int not null check (valid_days between 1 and 90),
  status text not null default 'draft' check (status in ('draft','scheduled','processing','sent','partial','failed','test','cancelled')),
  scheduled_at timestamptz, month date, created_at timestamptz not null default now());
-- one comeback campaign per restaurant per month
create unique index one_per_month on campaigns (business_id, month) where status <> 'draft';
alter table campaigns enable row level security;
revoke all on campaigns from anon, authenticated;
grant select on campaigns to authenticated;
grant insert (business_id,name,template_name,language,percent,min_bill,max_discount,valid_days),
  update (name,template_name,language,percent,min_bill,max_discount,valid_days) on campaigns to authenticated;
grant all on campaigns to service_role;
create policy read on campaigns for select to authenticated using (business_id = my_business_id());
create policy add on campaigns for insert to authenticated with check (business_id = my_business_id());
create policy edit on campaigns for update to authenticated using (business_id = my_business_id() and status = 'draft') with check (business_id = my_business_id());
alter table coupons add campaign_id uuid references campaigns on delete cascade;
create unique index one_campaign_coupon on coupons (campaign_id, customer_id);
alter table message_logs add campaign_id uuid references campaigns on delete cascade;

create function schedule_campaign(p_id uuid, p_at timestamptz) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.campaigns set status = 'scheduled', scheduled_at = p_at, month = date_trunc('month', p_at at time zone 'Asia/Kolkata')::date
  where id = p_id and business_id = public.my_business_id() and status = 'draft' and p_at > now() - interval '5 minutes'
    and exists (select 1 from public.messaging_accounts a where a.business_id = campaigns.business_id)
    and exists (select 1 from public.businesses b where b.id = campaigns.business_id and b.status in ('trial','active'));
  return found;
exception when unique_violation then return false;
end $$;
-- scheduled: back to draft. processing: stop whatever has not been claimed yet.
create function stop_campaign(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.campaigns set status = 'draft', scheduled_at = null, month = null
    where id = p_id and business_id = public.my_business_id() and status = 'scheduled';
  if found then return; end if;
  update public.campaigns set status = 'cancelled' where id = p_id and business_id = public.my_business_id() and status = 'processing';
  if found then update public.message_logs set status = 'failed', error = 'Cancelled' where campaign_id = p_id and status = 'queued'; end if;
end $$;
create function run_campaigns() returns void language plpgsql security definer set search_path = '' as $$
declare c public.campaigns;
begin
  for c in select * from public.campaigns where status = 'scheduled' and scheduled_at <= now() for update skip locked loop
    with made as (
      insert into public.coupons(business_id, customer_id, kind, campaign_id, percent, min_bill, max_discount, expires_at)
      select c.business_id, u.id, 'campaign', c.id, c.percent, c.min_bill, c.max_discount, now() + make_interval(days => c.valid_days)
      from public.customers u join public.businesses b on b.id = u.business_id and b.status in ('trial','active')
      where u.business_id = c.business_id and u.marketing_consent
      on conflict do nothing returning id, customer_id)
    insert into public.message_logs(business_id, customer_id, coupon_id, campaign_id) select c.business_id, customer_id, id, c.id from made;
    update public.campaigns set status = 'processing' where id = c.id;
  end loop;
  -- close off messages that can no longer be sent
  update public.message_logs m set status = 'failed', error = 'No longer eligible' from public.customers u, public.coupons k
    where m.status = 'queued' and u.id = m.customer_id and k.id = m.coupon_id and (not u.marketing_consent or k.expires_at <= now());
  update public.message_logs set status = 'failed', error = 'Outcome unknown (worker stopped)' where status = 'sending' and updated_at < now() - interval '1 hour';
  update public.campaigns p set status = (select case
      when count(*) = 0 then 'failed'
      when count(*) filter (where status = 'test') = count(*) then 'test'
      when count(*) filter (where status = 'failed') = count(*) then 'failed'
      when count(*) filter (where status = 'failed') > 0 then 'partial'
      else 'sent' end from public.message_logs m where m.campaign_id = p.id)
  where p.status = 'processing' and not exists (select 1 from public.message_logs m where m.campaign_id = p.id and m.status in ('queued','sending'));
end $$;
create or replace function claim_message(p_id uuid) returns jsonb language sql security definer set search_path = '' as $$
  update public.message_logs m set status = 'sending'
  from public.customers c, public.coupons k, public.businesses b, public.messaging_accounts a
  where m.id = p_id and m.status = 'queued' and c.id = m.customer_id and c.marketing_consent and k.id = m.coupon_id
    and k.expires_at > now() and b.id = m.business_id and b.status in ('trial','active') and a.business_id = b.id
  returning jsonb_build_object('phone', c.phone, 'customer', c.name, 'restaurant', b.name, 'percent', k.percent, 'code', k.code,
    'expires', k.expires_at, 'phone_number_id', a.phone_number_id, 'token_enc', a.token_enc,
    'template', coalesce((select template_name from public.campaigns where id = m.campaign_id), a.birthday_template),
    'language', coalesce((select language from public.campaigns where id = m.campaign_id), a.language)) $$;
-- runs as the caller, so RLS limits every count to their own restaurant
create function analytics(p_from date, p_to date) returns jsonb language sql stable set search_path = '' as $$
  with r as (select p_from::timestamp at time zone 'Asia/Kolkata' a, (p_to + 1)::timestamp at time zone 'Asia/Kolkata' z),
  u as (select c.* from public.customers c, r where c.created_at >= a and c.created_at < z)
  select jsonb_build_object(
    'Total customers', (select count(*) from public.customers),
    'Opted in to marketing', (select count(*) from public.customers where marketing_consent),
    'New customers', (select count(*) from u),
    'QR scans', (select count(*) from public.qr_scan_events e, r where e.created_at >= a and e.created_at < z),
    'Coupons issued', (select count(*) from public.coupons k, r where k.created_at >= a and k.created_at < z),
    'Coupons redeemed', (select count(*) from public.coupons k, r where k.redeemed_at >= a and k.redeemed_at < z),
    'Discount given (₹)', (select coalesce(sum(discount_amount),0) from public.coupons k, r where k.redeemed_at >= a and k.redeemed_at < z),
    'daily', (select coalesce(jsonb_agg(d order by d.day), '[]') from (select (created_at at time zone 'Asia/Kolkata')::date as day, count(*) n from u group by 1) d),
    'sources', (select coalesce(jsonb_agg(s order by s.n desc), '[]') from (select coalesce(q.name,'Unknown') as name, count(*) n from u left join public.qr_codes q on q.id = u.qr_id group by 1) s)) $$;
revoke execute on function schedule_campaign(uuid,timestamptz), stop_campaign(uuid), run_campaigns(), analytics(date,date) from public, anon, authenticated;
grant execute on function schedule_campaign(uuid,timestamptz), stop_campaign(uuid), analytics(date,date) to authenticated;
grant execute on function run_campaigns() to service_role;
