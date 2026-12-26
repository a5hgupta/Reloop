import { createClient } from "@supabase/supabase-js";
// server only: the service role bypasses RLS, so call narrow functions and filter by key
export const admin = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
export const wording = (name: string) =>
  `I agree to receive promotional messages, birthday wishes and special offers from ${name} via WhatsApp. I understand that I can withdraw my consent at any time.`;
export async function qrInfo(token: string) {
  const db = admin();
  const { data: q } = await db.rpc("live_qr", { p_token: token });
  if (!q?.id) return null;
  const { data: b } = await db.from("businesses").select("name,slug,brand_color,welcome_heading,welcome_text").eq("id", q.business_id).single();
  return b ? { qr: q as { id: string; business_id: string }, b } : null;
}
