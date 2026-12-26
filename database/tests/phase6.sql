reset role;
update customers set marketing_consent = true;
delete from message_logs;
set role authenticated; set request.uid = '00000000-0000-0000-0000-00000000000c';
insert into campaigns(business_id,name,template_name,percent,valid_days) values (my_business_id(),'Jan','comeback',20,15),(my_business_id(),'Extra','comeback',20,15);
select id as j from campaigns where name='Jan' \gset
select id as x from campaigns where name='Extra' \gset
select ok(schedule_campaign(:'j', now()), 'campaign scheduled');
select ok(not schedule_campaign(:'x', now()), 'only one per month');
select denied($$update campaigns set status='sent'$$);
select denied($$select run_campaigns()$$);
set request.uid = :a;
select ok((select count(*)=0 from campaigns) and not schedule_campaign(:'x', now()), 'other restaurant cannot see or schedule');
select ok((analytics('2000-01-01','2100-01-01')->>'Total customers')::int = 0, 'analytics are isolated');
set role service_role;
select run_campaigns() \g /dev/null
select run_campaigns() \g /dev/null
select ok((select count(*)=1 from message_logs where campaign_id=:'j'), 'no duplicate campaign messages');
select ok((select claim_message(id)->>'template' = 'comeback' from message_logs), 'campaign uses its own template');
update message_logs set status='test';
select run_campaigns() \g /dev/null
select ok((select status='test' from campaigns where id=:'j'), 'test run is not reported as sent');
\echo ALL PHASE 6 TESTS PASSED
