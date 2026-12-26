import Link from "next/link";
import { PlanCards } from "../../plan-cards";
import { db } from "@backend/lib/supabase";
import { plans } from "@backend/lib/billing";
import { subscribe, cancelSubscription } from "@backend/actions/dashboard";
const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
const labels: Record<string, string> = { created: "Payment pending", active: "Active", past_due: "Payment failed, in grace period", cancelled: "Cancelled", expired: "Expired" };
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams, supabase = await db();
  const [subs, pays] = await Promise.all([
    supabase.from("subscriptions").select("*").order("created_at", { ascending: false }).limit(1),
    supabase.from("payment_transactions").select("id,amount,plan,created_at").order("created_at", { ascending: false })]);
  if (subs.error || pays.error) return <main><p role="alert">Could not load billing.</p></main>;
  const s = subs.data[0], open = s && ["created", "active", "past_due"].includes(s.status);
  return <main><h1>Billing</h1>
    {m && <p role="status">{m === "ok" ? "Cancellation requested." : m === "open" ? "You already have a subscription. Cancel it before choosing another." : "That did not work. Try again shortly."}</p>}
    {s ? <p>{plans[s.plan as keyof typeof plans].price}. {labels[s.status]}.
      {s.current_end && ` ${s.status === "active" && !s.cancel_requested ? "Renews" : "Paid until"} ${day(s.current_end)}.`}
      {s.grace_until && ` Pay before ${day(s.grace_until)} to keep access.`}
      {s.status === "past_due" && <> <a href={s.short_url}>Update payment</a></>}</p> : <p>Choose a plan. Access updates once Razorpay confirms your payment.</p>}
    {(!open || s.status === "created") && <form action={subscribe} className="bare"><PlanCards signedIn /></form>}
    {open && !s.cancel_requested && <form action={cancelSubscription}><label className="check"><input type="checkbox" required /><span>I want to cancel my subscription.</span></label><button>Cancel subscription</button></form>}
    <h2>Payments</h2>{pays.data.length === 0 ? <p>No payments yet.</p> : <ul>{pays.data.map(p => <li key={p.id} className="row"><span>{day(p.created_at)}, ₹{p.amount}</span><Link href={`/app/billing/receipt/${p.id}`}>View receipt</Link></li>)}</ul>}</main>;
}
