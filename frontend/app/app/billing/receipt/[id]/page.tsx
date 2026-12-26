import { notFound } from "next/navigation";
import { db } from "@backend/lib/supabase";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { data: p } = await (await db()).from("payment_transactions").select("*,businesses(name)").eq("id", (await params).id).maybeSingle();
  if (!p) notFound();
  return <main><h1>Reloop payment receipt</h1><p>{(p.businesses as { name: string }).name}</p>
    <p>{p.plan} subscription: ₹{p.amount}<br />Paid {new Date(p.created_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}<br />Razorpay payment {p.rzp_payment_id}</p>
    <p>This is a payment receipt, not a GST tax invoice. Use your browser’s print option to save it.</p></main>;
}
