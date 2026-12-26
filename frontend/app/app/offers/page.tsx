import { db } from "@backend/lib/supabase";
import { saveOffer } from "@backend/actions/dashboard";
type Offer = { kind: string; percent: number; min_bill: number; max_discount: number | null; valid_days: number };
function Fields({ kind, o, percent }: { kind: string; o?: Offer; percent: number }) {
  return <form action={saveOffer}><input type="hidden" name="kind" value={kind} />
    <label>Discount %<input name="percent" type="number" step="0.5" min="0.5" max="100" required defaultValue={o?.percent ?? percent} /></label>
    <label>Minimum bill (₹)<input name="min_bill" type="number" min="0" required defaultValue={o?.min_bill ?? 0} /></label>
    <label>Maximum discount (₹, optional)<input name="max_discount" type="number" min="1" defaultValue={o?.max_discount ?? ""} /></label>
    <label>Valid for (days)<input name="valid_days" type="number" min="1" max="365" required defaultValue={o?.valid_days ?? 30} /></label>
    <button>Save {kind} offer</button></form>;
}
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { data, error } = await (await db()).from("offers").select("*");
  if (error) return <main><p role="alert">Could not load offers.</p></main>;
  const get = (k: string) => (data as Offer[]).find(o => o.kind === k);
  return <main><h1>Offers</h1><p>Changes apply to coupons issued from now on.</p>
    {m && <p role="status">{m === "ok" ? "Saved." : "Could not save. Check the values."}</p>}
    <h2>Registration offer</h2><Fields kind="registration" o={get("registration")} percent={5} />
    <h2>Birthday offer</h2><p>{get("birthday") ? "Birthday offer is on." : "Off until you save it."} Messages also need WhatsApp to be connected.</p>
    <Fields kind="birthday" o={get("birthday")} percent={10} /></main>;
}
