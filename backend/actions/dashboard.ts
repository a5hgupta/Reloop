"use server";
import { plans, razorpay } from "@backend/lib/billing";
import { admin } from "@backend/lib/admin";
import { encrypt } from "@backend/lib/whatsapp";
import { redirect } from "next/navigation";
import { db } from "@backend/lib/supabase";

export async function login(form: FormData) {
  const supabase = await db();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email")), password: String(form.get("password")) });
  if (error) redirect("/login?m=bad");
  const { data: isAdmin } = await supabase.rpc("is_super_admin");
  redirect(isAdmin ? "/admin" : "/app");
}
export async function logout() {
  await (await db()).auth.signOut();
  redirect("/login");
}
export async function forgot(form: FormData) {
  await (await db()).auth.resetPasswordForEmail(String(form.get("email")), {
    redirectTo: `${process.env.APP_URL}/auth/confirm` });
  redirect("/forgot-password?sent=1"); // same answer whether or not the account exists
}
export async function reset(form: FormData) {
  const password = String(form.get("password"));
  if (password.length < 10) redirect("/reset-password?m=short");
  const { error } = await (await db()).auth.updateUser({ password });
  redirect(error ? "/reset-password?m=fail" : "/login?m=reset");
}

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
function done(error: unknown, path = "/app"): never { redirect(`${path}?m=${error ? "fail" : "ok"}`); }
async function mine() {
  const supabase = await db();
  const { data: id } = await supabase.rpc("my_business_id");
  if (!id) redirect("/login");
  return { supabase, id: id as string };
}
export async function register(f: FormData) {
  const name = text(f, "name"), password = String(f.get("password"));
  if (name.length < 2 || name.length > 120 || password.length < 10) redirect("/register?m=invalid");
  const { error } = await (await db()).auth.signUp({ email: text(f, "email"), password,
    options: { data: { business_name: name }, emailRedirectTo: `${process.env.APP_URL}/auth/confirm?next=/app` } });
  redirect(`/register?m=${error ? "fail" : "sent"}`);
}
export async function saveProfile(f: FormData) {
  const { supabase, id } = await mine();
  const { error } = await supabase.from("businesses").update({ name: text(f, "name"), brand_color: text(f, "brand_color"),
    welcome_heading: text(f, "welcome_heading"), welcome_text: text(f, "welcome_text") }).eq("id", id).select("id").single();
  done(error);
}
export async function addBranch(f: FormData) {
  const { supabase, id } = await mine();
  done((await supabase.from("business_branches").insert({ business_id: id, name: text(f, "name") })).error);
}
export async function addQr(f: FormData) {
  const { supabase, id } = await mine();
  done((await supabase.from("qr_codes").insert({ business_id: id, name: text(f, "name"), branch_id: text(f, "branch_id") || null })).error);
}
export async function toggle(f: FormData) {
  const { supabase } = await mine();
  const table = text(f, "table") === "qr_codes" ? "qr_codes" : "business_branches";
  done((await supabase.from(table).update({ active: text(f, "active") === "true" }).eq("id", text(f, "id")).select("id").single()).error);
}
export async function setStatus(f: FormData) {
  const { error } = await (await db()).rpc("set_business_status", { p_id: text(f, "id"), p_status: text(f, "status") });
  done(error, "/admin");
}
export async function erase(f: FormData) {
  const { supabase } = await mine();
  done((await supabase.rpc("erase_customer", { p_id: text(f, "id") })).error);
}
export async function saveOffer(f: FormData) {
  const { supabase, id } = await mine();
  const { error } = await supabase.from("offers").upsert({ business_id: id, kind: text(f, "kind") === "birthday" ? "birthday" : "registration", percent: Number(f.get("percent")),
    min_bill: Number(f.get("min_bill")), max_discount: text(f, "max_discount") ? Number(f.get("max_discount")) : null, valid_days: Number(f.get("valid_days")) });
  done(error, "/app/offers");
}
export async function redeem(f: FormData) {
  const { supabase } = await mine();
  const code = text(f, "code");
  const { data, error } = await supabase.rpc("redeem_coupon", { p_code: code, p_bill: Number(f.get("bill")), p_branch: text(f, "branch_id") || null });
  redirect(`/app/redeem?code=${encodeURIComponent(code)}&${error || data === null ? "m=fail" : `off=${data}`}`);
}
export async function saveWhatsapp(f: FormData) {
  if (!(await (await db()).rpc("is_super_admin")).data) redirect("/login");
  const { error } = await admin().from("messaging_accounts").upsert({ business_id: text(f, "id"), phone_number_id: text(f, "number"),
    token_enc: encrypt(text(f, "token")), birthday_template: text(f, "template"), language: text(f, "language") });
  done(error, "/admin/whatsapp");
}
export async function saveCampaign(f: FormData) {
  const { supabase, id } = await mine();
  const row = { name: text(f, "name"), template_name: text(f, "template_name"), language: text(f, "language"), percent: Number(f.get("percent")),
    min_bill: Number(f.get("min_bill")), max_discount: text(f, "max_discount") ? Number(f.get("max_discount")) : null, valid_days: Number(f.get("valid_days")) };
  const cid = text(f, "id");
  const { data, error } = cid ? await supabase.from("campaigns").update(row).eq("id", cid).select("id").single()
    : await supabase.from("campaigns").insert({ ...row, business_id: id }).select("id").single();
  redirect(error || !data ? `/app/campaigns?m=fail` : `/app/campaigns/${data.id}?m=ok`);
}
export async function scheduleCampaign(f: FormData) {
  const { supabase } = await mine();
  const id = text(f, "id"), at = text(f, "at"); // entered in India time
  const { data, error } = await supabase.rpc("schedule_campaign", { p_id: id, p_at: at ? `${at}:00+05:30` : new Date().toISOString() });
  done(error || !data, `/app/campaigns/${encodeURIComponent(id)}`);
}
export async function stopCampaign(f: FormData) {
  const { supabase } = await mine();
  const id = text(f, "id");
  done((await supabase.rpc("stop_campaign", { p_id: id })).error, `/app/campaigns/${encodeURIComponent(id)}`);
}
export async function subscribe(f: FormData) {
  const { supabase, id } = await mine();
  const plan = text(f, "plan") === "yearly" ? "yearly" : "monthly";
  const open = await supabase.from("subscriptions").select("short_url,status,plan").in("status", ["created", "active", "past_due"]).maybeSingle();
  if (open.error) done(true, "/app/billing");
  if (open.data) redirect(open.data.status === "created" && open.data.plan === plan ? open.data.short_url : "/app/billing?m=open");
  const planId = process.env[plans[plan].env];
  const sub = planId ? await razorpay("subscriptions", { plan_id: planId, total_count: plans[plan].cycles, notes: { business_id: id } }) : null;
  if (!sub?.id || !sub.short_url) done(true, "/app/billing");
  const { error } = await admin().from("subscriptions").insert({ business_id: id, rzp_id: sub.id, plan, short_url: sub.short_url });
  if (error) done(true, "/app/billing");
  redirect(sub.short_url);
}
export async function cancelSubscription() {
  const { supabase, id } = await mine();
  const { data: s } = await supabase.from("subscriptions").select("rzp_id,status").in("status", ["created", "active", "past_due"]).maybeSingle();
  const res = s && await razorpay(`subscriptions/${s.rzp_id}/cancel`, { cancel_at_cycle_end: s.status === "active" ? 1 : 0 });
  if (!res) done(true, "/app/billing");
  const { error } = await admin().from("subscriptions").update(s!.status === "created" ? { status: "cancelled" } : { cancel_requested: true }).eq("rzp_id", s!.rzp_id).eq("business_id", id);
  done(error, "/app/billing");
}
export async function setGrace(f: FormData) {
  done((await (await db()).rpc("set_grace_days", { p: Number(f.get("days")) })).error, "/admin");
}
export async function openTicket(f: FormData) {
  const { supabase, id } = await mine();
  done((await supabase.from("support_tickets").insert({ business_id: id, subject: text(f, "subject"), message: text(f, "message") })).error, "/app/support");
}
export async function answerTicket(f: FormData) {
  done((await (await db()).rpc("answer_ticket", { p_id: text(f, "id"), p_status: text(f, "status"), p_reply: text(f, "reply") })).error, "/admin/support");
}
export async function setLimits(f: FormData) {
  done((await (await db()).rpc("set_limits", { p_id: text(f, "id"), p_sms: Number(f.get("sms")), p_meta: Number(f.get("meta")) })).error, "/admin/finance");
}
