import Link from "next/link";
import { db } from "@backend/lib/supabase";
import { Nav } from "../ui";
import { Gate } from "./gate";
import { Meter } from "../charts";
export default async function Layout({ children }: { children: React.ReactNode }) {
  const supabase = await db();
  await supabase.rpc("expire_trials");
  const month = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()).slice(0, 8) + "01";
  const [{ data: b }, { data: u }] = await Promise.all([
    supabase.from("businesses").select("status,trial_ends_at,sms_limit,meta_limit").maybeSingle(),
    supabase.from("usage_counters").select("sms,meta").eq("month", month).maybeSingle()]);
  const days = b?.status === "trial" && b.trial_ends_at ? Math.max(0, Math.ceil((new Date(b.trial_ends_at).getTime() - Date.now()) / 86400_000)) : null;
  return <><Nav items={[["/app", "Setup", "🏪"], ["/app/redeem", "Redeem", "🎟️"], ["/app/customers", "Customers", "🧡"], ["/app/offers", "Offers", "🏷️"], ["/app/messages", "Messages", "💬"], ["/app/campaigns", "Campaigns", "📣"], ["/app/analytics", "Analytics", "📊"], ["/app/billing", "Billing", "💳"], ["/app/support", "Support", "🛟"]]} />
    {b && <aside className="usage">{days !== null && <p role="status">Free trial: {days} day{days === 1 ? "" : "s"} left. <Link href="/app/billing">Subscribe</Link></p>}
      <Meter label="SMS" used={u?.sms ?? 0} limit={b.sms_limit} /><Meter label="WhatsApp messages" used={u?.meta ?? 0} limit={b.meta_limit} /></aside>}
    <Gate expired={b?.status === "expired"}>{children}</Gate></>;
}
