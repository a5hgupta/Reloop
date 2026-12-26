import { db } from "@backend/lib/supabase";
import { openTicket } from "@backend/actions/dashboard";
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { data, error } = await (await db()).from("support_tickets").select("*").order("created_at", { ascending: false });
  return <main><h1>Support</h1>{m && <p role="status">{m === "ok" ? "Request sent." : "Could not send. Add a little more detail."}</p>}
    <form action={openTicket}><label>Subject<input name="subject" required minLength={3} maxLength={120} /></label>
      <label>What happened?<input name="message" required minLength={3} maxLength={2000} /></label><button>Send request</button></form>
    <h2>Your requests</h2>{error ? <p role="alert">Could not load requests.</p> : data.length === 0 ? <p>No requests yet.</p> :
      <ul>{data.map(t => <li key={t.id}><strong>{t.subject}</strong> ({t.status.replace("_", " ")})<br />{t.message}{t.reply && <><br />Reply: {t.reply}</>}</li>)}</ul>}</main>;
}
