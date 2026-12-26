reset role;
insert into subscriptions(business_id,rzp_id,plan,short_url) values (:a,'sub_1','monthly','u');
update businesses set status='trial' where id=:a;
set role service_role;
select ok(apply_billing_event('e0','subscription.authenticated','sub_1',now(),null,null,null)='ignored' and (select status='trial' from businesses where id=:a), 'authorisation alone does not activate');
select ok(apply_billing_event('e1','subscription.charged','sub_1',now(),now()+interval '30 days','pay_1',1499)='active', 'charge activates');
select ok(apply_billing_event('e1','subscription.charged','sub_1',now(),null,'pay_1',1499)='duplicate' and (select count(*)=1 from payment_transactions), 'duplicate webhook ignored');
select ok(apply_billing_event('e2','subscription.pending','sub_1',now()-interval '1 day',null,null,null)='ignored', 'old event cannot override');
select ok(apply_billing_event('e3','subscription.pending','sub_1',now()+interval '1 minute',null,null,null)='past_due' and (select status='active' from businesses where id=:a), 'access kept in grace');
update subscriptions set grace_until = now() - interval '1 second';
select expire_subscriptions() \g /dev/null
select ok((select status='expired' from businesses where id=:a), 'expired after grace');
reset role; set role authenticated; set request.uid = :a;
select denied($$select apply_billing_event('x','subscription.charged','sub_1',now(),null,null,null)$$);
select denied($$update subscriptions set status='active'$$);
select denied($$select set_grace_days(30)$$);
set request.uid = '00000000-0000-0000-0000-00000000000c';
select ok((select count(*)=0 from payment_transactions), 'other restaurant sees no payments');
\echo ALL PHASE 7 TESTS PASSED
