create table customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  qr_id uuid references qr_codes on delete set null,
  name text not null check (length(trim(name)) between 2 and 80),
  phone text not null check (phone ~ '^\+91[6-9][0-9]{9}$'),
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  dob date not null check (dob > date '1900-01-01'),
  marketing_consent boolean not null default false,
  manage_key text not null unique default replace(gen_random_uuid()::text,'-',''),
  created_at timestamptz not null default now(),
  unique (business_id, phone));
create table customer_consents (
  id bigint generated always as identity primary key,
  business_id uuid not null references businesses on delete cascade,
  customer_id uuid not null references customers on delete cascade,
  granted boolean not null, channel text not null, wording text not null,
  created_at timestamptz not null default now());
create table coupons (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  customer_id uuid not null references customers on delete cascade,
  code text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)),
  kind text not null default 'registration', percent numeric not null default 5 check (percent > 0 and percent <= 100),
  expires_at timestamptz not null, redeemed_at timestamptz,
  created_at timestamptz not null default now());
create unique index one_registration_coupon on coupons (customer_id) where kind = 'registration';
create table customer_data_requests (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  customer_id uuid not null unique references customers on delete cascade,
  created_at timestamptz not null default now());
create table qr_scan_events (
  id bigint generated always as identity primary key,
  business_id uuid not null references businesses on delete cascade,
  qr_id uuid not null references qr_codes on delete cascade,
  created_at timestamptz not null default now());
create table otp_requests (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  phone text not null, code_hash text not null, ip_hash text not null,
  attempts int not null default 0, verified boolean not null default false,
  created_at timestamptz not null default now());

do $$ declare t text; begin
  foreach t in array array['customers','customer_consents','coupons','customer_data_requests','qr_scan_events','otp_requests'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant all on %I to service_role', t);
    if t <> 'otp_requests' then  -- owners read their own; super admin gets no customer data
      execute format('grant select on %I to authenticated', t);
      execute format('create policy own on %I for select to authenticated using (business_id = my_business_id())', t);
    end if;
  end loop;
end $$;

create function live_qr(p_token text) returns qr_codes language sql stable security definer set search_path = '' as
$$ select q.* from public.qr_codes q join public.businesses b on b.id = q.business_id
   where q.token = p_token and q.active and b.status in ('trial','active') $$;

create function otp_create(p_token text, p_phone text, p_hash text, p_ip text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare q public.qr_codes; new_id uuid; since timestamptz := now() - interval '1 hour';
begin
  q := public.live_qr(p_token);
  if q.id is null then return null; end if;
  perform pg_advisory_xact_lock(hashtext(q.business_id::text));
  if (select count(*) from public.otp_requests where phone = p_phone and created_at > since) >= 3
  or (select count(*) from public.otp_requests where ip_hash = p_ip and created_at > since) >= 20
  or (select count(*) from public.otp_requests where business_id = q.business_id and created_at > since) >= 200
  then return null; end if;
  insert into public.otp_requests(business_id, phone, code_hash, ip_hash) values (q.business_id, p_phone, p_hash, p_ip) returning id into new_id;
  return new_id;
end $$;

create function otp_verify(p_id uuid, p_hash text) returns boolean language plpgsql security definer set search_path = '' as $$
declare r public.otp_requests;
begin
  update public.otp_requests set attempts = attempts + 1
    where id = p_id and attempts < 5 and created_at > now() - interval '10 minutes' returning * into r;
  if r.id is null or r.code_hash <> p_hash then return false; end if;
  update public.otp_requests set verified = true where id = p_id;
  return true;
end $$;

create function register_customer(p_token text, p_otp uuid, p_name text, p_email text, p_dob date, p_consent boolean, p_wording text)
returns text language plpgsql security definer set search_path = '' as $$
declare q public.qr_codes; o public.otp_requests; c public.customers;
begin
  q := public.live_qr(p_token);
  select * into o from public.otp_requests where id = p_otp and verified and business_id = q.business_id
    and created_at > now() - interval '30 minutes' for update;
  if o.id is null then return null; end if;
  if p_dob > current_date - interval '18 years' then return null; end if;
  insert into public.customers(business_id, qr_id, name, phone, email, dob)
    values (q.business_id, q.id, trim(p_name), o.phone, lower(trim(p_email)), p_dob)
    on conflict (business_id, phone) do nothing returning * into c;
  if c.id is null then  -- returning customer: keep details, no second discount
    select * into c from public.customers where business_id = q.business_id and phone = o.phone;
  else
    insert into public.coupons(business_id, customer_id, expires_at) values (q.business_id, c.id, now() + interval '30 days');
  end if;
  if p_consent and not c.marketing_consent then
    update public.customers set marketing_consent = true where id = c.id;
    insert into public.customer_consents(business_id, customer_id, granted, channel, wording)
      values (q.business_id, c.id, true, 'qr_form', p_wording);
  end if;
  update public.otp_requests set verified = false, code_hash = 'used' where id = o.id; -- kept so it counts toward the rate limit
  return c.manage_key;
end $$;

create function withdraw_consent(p_key text) returns void language sql security definer set search_path = '' as $$
  with c as (update public.customers set marketing_consent = false where manage_key = p_key and marketing_consent returning id, business_id)
  insert into public.customer_consents(business_id, customer_id, granted, channel, wording)
  select business_id, id, false, 'preferences_page', 'Withdrawn by customer' from c $$;

create function erase_customer(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.customers where id = p_id and business_id = public.my_business_id()
    and exists (select 1 from public.customer_data_requests r where r.customer_id = p_id);
  if not found then raise insufficient_privilege; end if;
  insert into public.audit_logs(business_id, actor_id, action) values (public.my_business_id(), auth.uid(), 'customer_erased');
end $$;

revoke execute on function live_qr(text), otp_create(text,text,text,text), otp_verify(uuid,text),
  register_customer(text,uuid,text,text,date,boolean,text), withdraw_consent(text), erase_customer(uuid)
  from public, anon, authenticated;
grant execute on function live_qr(text), otp_create(text,text,text,text), otp_verify(uuid,text),
  register_customer(text,uuid,text,text,date,boolean,text), withdraw_consent(text) to service_role;
grant execute on function erase_customer(uuid) to authenticated;
