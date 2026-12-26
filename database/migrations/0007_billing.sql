alter type business_status add value if not exists 'expired';
create table system_settings (one boolean primary key default true check (one), grace_days int not null default 7 check (grace_days between 0 and 30));
insert into system_settings default values;
create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  rzp_id text not null unique, plan text not null check (plan in ('monthly','yearly')),
  status text not null default 'created' check (status in ('created','active','past_due','cancelled','expired')),
  short_url text not null, current_end timestamptz, grace_until timestamptz,
  cancel_requested boolean not null default false, last_event_at timestamptz, created_at timestamptz not null default now());
create unique index one_open_subscription on subscriptions (business_id) where status in ('created','active','past_due');
create table payment_transactions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  rzp_payment_id text not null unique, plan text not null, amount numeric not null, created_at timestamptz not null default now());
create table billing_events (event_id text primary key, event text not null, created_at timestamptz not null default now());
do $$ declare t text; begin
  foreach t in array array['system_settings','subscriptions','payment_transactions','billing_events'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant all on %I to service_role', t);
  end loop;
  foreach t in array array['subscriptions','payment_transactions'] loop
    execute format('grant select on %I to authenticated', t);
    execute format('create policy own on %I for select to authenticated using (business_id = my_business_id() or is_super_admin())', t);
  end loop;
end $$;
-- one verified webhook: applied once, and an older event never overrides a newer one
create function apply_billing_event(p_event_id text, p_event text, p_sub text, p_at timestamptz, p_end timestamptz, p_payment text, p_amount numeric)
returns text language plpgsql security definer set search_path = '' as $$
declare s public.subscriptions; new_status text;
begin
  insert into public.billing_events values (p_event_id, p_event) on conflict do nothing;
  if not found then return 'duplicate'; end if;
  select * into s from public.subscriptions where rzp_id = p_sub for update;
  if not found then raise exception 'unknown subscription'; end if; -- rolls back so Razorpay retries
  if p_payment is not null then
    insert into public.payment_transactions(business_id, rzp_payment_id, plan, amount) values (s.business_id, p_payment, s.plan, p_amount) on conflict do nothing;
  end if;
  new_status := case when p_event = 'subscription.charged' then 'active'
    when p_event in ('subscription.pending','subscription.halted','subscription.paused') then 'past_due'
    when p_event in ('subscription.cancelled','subscription.completed') then 'cancelled' end;
  if new_status is null or p_at < s.last_event_at or (s.status in ('cancelled','expired') and new_status <> 'active')
     or (s.status = 'created' and new_status = 'past_due') then return 'ignored'; end if;
  update public.subscriptions set status = new_status, last_event_at = p_at, current_end = coalesce(p_end, current_end),
    grace_until = case when new_status = 'past_due' then coalesce(grace_until, now() + make_interval(days => (select grace_days from public.system_settings))) end
  where id = s.id;
  if new_status = 'active' then update public.businesses set status = 'active' where id = s.business_id and status <> 'suspended'; end if;
  return new_status;
end $$;
create function expire_subscriptions() returns void language plpgsql security definer set search_path = '' as $$
begin
  with gone as (update public.subscriptions set status = 'expired'
    where (status = 'past_due' and grace_until < now()) or (status = 'cancelled' and coalesce(current_end, now()) <= now())
    returning business_id)
  update public.businesses b set status = 'expired' from gone where b.id = gone.business_id and b.status = 'active'
    and not exists (select 1 from public.subscriptions x where x.business_id = b.id and x.status = 'active');
end $$;
create function set_grace_days(p int) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super_admin() then raise insufficient_privilege; end if;
  update public.system_settings set grace_days = p where one;
end $$;
-- customers keep their discounts even if the restaurant's plan lapses
create or replace function redeem_coupon(p_code text, p_bill numeric, p_branch uuid) returns numeric
language plpgsql security definer set search_path = '' as $$
declare amount numeric;
begin
  if p_bill is null or p_bill <= 0 or p_bill > 1000000 then return null; end if;
  update public.coupons set redeemed_at = now(), bill_amount = p_bill, redeemed_branch_id = p_branch,
      discount_amount = least(round(p_bill * percent / 100, 2), coalesce(max_discount, p_bill))
    where code = upper(trim(p_code)) and business_id = public.my_business_id() and redeemed_at is null
      and expires_at > now() and p_bill >= min_bill
      and exists (select 1 from public.businesses b where b.id = business_id and b.status::text in ('trial','active','expired'))
    returning discount_amount into amount;
  return amount;
end $$;
revoke execute on function apply_billing_event(text,text,text,timestamptz,timestamptz,text,numeric), expire_subscriptions(), set_grace_days(int) from public, anon, authenticated;
grant execute on function apply_billing_event(text,text,text,timestamptz,timestamptz,text,numeric), expire_subscriptions() to service_role;
grant execute on function set_grace_days(int) to authenticated;
