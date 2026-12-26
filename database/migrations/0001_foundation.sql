create type business_status as enum ('pending','trial','active','suspended');
create table businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  status business_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
-- super admin; only the service role can write here
create table platform_admins (user_id uuid primary key references auth.users on delete cascade);
-- one restaurant login per row (no staff role)
create table business_users (
  business_id uuid not null references businesses on delete cascade,
  user_id uuid not null unique references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (business_id, user_id));
create table business_branches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  name text not null, active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
create index on business_branches (business_id);
create table audit_logs (
  id bigint generated always as identity primary key,
  business_id uuid references businesses on delete set null,
  actor_id uuid, action text not null, details jsonb not null default '{}',
  created_at timestamptz not null default now());

create function is_super_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists(select 1 from public.platform_admins where user_id = auth.uid()) $$;
create function my_business_id() returns uuid language sql stable security definer set search_path = '' as
$$ select business_id from public.business_users where user_id = auth.uid() $$;
create function touch() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
create trigger t before update on businesses for each row execute function touch();
create trigger t before update on business_branches for each row execute function touch();

alter table businesses enable row level security;
alter table platform_admins enable row level security;
alter table business_users enable row level security;
alter table business_branches enable row level security;
alter table audit_logs enable row level security;

revoke all on businesses, platform_admins, business_users, business_branches, audit_logs from anon, authenticated;
grant select on businesses, business_users, audit_logs to authenticated;
grant update (name) on businesses to authenticated;  -- status is never client-writable
grant select, insert, update, delete on business_branches to authenticated;

create policy read on businesses for select to authenticated using (id = my_business_id() or is_super_admin());
create policy edit on businesses for update to authenticated using (id = my_business_id()) with check (id = my_business_id());
create policy read on business_users for select to authenticated using (user_id = auth.uid() or is_super_admin());
create policy own on business_branches for all to authenticated using (business_id = my_business_id()) with check (business_id = my_business_id());
create policy admin_read on business_branches for select to authenticated using (is_super_admin());
create policy admin_read on audit_logs for select to authenticated using (is_super_admin());
grant all on businesses, platform_admins, business_users, business_branches, audit_logs to service_role;
