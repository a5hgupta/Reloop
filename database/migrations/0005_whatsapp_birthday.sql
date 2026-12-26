alter table offers drop constraint offers_kind_check, add check (kind in ('registration','birthday'));
alter table coupons add period int;
create unique index one_birthday_coupon on coupons (customer_id, period) where kind = 'birthday';
create table messaging_accounts (
  business_id uuid primary key references businesses on delete cascade,
  phone_number_id text not null unique, token_enc text not null,
  birthday_template text not null, language text not null default 'en');
create table message_logs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  customer_id uuid not null references customers on delete cascade,
  coupon_id uuid not null unique references coupons on delete cascade,
  status text not null default 'queued' check (status in ('queued','sending','test','sent','delivered','read','failed')),
  provider_id text unique, error text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create trigger t before update on message_logs for each row execute function touch();
alter table messaging_accounts enable row level security;
alter table message_logs enable row level security;
revoke all on messaging_accounts, message_logs from anon, authenticated;
grant all on messaging_accounts, message_logs to service_role;
grant select on message_logs to authenticated;
create policy own on message_logs for select to authenticated using (business_id = my_business_id());

create function queue_birthdays(p_day date) returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  with due as (
    select c.id, c.business_id from public.customers c
    join public.businesses b on b.id = c.business_id and b.status in ('trial','active')
    join public.offers o on o.business_id = c.business_id and o.kind = 'birthday'
    join public.messaging_accounts a on a.business_id = c.business_id
    where c.marketing_consent and (to_char(c.dob,'MM-DD') = to_char(p_day,'MM-DD')
      -- 29 Feb birthdays are greeted on 28 Feb in other years
      or (to_char(c.dob,'MM-DD') = '02-29' and to_char(p_day,'MM-DD') = '02-28' and to_char(p_day + 1,'MM-DD') = '03-01'))),
  made as (
    insert into public.coupons(business_id, customer_id, kind, period, expires_at)
    select business_id, id, 'birthday', extract(year from p_day)::int, now() from due
    on conflict do nothing returning id, business_id, customer_id)
  insert into public.message_logs(business_id, customer_id, coupon_id) select business_id, customer_id, id from made;
  get diagnostics n = row_count;
  return n;
end $$;
-- only one caller can move a message from queued to sending; consent is rechecked here
create function claim_message(p_id uuid) returns jsonb language sql security definer set search_path = '' as $$
  update public.message_logs m set status = 'sending'
  from public.customers c, public.coupons k, public.businesses b, public.messaging_accounts a
  where m.id = p_id and m.status = 'queued' and c.id = m.customer_id and c.marketing_consent and k.id = m.coupon_id
    and k.expires_at > now() and b.id = m.business_id and b.status in ('trial','active') and a.business_id = b.id
  returning jsonb_build_object('phone', c.phone, 'customer', c.name, 'restaurant', b.name, 'percent', k.percent, 'code', k.code,
    'expires', k.expires_at, 'phone_number_id', a.phone_number_id, 'token_enc', a.token_enc, 'template', a.birthday_template, 'language', a.language) $$;
-- webhooks can arrive out of order, so a status only moves forward
create function set_message_status(p_number text, p_provider text, p_status text, p_error text) returns void
language sql security definer set search_path = '' as $$
  update public.message_logs m set status = p_status, error = p_error from public.messaging_accounts a
  where a.phone_number_id = p_number and a.business_id = m.business_id and m.provider_id = p_provider
    and array_position(array['sent','delivered','read'], p_status) > coalesce(array_position(array['sent','delivered','read'], m.status), 0)
    or (p_status = 'failed' and m.provider_id = p_provider and m.status = 'sent' and a.business_id = m.business_id and a.phone_number_id = p_number) $$;
create function opt_out(p_number text, p_phone text) returns void language sql security definer set search_path = '' as $$
  select public.withdraw_consent(c.manage_key) from public.customers c join public.messaging_accounts a using (business_id)
  where a.phone_number_id = p_number and c.phone = p_phone $$;
revoke execute on function queue_birthdays(date), claim_message(uuid), set_message_status(text,text,text,text), opt_out(text,text) from public, anon, authenticated;
grant execute on function queue_birthdays(date), claim_message(uuid), set_message_status(text,text,text,text), opt_out(text,text) to service_role;
