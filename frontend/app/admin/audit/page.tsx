import { db } from "@backend/lib/supabase";
export default async function Page() {
  const { data, error } = await (await db()).from("audit_logs").select("id,action,details,created_at,businesses(name)").order("id", { ascending: false }).limit(100);
  return <main><h1>Audit log</h1>{error ? <p role="alert">Could not load the log.</p> : data.length === 0 ? <p>Nothing logged yet.</p> :
    <ul>{data.map(a => <li key={a.id}>{new Date(a.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}: {(a.businesses as unknown as { name: string } | null)?.name} {a.action.replaceAll("_", " ")} {JSON.stringify(a.details)}</li>)}</ul>}</main>;
}
