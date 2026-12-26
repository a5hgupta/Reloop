import { notFound } from "next/navigation";
import { db, isSuperAdmin } from "@backend/lib/supabase";
import { saveWhatsapp } from "@backend/actions/dashboard";
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams, supabase = await db();
  if (!(await isSuperAdmin())) notFound();
  const { data } = await supabase.from("businesses").select("id,name").order("name");
  return <main><h1>Connect WhatsApp</h1><p>Template body variables, in order: customer, restaurant, discount %, coupon code, expiry date.</p>
    {m && <p role="status">{m === "ok" ? "Saved." : "Could not save."}</p>}
    <form action={saveWhatsapp}>
      <label>Restaurant<select name="id" required>{data?.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <label>Phone number ID<input name="number" required /></label>
      <label>Access token<input name="token" type="password" required autoComplete="off" /></label>
      <label>Approved birthday template name<input name="template" required /></label>
      <label>Template language code<input name="language" defaultValue="en" required /></label>
      <button>Save connection</button></form></main>;
}
