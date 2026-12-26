# two sessions redeem the same coupon at once; run from supabase/ after the SQL tests
r() { psql -h "${PGHOST:-localhost}" -qtA -c "begin; set role authenticated; set request.uid='00000000-0000-0000-0000-00000000000c'; select coalesce(redeem_coupon('testcode01',500,null)::text,'refused'); select pg_sleep(1); commit;"; }
r > /tmp/r1 & r > /tmp/r2; wait
echo "race results: $(cat /tmp/r1 /tmp/r2 | grep . | sort | tr '\n' ' ')"
