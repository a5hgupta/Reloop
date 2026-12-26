\set ON_ERROR_STOP on
\set a '''00000000-0000-0000-0000-00000000000a'''
\set b '''00000000-0000-0000-0000-00000000000b'''
\set s '''00000000-0000-0000-0000-00000000000f'''
insert into auth.users values (:a),(:b),(:s);
insert into businesses(id,name,slug) values (:a,'Cafe A','a'),(:b,'Cafe B','b');
insert into business_users(business_id,user_id) values (:a,:a),(:b,:b);
insert into platform_admins values (:s);
insert into business_branches(business_id,name) values (:a,'A1'),(:b,'B1');
create function public.denied(q text) returns void language plpgsql as $$
begin execute q; raise exception 'NOT BLOCKED: %', q; exception when insufficient_privilege then null; end $$;
create function public.ok(c boolean, m text) returns void language plpgsql as $$
begin if c is not true then raise exception 'FAIL: %', m; end if; raise notice 'pass: %', m; end $$;
set role authenticated;
set request.uid = :a;
select ok((select count(*)=1 and min(name)='Cafe A' from businesses), 'A sees only itself');
select ok((select count(*)=1 from business_branches), 'A sees only its branches');
update businesses set name='hacked' where id=:b;
delete from business_branches where business_id=:b;
select denied($$insert into business_branches(business_id,name) values ('00000000-0000-0000-0000-00000000000b','x')$$);
select denied($$update business_branches set business_id='00000000-0000-0000-0000-00000000000b'$$);
select denied($$update businesses set status='active'$$);
select denied($$insert into platform_admins values ('00000000-0000-0000-0000-00000000000a')$$);
select denied($$insert into business_users values ('00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-00000000000a')$$);
set request.uid = :s;
select ok((select count(*)=2 from businesses), 'super admin sees all');
select ok((select count(*)=2 and bool_and(name<>'hacked') from businesses) and (select count(*)=2 from business_branches), 'B untouched by A');
reset role; set role anon;
select denied('select * from businesses');
\echo ALL ISOLATION TESTS PASSED
