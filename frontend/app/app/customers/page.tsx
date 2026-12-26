import Link from "next/link";
import { findCustomers, type Filters } from "@backend/lib/customers";
export default async function Page({ searchParams }: { searchParams: Promise<Filters> }) {
  const f = await searchParams, page = Math.max(1, Math.floor(Number(f.page)) || 1);
  const { data, count, error } = await findCustomers(f, (page - 1) * 25, page * 25 - 1);
  const qs = (extra: object) => new URLSearchParams({ q: f.q ?? "", consent: f.consent ?? "", month: f.month ?? "", ...extra }).toString();
  return <main><h1>Customers</h1>
    <form><label>Name or phone<input name="q" defaultValue={f.q} /></label>
      <label>Marketing consent<select name="consent" defaultValue={f.consent}><option value="">All</option><option value="yes">Opted in</option><option value="no">Not opted in</option></select></label>
      <label>Birthday month<select name="month" defaultValue={f.month}><option value="">Any</option>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{new Date(2000, i).toLocaleString("en", { month: "long" })}</option>)}</select></label>
      <button>Apply filters</button></form>
    {error ? <p role="alert">Could not load customers.</p> : <>
      <p className="row">{count} found <a href={`/app/customers/export?${qs({})}`}>Export CSV</a></p>
      <ul>{data.map(c => <li key={c.id} className="row"><Link href={`/app/customers/${c.id}`}>{c.name}</Link><span>{c.phone}</span><span>{c.marketing_consent ? "✅ Opted in" : "Not opted in"}</span></li>)}</ul>
      <p className="row">{page > 1 && <Link href={`?${qs({ page: String(page - 1) })}`}>Previous</Link>}{page * 25 < (count ?? 0) && <Link href={`?${qs({ page: String(page + 1) })}`}>Next</Link>}</p></>}</main>;
}
