import { notFound } from "next/navigation";
import { db, isSuperAdmin } from "@backend/lib/supabase";
import { logout, setStatus, setGrace } from "@backend/actions/dashboard";
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const supabase = await db();
  if (!(await isSuperAdmin())) notFound();
  const { data, error } = await supabase.from("businesses").select("id,name,status").order("created_at");
  return <main><header><h1>Restaurants</h1><a href="/admin/whatsapp">WhatsApp setup</a><form action={logout}><button>Log out</button></form></header>
    {m && <p role="status">{m === "ok" ? "Status updated." : "Could not update the status."}</p>}
    {error ? <p role="alert">Could not load restaurants.</p> : data.length === 0 ? <p>No restaurants yet.</p> :
    <ul>{data.map(b => <li key={b.id} className="row"><span>{b.name}: {b.status}</span>
      <form action={setStatus} className="row"><input type="hidden" name="id" value={b.id} />
        {["trial", "active", "suspended"].filter(s => s !== b.status).map(s => <button key={s} name="status" value={s}>Set {s}</button>)}
      </form></li>)}</ul>}<h2>Billing</h2><form action={setGrace}><label>Grace period after a failed payment (days)<input name="days" type="number" min="0" max="30" defaultValue={7} required /></label><button>Save grace period</button></form></main>;
}
