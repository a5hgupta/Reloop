import { db } from "@backend/lib/supabase";
export type Filters = { q?: string; consent?: string; month?: string; page?: string };
export async function findCustomers(f: Filters, from: number, to: number) {
  let query = (await db()).from("customers").select("id,name,phone,email,dob,marketing_consent,created_at", { count: "exact" })
    .order("created_at", { ascending: false }).order("id").range(from, to);
  const q = (f.q ?? "").replace(/[^\p{L}\p{N} ]/gu, "").trim(); // keep filter syntax out
  if (q) query = query.or(`name.ilike.%${q}%,phone.ilike.%${q}%`);
  if (f.consent === "yes" || f.consent === "no") query = query.eq("marketing_consent", f.consent === "yes");
  if (Number(f.month) >= 1 && Number(f.month) <= 12) query = query.eq("birth_month", Number(f.month));
  return query;
}
