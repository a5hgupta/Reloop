import { Count } from "../../ui";
import { db } from "@backend/lib/supabase";
const when = (d: string) => new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
export default async function Page() {
  const { data, error } = await (await db()).rpc("admin_overview");
  if (error) return <main><p role="alert">Could not load the overview.</p></main>;
  const stale = !data.worker_seen_at || Date.now() - new Date(data.worker_seen_at).getTime() > 40 * 60_000;
  return <main><h1>Platform overview</h1>
    <p role={stale ? "alert" : undefined}>{stale ? "⚠️ The background worker has not reported recently." : "Background worker is running."} {data.worker_seen_at && `Last seen ${when(data.worker_seen_at)}.`}</p>
    <ul className="stats">{Object.entries(data.metrics).map(([k, v]) => <li key={k}><strong><Count value={Number(v)} /></strong><span>{k}</span></li>)}</ul>
    <h2>Recent failed messages</h2>{data.failures.length === 0 ? <p>None.</p> : <ul>{data.failures.map((f: { id: string; name: string; error: string; updated_at: string }) => <li key={f.id}>{f.name}: {f.error}, {when(f.updated_at)}</li>)}</ul>}</main>;
}
