reset role;
select token from qr_codes where name='T1' \gset
set role service_role;
select otp_create(:'token','+919876543210','h','ip') as o \gset
select ok(not otp_verify(:'o','wrong'), 'wrong code rejected');
select ok(register_customer(:'token',:'o','Asha','a@x.in','2000-01-01',false,'w') is null, 'unverified phone cannot register');
select ok(otp_verify(:'o','h'), 'right code accepted');
select register_customer(:'token',:'o','Asha','a@x.in','2000-01-01',false,'w') as k \gset
select ok((select count(*)=1 from coupons where percent=5), 'one 5% coupon');
select ok((select not marketing_consent from customers), 'no consent by default');
select otp_create(:'token','+919876543210','h','ip') as o \gset
select otp_verify(:'o','h') \g /dev/null
select register_customer(:'token',:'o','Asha','a@x.in','2000-01-01',true,'w') \g /dev/null
select ok((select count(*)=1 from coupons) and (select count(*)=1 from customers), 'repeat scan: no duplicate discount');
select withdraw_consent(:'k') \g /dev/null
select ok((select not marketing_consent from customers) and (select count(*)=2 from customer_consents), 'consent history kept');
select otp_create(:'token','+919876543210','h','ip') \g /dev/null
select ok(otp_create(:'token','+919876543210','h','ip') is null, 'OTP rate limit');
reset role; set role authenticated;
select denied($$select otp_verify(gen_random_uuid(),'x')$$);
set request.uid = :a;
select ok((select count(*)=0 from customers), 'other restaurant sees no customers');
set request.uid = :s;
select ok((select count(*)=0 from customers), 'super admin sees no customer data');
\echo ALL PHASE 3 TESTS PASSED
