import { admin } from "@backend/lib/admin";
import { razorpaySignature, email } from "@backend/lib/billing";
export async function POST(req: Request) {
  const raw = await req.text(), secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const eventId = req.headers.get("x-razorpay-event-id");
  if (!secret || !eventId || !razorpaySignature(raw, req.headers.get("x-razorpay-signature"), secret)) return new Response("Forbidden", { status: 403 });
  const body = JSON.parse(raw), sub = body.payload?.subscription?.entity, pay = body.payload?.payment?.entity;
  if (!sub) return new Response("Ignored");
  const paid = body.event === "subscription.charged" && pay;
  const time = (s?: number) => (s ? new Date(s * 1000).toISOString() : null);
  const db = admin();
  const { data: result, error } = await db.rpc("apply_billing_event", { p_event_id: eventId, p_event: body.event, p_sub: sub.id,
    p_at: time(body.created_at), p_end: time(sub.current_end), p_payment: paid ? pay.id : null, p_amount: paid ? pay.amount / 100 : null });
  if (error) return new Response("Retry", { status: 500 });
  if (result === "active" || result === "past_due") {
    const { data: s } = await db.from("subscriptions").select("business_id").eq("rzp_id", sub.id).single();
    const { data: link } = await db.from("business_users").select("user_id").eq("business_id", s?.business_id).single();
    const to = link && (await db.auth.admin.getUserById(link.user_id)).data.user?.email;
    if (to) await email(to, result === "active" ? "Reloop payment received" : "Reloop payment failed",
      result === "active" ? "Your payment was received. See Billing for the receipt." : "We could not collect your payment. Open Billing to update it before your grace period ends.", eventId);
  }
  return new Response("OK");
}
