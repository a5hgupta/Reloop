import { notFound } from "next/navigation";
import { db } from "@backend/lib/supabase";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { data: c } = await (await db()).from("customers").select("*,coupons(code,percent,redeemed_at,expires_at),customer_consents(id,granted,channel,created_at)").eq("id", (await params).id).maybeSingle();
  if (!c) notFound();
  const when = (d: string) => new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  return <main><h1>{c.name}</h1><p>{c.phone}<br />{c.email}<br />Born {c.dob}<br />Registered {when(c.created_at)}</p>
    <h2>Coupons</h2><ul>{c.coupons.map((x: { code: string; percent: number; redeemed_at: string | null; expires_at: string }) => <li key={x.code}>{x.code}, {x.percent}%: {x.redeemed_at ? `used ${when(x.redeemed_at)}` : `expires ${when(x.expires_at)}`}</li>)}</ul>
    <h2>Consent history</h2>{c.customer_consents.length === 0 ? <p>Never opted in.</p> : <ul>{c.customer_consents.map((x: { id: number; granted: boolean; channel: string; created_at: string }) => <li key={x.id}>{x.granted ? "Opted in" : "Withdrew"}, {when(x.created_at)}</li>)}</ul>}</main>;
}
