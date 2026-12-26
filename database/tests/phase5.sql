reset role;
update customers set marketing_consent = true;
insert into offers(business_id,kind,percent) select business_id,'birthday',15 from customers;
insert into messaging_accounts select business_id,'111','x','birthday_offer','en' from customers;
set role service_role;
select ok(queue_birthdays('2027-01-01') = 1 and queue_birthdays('2027-01-01') = 0, 'birthday job run twice queues once');
select id as m from message_logs \gset
select ok(claim_message(:'m') is not null and claim_message(:'m') is null, 'a message is claimed once');
update message_logs set status='sent', provider_id='wamid.1';
select set_message_status('111','wamid.1','read',null) \g /dev/null
select set_message_status('111','wamid.1','delivered',null) \g /dev/null
select ok((select status='read' from message_logs), 'status never moves backwards');
select opt_out('111','+919876543210') \g /dev/null
update message_logs set status='queued';
select ok(claim_message(:'m') is null, 'opted-out customer is not messaged');
update customers set marketing_consent = true, dob = '2000-02-29';
delete from coupons where kind='birthday';
select ok(queue_birthdays('2027-02-28') = 1, 'leap day birthday handled');
reset role; set role authenticated;
select denied($$select claim_message(gen_random_uuid())$$);
select denied($$select * from messaging_accounts$$);
set request.uid = :a;
select ok((select count(*)=0 from message_logs), 'other restaurant sees no messages');
\echo ALL PHASE 5 TESTS PASSED
