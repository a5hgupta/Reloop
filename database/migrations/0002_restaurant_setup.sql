alter table businesses
  add brand_color text not null default '#0f6b57' check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  add welcome_heading text not null default '' check (length(welcome_heading) <= 100),
  add welcome_text text not null default '' check (length(welcome_text) <= 300);
grant update (brand_color, welcome_heading, welcome_text) on businesses to authenticated;
alter table business_branches add unique (id, business_id),
  add check (length(trim(name)) between 1 and 80);

create table qr_codes (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  branch_id uuid,
  name text not null check (length(trim(name)) between 1 and 60),
  token text not null unique default replace(gen_random_uuid()::text,'-',''),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (branch_id, business_id) references business_branches (id, business_id));
create index on qr_codes (business_id);
create trigger t before update on qr_codes for each row execute function touch();
alter table qr_codes enable row level security;
revoke all on qr_codes from anon, authenticated;
grant select, insert (business_id, branch_id, name), update (name, active) on qr_codes to authenticated;
grant all on qr_codes to service_role;
create policy read on qr_codes for select to authenticated using (business_id = my_business_id() or is_super_admin());
create policy add on qr_codes for insert to authenticated with check (business_id = my_business_id()
  and exists (select 1 from businesses b where b.id = business_id and b.status in ('trial','active')));
create policy edit on qr_codes for update to authenticated using (business_id = my_business_id()) with check (business_id = my_business_id());

create function create_business(p_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  if auth.uid() is null or public.is_super_admin() then raise insufficient_privilege; end if;
  insert into public.businesses(name, slug) values (trim(p_name),
    coalesce(nullif(trim(both '-' from regexp_replace(lower(p_name),'[^a-z0-9]+','-','g')),''),'cafe')
    || '-' || substr(replace(gen_random_uuid()::text,'-',''),1,6)) returning id into new_id;
  insert into public.business_users(business_id, user_id) values (new_id, auth.uid()); -- unique(user_id): one each
  return new_id;
end $$;
create function set_business_status(p_id uuid, p_status public.business_status) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super_admin() then raise insufficient_privilege; end if;
  update public.businesses set status = p_status where id = p_id;
  if not found then raise exception 'restaurant not found'; end if;
  insert into public.audit_logs(business_id, actor_id, action, details)
    values (p_id, auth.uid(), 'status_changed', jsonb_build_object('status', p_status));
end $$;
revoke execute on function create_business(text), set_business_status(uuid, public.business_status) from public;
grant execute on function create_business(text), set_business_status(uuid, public.business_status) to authenticated;
