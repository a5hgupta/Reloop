import { db, isSuperAdmin } from "@backend/lib/supabase";
import { redirect } from "next/navigation";
import { logout, saveProfile, addBranch, addQr, toggle, erase } from "@backend/actions/dashboard";

function Toggle({ table, id, active }: { table: string; id: string; active: boolean }) {
  return <form action={toggle}><input type="hidden" name="table" value={table} /><input type="hidden" name="id" value={id} />
    <input type="hidden" name="active" value={String(!active)} /><button>{active ? "Disable" : "Enable"}</button></form>;
}
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const supabase = await db();
  const [superAdmin, mine] = await Promise.all([isSuperAdmin(), supabase.rpc("my_business_id")]);
  if (superAdmin) redirect("/admin");
  let id = mine.data;
  if (!id) {
    const { data: { user } } = await supabase.auth.getUser();
    const name = user?.user_metadata.business_name;
    if (name) id = (await supabase.rpc("create_business", { p_name: name })).data
      ?? (await supabase.rpc("my_business_id")).data;
  }
  if (!id) return <main><p role="alert">Could not set up your restaurant. Contact support.</p><form action={logout}><button>Log out</button></form></main>;
  const [b, branches, qrs, requests] = await Promise.all([
    supabase.from("businesses").select("*").eq("id", id).single(),
    supabase.from("business_branches").select("id,name,active").order("created_at"),
    supabase.from("qr_codes").select("id,name,active").order("created_at"),
    supabase.from("customer_data_requests").select("customer_id,customers(name,phone)")]);
  if (b.error || branches.error || qrs.error) return <main><p role="alert">Could not load your data. Refresh to try again.</p></main>;
  const approved = ["trial", "active"].includes(b.data.status);
  return <main><header><h1>{b.data.name}</h1><form action={logout}><button>Log out</button></form></header>
    {m && <p role="status">{m === "ok" ? "Saved." : "Could not save. Check the details and try again."}</p>}
    {requests.error && <p role="alert">Could not load deletion requests.</p>}
    {!!requests.data?.length && <><h2>Deletion requests</h2><ul>{requests.data.map(r => { const c = r.customers as unknown as { name: string; phone: string };
      return <li key={r.customer_id} className="row"><span>{c.name}, {c.phone}</span><form action={erase}><input type="hidden" name="id" value={r.customer_id} /><button>Delete permanently</button></form></li>; })}</ul></>}
    <h2>Profile</h2>
    <form action={saveProfile}>
      <label>Restaurant name<input name="name" defaultValue={b.data.name} required minLength={2} maxLength={120} /></label>
      <label>Brand colour<input name="brand_color" type="color" defaultValue={b.data.brand_color} /></label>
      <label>Welcome heading<input name="welcome_heading" defaultValue={b.data.welcome_heading} maxLength={100} /></label>
      <label>Welcome description<input name="welcome_text" defaultValue={b.data.welcome_text} maxLength={300} /></label>
      <button>Save profile</button>
    </form>
    <h2>Branches</h2>
    <ul>{branches.data.map(x => <li key={x.id} className="row"><span>{x.name}{!x.active && " (disabled)"}</span><Toggle table="business_branches" id={x.id} active={x.active} /></li>)}</ul>
    <form action={addBranch}><label>Branch name<input name="name" required maxLength={80} /></label><button>Add branch</button></form>
    <h2>QR codes</h2>
    {!approved && <p>{b.data.status === "pending" ? "You can create QR codes once your account is approved." : b.data.status === "expired" ? "Your plan has expired. Renew it on the Billing page." : "Your account is suspended. Contact support."}</p>}
    <ul>{qrs.data.map(x => <li key={x.id} className="row"><span>{x.name}{!x.active && " (disabled)"}</span>
      <a href={`/app/qr/${x.id}`} download>Download</a>{x.active && <a href={`/app/qr/${x.id}/poster`}>Poster</a>}<Toggle table="qr_codes" id={x.id} active={x.active} /></li>)}</ul>
    {approved && <form action={addQr}><label>Name, such as Table 1<input name="name" required maxLength={60} /></label>
      <label>Branch<select name="branch_id"><option value="">No branch</option>{branches.data.filter(x => x.active).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <button>Create QR code</button></form>}
  </main>;
}
