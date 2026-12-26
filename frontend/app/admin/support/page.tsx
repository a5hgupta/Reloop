import { db } from "@backend/lib/supabase";
import { answerTicket } from "@backend/actions/dashboard";
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { data, error } = await (await db()).from("support_tickets").select("*,businesses(name)").order("created_at", { ascending: false }).limit(50);
  if (error) return <main><p role="alert">Could not load tickets.</p></main>;
  return <main><h1>Support</h1>{m && <p role="status">{m === "ok" ? "Saved." : "Could not save."}</p>}
    {data.length === 0 && <p>No tickets.</p>}
    {data.map(t => <section key={t.id}><h2>{(t.businesses as { name: string }).name}: {t.subject}</h2><p>{t.message}</p>
      <form action={answerTicket}><input type="hidden" name="id" value={t.id} />
        <label>Reply<input name="reply" defaultValue={t.reply ?? ""} maxLength={2000} /></label>
        <label>Status<select name="status" defaultValue={t.status}><option value="open">Open</option><option value="in_progress">In progress</option><option value="closed">Closed</option></select></label>
        <button>Save reply</button></form></section>)}</main>;
}
