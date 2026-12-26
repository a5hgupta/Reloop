import { notFound } from "next/navigation";
import { db } from "@backend/lib/supabase";
import { scheduleCampaign, stopCampaign } from "@backend/actions/dashboard";
import { CampaignForm } from "../form";
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params, { m } = await searchParams, supabase = await db();
  const { data: c } = await supabase.from("campaigns").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  const count = () => supabase.from("message_logs").select("id", { count: "exact", head: true }).eq("campaign_id", id);
  const states = ["queued", "test", "sent", "delivered", "read", "failed"];
  const [eligible, redeemed, business, ...by] = await Promise.all([
    supabase.from("customers").select("id", { count: "exact", head: true }).eq("marketing_consent", true),
    supabase.from("coupons").select("id", { count: "exact", head: true }).eq("campaign_id", id).not("redeemed_at", "is", null),
    supabase.from("businesses").select("name").maybeSingle(),
    ...states.map(s => count().eq("status", s))]);
  return <main><h1>{c.name}</h1><p>Status: {c.status}{c.scheduled_at && `, set for ${new Date(c.scheduled_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`}</p>
    {m && <p role="status">{m === "ok" ? "Saved." : "Not done. Check that WhatsApp is connected, your account is approved and no other campaign is set for that month."}</p>}
    <h2>Preview</h2><p>Template “{c.template_name}” is filled with: a customer’s name, {business.data?.name}, {c.percent}%, a unique coupon code and its expiry date. The wording is the one Meta approved.</p>
    {c.status === "draft" && <>
      <form action={scheduleCampaign}><input type="hidden" name="id" value={id} />
        <p>{eligible.count ?? "?"} opted-in customers would receive this today.</p>
        <label>Send at (India time, blank for now)<input name="at" type="datetime-local" /></label>
        <label className="check"><input type="checkbox" required /><span>I have checked the offer and want to send it to these customers.</span></label>
        <button>Schedule campaign</button></form>
      <h2>Edit draft</h2><CampaignForm c={c} /></>}
    {["scheduled", "processing"].includes(c.status) && <form action={stopCampaign}><input type="hidden" name="id" value={id} /><button>{c.status === "scheduled" ? "Pause and return to draft" : "Cancel unsent messages"}</button></form>}
    {c.status !== "draft" && <><h2>Results</h2><ul>{states.map((s, i) => <li key={s} className="row"><span>{s === "test" ? "Test mode (not sent)" : s}</span><span>{by[i].count ?? "?"}</span></li>)}
      <li className="row"><span>Coupons redeemed</span><span>{redeemed.count ?? "?"}</span></li></ul></>}</main>;
}
