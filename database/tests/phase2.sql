reset role;
insert into auth.users values ('00000000-0000-0000-0000-00000000000c');
set role authenticated;
set request.uid = '00000000-0000-0000-0000-00000000000c';
select create_business('Chai Corner') \g /dev/null
select ok((select status='pending' from businesses), 'new restaurant starts pending');
select denied($$insert into qr_codes(business_id,name) values (my_business_id(),'T1')$$);
select denied($$select set_business_status(my_business_id(),'active')$$);
set request.uid = :s;
select set_business_status(id,'trial') from businesses where name in ('Chai Corner','Cafe B') \g /dev/null
select ok((select count(*)=2 from audit_logs), 'status changes are logged');
set request.uid = '00000000-0000-0000-0000-00000000000c';
insert into qr_codes(business_id,name) values (my_business_id(),'T1');
select ok((select count(*)=1 from qr_codes), 'approved restaurant can create QR');
select denied($$insert into qr_codes(business_id,name) values ('00000000-0000-0000-0000-00000000000b','x')$$);
select denied($$update qr_codes set token='guess'$$);
set request.uid = :a;
select ok((select count(*)=0 from qr_codes), 'A cannot see another QR');
\echo ALL PHASE 2 TESTS PASSED
