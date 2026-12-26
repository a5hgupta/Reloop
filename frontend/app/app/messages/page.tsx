import { db } from "@backend/lib/supabase";
export default async function Page() {
  const { data, error } = await (await db()).from("message_logs").select("id,status,error,created_at,customers(name)").order("created_at", { ascending: false }).limit(50);
  if (error) return <main><p role="alert">Could not load messages.</p></main>;
  return <main><h1>Message history</h1>{data.length === 0 ? <p>No messages yet.</p> : <ul>{data.map(x => <li key={x.id}>
    {(x.customers as unknown as { name: string }).name}: {x.status === "test" ? "test mode, not sent" : x.status}{x.error && ` (${x.error})`}, {new Date(x.created_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</li>)}</ul>}</main>;
}
