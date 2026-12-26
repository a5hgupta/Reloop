import { createHmac, timingSafeEqual } from "node:crypto";
export const plans = {
  monthly: { price: "₹1,499 / month", env: "RAZORPAY_PLAN_MONTHLY", cycles: 120 },
  yearly: { price: "₹15,999 / year", env: "RAZORPAY_PLAN_YEARLY", cycles: 10 } } as const;
export function razorpaySignature(raw: string, header: string | null, secret: string) {
  const want = Buffer.from(createHmac("sha256", secret).update(raw).digest("hex")), got = Buffer.from(header ?? "");
  return got.length === want.length && timingSafeEqual(got, want);
}
export async function razorpay(path: string, body: object) {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const res = await fetch(`https://api.razorpay.com/v1/${path}`, { method: "POST", signal: AbortSignal.timeout(20_000),
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return res.ok ? res.json() : null;
}
export async function email(to: string, subject: string, text: string, key: string) {
  if (!process.env.RESEND_API_KEY) return console.warn("Email not configured; not sent:", subject);
  const res = await fetch("https://api.resend.com/emails", { method: "POST", signal: AbortSignal.timeout(10_000),
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text }) }).catch(() => null);
  if (!res?.ok) console.error("Email failed:", subject, res?.status);
}
