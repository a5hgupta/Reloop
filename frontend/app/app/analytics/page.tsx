import { Columns } from "../../charts";
import { Count } from "../../ui";
import Link from "next/link";
import { db } from "@backend/lib/supabase";
const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
function Bars({ rows }: { rows: { label: string; n: number }[] }) {
  const max = Math.max(...rows.map(r => r.n), 1);
  return rows.length === 0 ? <p>No registrations in this period.</p> : <ul>{rows.map(r => <li key={r.label} className="bar"><span>{r.label}</span><i style={{ width: `${(r.n / max) * 100}%` }} /><span>{r.n}</span></li>)}</ul>;
}
export default async function Page({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const q = await searchParams, today = day(new Date()), ago = (n: number) => day(new Date(Date.now() - n * 86400_000));
  const valid = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined);
  const from = valid(q.from) ?? ago(29), to = valid(q.to) ?? today;
  const supabase = await db();
  const [{ data, error }, months] = await Promise.all([supabase.rpc("analytics", { p_from: from, p_to: to }), supabase.rpc("birthday_months")]);
  const rows = (months.data ?? []) as { month: number; total: number; opted: number }[];
  const chart = (k: "total" | "opted") => <Columns rows={rows.map(r => ({ label: new Date(2000, r.month - 1).toLocaleString("en", { month: "short" }), n: r[k] }))} />;
  const pct = (a: number, b: number) => `${b ? Math.round((a / b) * 100) : 0}%`;
  return <main><h1>Analytics</h1>
    <p className="row">{[["Today", today], ["Last 7 days", ago(6)], ["Last 30 days", ago(29)], ["This month", `${today.slice(0, 8)}01`]].map(([l, f]) => <Link key={l} href={`?from=${f}&to=${today}`}>{l}</Link>)}</p>
    <form><label>From<input type="date" name="from" defaultValue={from} /></label><label>To<input type="date" name="to" defaultValue={to} /></label><button>Show</button></form>
    {error ? <p role="alert">Could not load analytics.</p> : <>
      <ul className="stats">{Object.entries(data).filter(([k]) => k !== "daily" && k !== "sources").map(([k, v]) => <li key={k}><strong><Count value={Number(v)} /></strong><span>{k}</span></li>)}</ul>
      <p className="row"><span>Opt-in rate: <strong>{pct(data["Opted in to marketing"], data["Total customers"])}</strong></span><span>Coupons redeemed per 100 issued, this period: <strong>{data["Coupons issued"] ? Math.round((data["Coupons redeemed"] / data["Coupons issued"]) * 100) : 0}</strong></span></p>
      <h2>Customer birthdays by month</h2>{months.error ? <p role="alert">Could not load birthdays.</p> : <>{chart("total")}<h2>Birthdays you can message</h2>{chart("opted")}</>}
      <h2>Registrations by day</h2><Bars rows={data.daily.map((d: { day: string; n: number }) => ({ label: d.day, n: d.n }))} />
      <h2>Registrations by QR code</h2><Bars rows={data.sources.map((d: { name: string; n: number }) => ({ label: d.name, n: d.n }))} /></>}</main>;
}
