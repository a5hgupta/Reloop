reset role;
update businesses set status='pending' where id=:a;
update businesses set status='trial' where id=:a;
select ok((select trial_ends_at > now() + interval '29 days' from businesses where id=:a), '30 day trial starts');
update businesses set trial_ends_at = now() - interval '1 second' where id=:a;
set role authenticated; set request.uid = :a;
select denied($$insert into qr_codes(business_id,name) values ('00000000-0000-0000-0000-00000000000a','late')$$);
select expire_trials() \g /dev/null
select ok((select status='expired' from businesses), 'trial stops after 30 days');
select denied($$select * from admin_usage()$$);
select denied($$update businesses set meta_limit=999999$$);
select ok((select count(*)=12 from birthday_months()), 'all 12 months listed');
reset role;
insert into otp_requests(business_id,phone,code_hash,ip_hash) values (:a,'+919999999999','h','i');
set role authenticated;
select ok((select sms=1 from usage_counters), 'OTP counted');
set request.uid = :s;
select ok((select count(*)>0 from admin_usage()), 'super admin sees usage');
\echo ALL PHASE 9 TESTS PASSED
