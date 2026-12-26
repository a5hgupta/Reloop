reset role;
update coupons set code='TESTCODE01', min_bill=100, max_discount=8;
set role authenticated; set request.uid = :a;
select ok(redeem_coupon('TESTCODE01',500,null) is null, 'other restaurant cannot redeem');
set request.uid = '00000000-0000-0000-0000-00000000000c';
select ok(redeem_coupon('TESTCODE01',50,null) is null, 'minimum bill enforced');
select denied($$update coupons set redeemed_at=now()$$);
reset role;
