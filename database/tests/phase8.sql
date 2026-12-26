reset role;
delete from subscriptions;
insert into subscriptions(business_id,rzp_id,plan,short_url,status,last_event_at) values (:a,'s_a','monthly','u','active',now()), (:b,'s_b','yearly','u','active',now());
set role authenticated; set request.uid = :s;
select ok((admin_overview()->'metrics'->>'MRR (₹)')::numeric = 2832.25, 'MRR = 1499 + 15999/12');
reset role; update subscriptions set status='cancelled' where rzp_id='s_b';
set role authenticated;
select ok((admin_overview()->'metrics'->>'Approximate churn, 30 days (%)')::numeric = 50, 'churn');
set request.uid = :a;
select denied($$select admin_overview()$$);
insert into support_tickets(business_id,subject,message) values (:a,'Help me','Please help');
select denied($$update support_tickets set status='closed'$$);
select denied($$select answer_ticket(gen_random_uuid(),'closed','x')$$);
set request.uid = :b;
select ok((select count(*)=0 from support_tickets), 'tickets are isolated');
\echo ALL PHASE 8 TESTS PASSED
