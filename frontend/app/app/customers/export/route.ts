import { findCustomers } from "@backend/lib/customers";
import { db } from "@backend/lib/supabase";
// quote every cell and defuse spreadsheet formulas typed into a name or email
const cell = (v: unknown) => { let s = String(v); if (/^[=\-@\t\r]|^\+(?!\d+$)/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
export async function GET(req: Request) {
  const supabase = await db();
  if (!(await supabase.rpc("my_business_id")).data) return new Response("Not allowed", { status: 403 });
  const f = Object.fromEntries(new URL(req.url).searchParams);
  const rows: unknown[][] = [["Name", "Phone", "Email", "Date of birth", "Marketing consent", "Registered"]];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await findCustomers(f, from, from + 999);
    if (error) return new Response("Export failed", { status: 500 });
    rows.push(...data.map(c => [c.name, c.phone, c.email, c.dob, c.marketing_consent ? "yes" : "no", c.created_at]));
    if (data.length < 1000) break;
  }
  const log = await supabase.rpc("log_export", { p_rows: rows.length - 1 });
  if (log.error) return new Response("Export failed", { status: 500 });
  return new Response(rows.map(r => r.map(cell).join(",")).join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="customers.csv"' } });
}
