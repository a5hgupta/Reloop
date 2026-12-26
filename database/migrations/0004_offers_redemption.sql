create table offers (
  business_id uuid not null references businesses on delete cascade,
  kind text not null default 'registration' check (kind = 'registration'),
  percent numeric not null default 5 check (percent > 0 and percent <= 100),
  min_bill numeric not null default 0 check (min_bill >= 0),
  max_discount numeric check (max_discount > 0),
  valid_days int not null default 30 check (valid_days between 1 and 365),
  primary key (business_id, kind));
alter table offers enable row level security;
revoke all on offers from anon, authenticated;
grant select, insert, update on offers to authenticated;
grant all on offers to service_role;
create policy own on offers for all to authenticated using (business_id = my_business_id()) with check (business_id = my_business_id());

alter table coupons add min_bill numeric not null default 0, add max_discount numeric,
  add bill_amount numeric, add discount_amount numeric, add redeemed_branch_id uuid,
  add foreign key (redeemed_branch_id, business_id) references business_branches (id, business_id);
alter table customers add birth_month int generated always as (extract(month from dob)::int) stored;

-- every new registration coupon takes the restaurant's offer as it stands now
create function apply_offer() returns trigger language plpgsql security definer set search_path = '' as $$
declare o public.offers;
begin
  select * into o from public.offers where business_id = new.business_id and kind = new.kind;
  if found then
    new.percent := o.percent; new.min_bill := o.min_bill; new.max_discount := o.max_discount;
    new.expires_at := now() + make_interval(days => o.valid_days);
  end if;
  return new;
end $$;
create trigger offer before insert on coupons for each row execute function apply_offer();

-- one conditional UPDATE: a second simultaneous call waits, then matches no row
create function redeem_coupon(p_code text, p_bill numeric, p_branch uuid) returns numeric
language plpgsql security definer set search_path = '' as $$
declare amount numeric;
begin
  if p_bill is null or p_bill <= 0 or p_bill > 1000000 then return null; end if;
  update public.coupons set redeemed_at = now(), bill_amount = p_bill, redeemed_branch_id = p_branch,
      discount_amount = least(round(p_bill * percent / 100, 2), coalesce(max_discount, p_bill))
    where code = upper(trim(p_code)) and business_id = public.my_business_id() and redeemed_at is null
      and expires_at > now() and p_bill >= min_bill
      and exists (select 1 from public.businesses b where b.id = business_id and b.status in ('trial','active'))
    returning discount_amount into amount;
  return amount;
end $$;
create function log_export(p_rows int) returns void language sql security definer set search_path = '' as $$
  insert into public.audit_logs(business_id, actor_id, action, details)
  select public.my_business_id(), auth.uid(), 'customers_exported', jsonb_build_object('rows', p_rows)
  where public.my_business_id() is not null $$;
revoke execute on function apply_offer(), redeem_coupon(text,numeric,uuid), log_export(int) from public, anon, authenticated;
grant execute on function redeem_coupon(text,numeric,uuid), log_export(int) to authenticated;
