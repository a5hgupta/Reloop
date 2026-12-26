import { db } from "@backend/lib/supabase";
import { redeem } from "@backend/actions/dashboard";
const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string; m?: string; off?: string }> }) {
  const { code = "", m, off } = await searchParams;
  const supabase = await db();
  const [found, branches, history] = await Promise.all([
    supabase.from("coupons").select("code,percent,min_bill,max_discount,expires_at,redeemed_at,customers(name)").eq("code", code.trim().toUpperCase()).maybeSingle(),
    supabase.from("business_branches").select("id,name").eq("active", true),
    supabase.from("coupons").select("code,discount_amount,bill_amount,redeemed_at").not("redeemed_at", "is", null).order("redeemed_at", { ascending: false }).limit(20)]);
  if (found.error || branches.error || history.error) return <main><p role="alert">Could not load coupons. Try again.</p></main>;
  const c = found.data, expired = c && new Date(c.expires_at) < new Date();
  return <main><h1>Redeem a coupon</h1>
    <form><label>Coupon code<input name="code" defaultValue={code} required /></label><button>Check coupon</button></form>
    {off && <p role="status">Redeemed. Take ₹{Number(off)} off the bill.</p>}
    {m && <p role="alert">Not redeemed. Check the minimum bill, expiry and your account status.</p>}
    {code && !c && <p role="alert">No coupon with that code at your restaurant.</p>}
    {c && !off && (c.redeemed_at ? <p>Already used on {day(c.redeemed_at)}.</p> : expired ? <p>Expired on {day(c.expires_at)}.</p> :
      <form action={redeem}><p>{(c.customers as unknown as { name: string }).name}: {c.percent}% off. Minimum bill ₹{c.min_bill}{c.max_discount && `, maximum discount ₹${c.max_discount}`}.</p>
        <input type="hidden" name="code" value={c.code} />
        <label>Bill amount (₹)<input name="bill" type="number" step="0.01" min={Math.max(c.min_bill, 1)} required /></label>
        <label>Branch<select name="branch_id"><option value="">No branch</option>{branches.data.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        <button>Confirm redemption</button></form>)}
    <h2>Recent redemptions</h2>
    {history.data.length === 0 ? <p>Nothing redeemed yet.</p> : <ul>{history.data.map(h => <li key={h.code}>{h.code}: ₹{h.discount_amount} off a ₹{h.bill_amount} bill, {day(h.redeemed_at)}</li>)}</ul>}</main>;
}
