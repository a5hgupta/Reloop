import { Confetti } from "../../ui";
import { notFound } from "next/navigation";
import { admin } from "@backend/lib/admin";
import { preferences } from "@backend/actions/join";
export default async function Page({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ m?: string }> }) {
  const { key } = await params, { m } = await searchParams;
  const { data: c } = await admin().from("customers").select("name,marketing_consent,businesses(name),coupons(code,percent,expires_at,redeemed_at)").eq("manage_key", key).maybeSingle();
  if (!c) notFound();
  return <main className="auth">{!m && c.coupons.some(x => !x.redeemed_at && new Date(x.expires_at) > new Date()) && <Confetti />}<h1>{(c.businesses as unknown as { name: string }).name}</h1><p>Hello {c.name}. Save this page's link.</p>
    {m && <p role="status">{m === "withdraw" ? "Promotional messages stopped." : m === "erase" ? "Deletion request sent." : "Could not save. Try again."}</p>}
    <ul className="tickets">{c.coupons.map(x => <li key={x.code}><strong>{x.percent}% off: {x.code}</strong><br />
      {x.redeemed_at ? "Already used" : new Date(x.expires_at) < new Date() ? "Expired" : `Show at the counter before ${new Date(x.expires_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}`}</li>)}</ul>
    <form action={preferences}><input type="hidden" name="key" value={key} />
      {c.marketing_consent && <button name="do" value="withdraw">Stop promotional messages</button>}
      <button name="do" value="erase">Ask to delete my data</button></form></main>;
}
