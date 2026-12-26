import { Queue, Worker } from "bullmq";
import { createClient } from "@supabase/supabase-js";
import { decrypt, sendTemplate } from "../lib/whatsapp";

const need = (k: string) => { const v = process.env[k]; if (!v) throw new Error(`Missing ${k}`); return v; };
const db = createClient(need("NEXT_PUBLIC_SUPABASE_URL"), need("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
need("MESSAGING_KEY");
const live = process.env.WHATSAPP_MODE === "live";
const connection = { url: need("REDIS_URL"), maxRetriesPerRequest: null };
const queue = new Queue("messages", { connection });

async function tick() {
  const beat = await db.rpc("worker_heartbeat");
  if (beat.error) throw beat.error;
  const lapsed = await db.rpc("expire_subscriptions"); // runs at any hour
  if (lapsed.error) throw lapsed.error;
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(now));
  if (hour < 10 || hour >= 20) return; // message at reasonable hours only
  const run = await db.rpc("run_campaigns");
  if (run.error) throw run.error;
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
  const made = await db.rpc("queue_birthdays", { p_day: day });
  if (made.error) throw made.error;
  const { data, error } = await db.from("message_logs").select("id").eq("status", "queued").order("created_at").limit(500);
  if (error) throw error;
  // one Redis round trip instead of one per message
  await queue.addBulk(data.map(m => ({ name: "send", data: { id: m.id }, opts: { jobId: m.id, attempts: 5, backoff: { type: "exponential", delay: 60_000 }, removeOnComplete: true, removeOnFail: true } })));
}
async function send(id: string) {
  const { data: m, error } = await db.rpc("claim_message", { p_id: id });
  if (error) throw error;
  if (!m) return;
  const save = async (values: object) => { const r = await db.from("message_logs").update(values).eq("id", id); if (r.error) throw r.error; };
  if (!live) return save({ status: "test" }); // nothing is sent, and it is never reported as sent
  const expires = new Date(m.expires).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
  const r = await sendTemplate(m.phone_number_id, decrypt(m.token_enc), m.phone, m.template, m.language, [m.customer, m.restaurant, String(m.percent), m.code, expires]);
  if (r.status === "retry") { await save({ status: "queued" }); throw new Error("rate limited"); }
  await save(r.status === "sent" ? { status: "sent", provider_id: r.id } : { status: "failed", error: r.error });
}
const worker = new Worker("messages", job => job.name === "tick" ? tick() : send(job.data.id), { connection, concurrency: 5 });
worker.on("failed", (job, e) => console.error("job failed", job?.name, job?.id, e.message));
await queue.upsertJobScheduler("tick", { every: 15 * 60_000 }, { name: "tick" });
console.log(`worker running (${live ? "LIVE" : "test"} mode)`);
