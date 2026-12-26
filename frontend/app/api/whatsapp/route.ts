import { admin } from "@backend/lib/admin";
import { validSignature } from "@backend/lib/whatsapp";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, token = process.env.WHATSAPP_VERIFY_TOKEN;
  return token && q.get("hub.mode") === "subscribe" && q.get("hub.verify_token") === token
    ? new Response(q.get("hub.challenge")) : new Response("Forbidden", { status: 403 });
}
export async function POST(req: Request) {
  const raw = await req.text(), secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret || !validSignature(raw, req.headers.get("x-hub-signature-256"), secret)) return new Response("Forbidden", { status: 403 });
  const db = admin();
  for (const entry of JSON.parse(raw).entry ?? []) for (const { value } of entry.changes ?? []) {
    const number = value?.metadata?.phone_number_id;
    for (const s of value?.statuses ?? []) {
      const r = await db.rpc("set_message_status", { p_number: number, p_provider: s.id, p_status: s.status, p_error: s.errors?.[0]?.title ?? null });
      if (r.error) return new Response("Retry", { status: 500 });
    }
    for (const m of value?.messages ?? []) if (/^\s*(stop|unsubscribe)\s*$/i.test(m.text?.body ?? "")) {
      const r = await db.rpc("opt_out", { p_number: number, p_phone: `+${m.from}` });
      if (r.error) return new Response("Retry", { status: 500 });
    }
  }
  return new Response("OK");
}
