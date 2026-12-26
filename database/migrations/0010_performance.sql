-- indexes for the filters and sorts the app and worker actually use
create index on customers (business_id, created_at desc, id);
create index on customers (business_id, birth_month);
create index on customers (business_id) where marketing_consent;
create index on coupons (customer_id);
create index on coupons (business_id, created_at);
create index on coupons (business_id, redeemed_at desc) where redeemed_at is not null;
create index on customer_consents (customer_id);
create index on message_logs (business_id, created_at desc);
create index on message_logs (customer_id);
create index on message_logs (campaign_id, status);
create index on message_logs (created_at) where status = 'queued';
create index on message_logs (updated_at) where status = 'sending';
create index on message_logs (updated_at desc) where status = 'failed';
create index on qr_scan_events (business_id, created_at);
create index on otp_requests (phone, created_at);
create index on otp_requests (ip_hash, created_at);
create index on otp_requests (business_id, created_at);
create index on otp_requests (created_at);
create index on payment_transactions (business_id, created_at desc);
create index on subscriptions (business_id, created_at desc);
create index on support_tickets (business_id, created_at desc);
create index on businesses (trial_ends_at) where status = 'trial';

-- (select fn()) is evaluated once per query instead of once per row
do $$
declare p record; q text; c text;
begin
  for p in select * from pg_policies where schemaname = 'public' loop
    q := regexp_replace(p.qual, '(my_business_id|is_super_admin|auth\.uid)\(\)', '(select \1())', 'g');
    c := regexp_replace(p.with_check, '(my_business_id|is_super_admin|auth\.uid)\(\)', '(select \1())', 'g');
    execute format('alter policy %I on %I', p.policyname, p.tablename)
      || coalesce(' using (' || q || ')', '') || coalesce(' with check (' || c || ')', '');
  end loop;
end $$;

-- runs on every dashboard load and QR scan: compare the enum directly so the index is used
create or replace function expire_trials() returns void language sql security definer set search_path = '' as $$
  update public.businesses set status = 'expired' where status = 'trial' and trial_ends_at <= now() $$;
