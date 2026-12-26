import { db } from "@backend/lib/supabase";
import { setLimits } from "@backend/actions/dashboard";
import { Columns } from "../../charts";
import { Calculator } from "./calculator";
type Row = { id: string; name: string; status: string; customers: number; sms: number; meta: number; sms_limit: number; meta_limit: number };
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams, supabase = await db();
  const [usage, subs] = await Promise.all([supabase.rpc("admin_usage"), supabase.from("subscriptions").select("plan").eq("status", "active")]);
  if (usage.error || subs.error) return <main><p role="alert">Could not load usage.</p></main>;
  const rows = usage.data as Row[], sum = (k: "sms" | "meta") => rows.reduce((s, r) => s + r[k], 0);
  return <main><h1>Usage and profit</h1>{m && <p role="status">{m === "ok" ? "Limits saved." : "Could not save."}</p>}
    {([["customers", "Total customers"], ["sms", "SMS this month"], ["meta", "Meta messages this month"]] as const).map(([k, l]) => <section key={k}><h2>{l}</h2><Columns rows={rows.map(r => ({ label: r.name, n: Number(r[k]) }))} /></section>)}
    <h2>Restaurants</h2><ul>{rows.map(r => <li key={r.id}><p><strong>{r.name}</strong> ({r.status}): {r.customers} customers, {r.sms} SMS, {r.meta} Meta messages</p>
      <form action={setLimits} className="row"><input type="hidden" name="id" value={r.id} /><label>SMS limit<input name="sms" type="number" min="0" defaultValue={r.sms_limit} /></label><label>Meta limit<input name="meta" type="number" min="0" defaultValue={r.meta_limit} /></label><button>Save</button></form></li>)}</ul>
    <h2>Profit calculator</h2><p>Hosting, domain and payment gateway fees are not included.</p>
    <Calculator initial={{ monthly: subs.data.filter(s => s.plan === "monthly").length, yearly: subs.data.filter(s => s.plan === "yearly").length, setups: 0, sms: sum("sms"), smsRate: 0.295, meta: sum("meta"), metaRate: 1.02, database: 2310 }} /></main>;
}
