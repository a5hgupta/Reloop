"use server";
import { createHmac, randomInt } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { admin, qrInfo, wording } from "@backend/lib/admin";

const hash = (v: string) => createHmac("sha256", process.env.OTP_SECRET!).update(v).digest("hex");
const opts = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", maxAge: 1800 };
const path = (f: FormData) => `/join/${encodeURIComponent(String(f.get("slug")))}/${encodeURIComponent(String(f.get("token")))}`;

export async function sendCode(f: FormData) {
  const digits = String(f.get("phone")).replace(/[\s-]/g, "").replace(/^(\+91|0)/, "");
  if (!/^[6-9]\d{9}$/.test(digits)) redirect(`${path(f)}?m=phone`);
  // Only test mode exists until an SMS provider is connected. Never pretend a code was sent.
  if (process.env.OTP_MODE !== "test" || !process.env.OTP_SECRET) redirect(`${path(f)}?m=nosms`);
  const code = String(randomInt(100000, 1000000));
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  const { data: id } = await admin().rpc("otp_create", { p_token: String(f.get("token")), p_phone: `+91${digits}`, p_hash: hash(code), p_ip: hash(ip) });
  if (!id) redirect(`${path(f)}?m=limit`);
  console.log(`[OTP TEST MODE] +91${digits}: ${code}`);
  (await cookies()).set("otp", id, opts);
  redirect(`${path(f)}?step=code`);
}
export async function checkCode(f: FormData) {
  const id = (await cookies()).get("otp")?.value;
  const { data: ok } = await admin().rpc("otp_verify", { p_id: id, p_hash: hash(String(f.get("code"))) });
  redirect(`${path(f)}?step=${ok ? "details" : "code&m=code"}`);
}
export async function join(f: FormData) {
  const info = await qrInfo(String(f.get("token")));
  if (!info) redirect(path(f));
  const { data: key, error } = await admin().rpc("register_customer", {
    p_token: String(f.get("token")), p_otp: (await cookies()).get("otp")?.value, p_name: String(f.get("name")),
    p_email: String(f.get("email")), p_dob: String(f.get("dob")), p_consent: f.get("consent") === "on", p_wording: wording(info.b.name) });
  if (error || !key) redirect(`${path(f)}?step=details&m=details`);
  (await cookies()).delete("otp");
  redirect(`/my/${key}`);
}
export async function preferences(f: FormData) {
  const key = String(f.get("key")), db = admin();
  let error;
  if (f.get("do") === "withdraw") ({ error } = await db.rpc("withdraw_consent", { p_key: key }));
  else {
    const { data: c } = await db.from("customers").select("id,business_id").eq("manage_key", key).single();
    error = !c || (await db.from("customer_data_requests").upsert({ customer_id: c.id, business_id: c.business_id }, { onConflict: "customer_id" })).error;
  }
  redirect(`/my/${encodeURIComponent(key)}?m=${error ? "fail" : f.get("do")}`);
}
