import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
const key = () => Buffer.from(process.env.MESSAGING_KEY!, "base64"); // 32 bytes
export function encrypt(text: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
export function decrypt(value: string) {
  const b = Buffer.from(value, "base64"), d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}
export function validSignature(raw: string, header: string | null, secret: string) {
  const want = Buffer.from("sha256=" + createHmac("sha256", secret).update(raw).digest("hex")), got = Buffer.from(header ?? "");
  return got.length === want.length && timingSafeEqual(got, want);
}
export type Result = { status: "sent"; id: string } | { status: "failed"; error: string } | { status: "retry" };
export async function sendTemplate(numberId: string, token: string, to: string, name: string, language: string, params: string[]): Promise<Result> {
  try {
    const res = await fetch(`${process.env.WHATSAPP_API_BASE ?? "https://graph.facebook.com"}/${process.env.WHATSAPP_API_VERSION ?? "v26.0"}/${numberId}/messages`, {
      method: "POST", signal: AbortSignal.timeout(20_000),
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: to.replace("+", ""), type: "template",
        template: { name, language: { code: language }, components: [{ type: "body", parameters: params.map(text => ({ type: "text", text })) }] } }) });
    if (res.status === 429) return { status: "retry" }; // rate limited, so nothing was sent
    const data = await res.json().catch(() => null);
    const id = data?.messages?.[0]?.id;
    return res.ok && id ? { status: "sent", id } : { status: "failed", error: `HTTP ${res.status}: ${data?.error?.message ?? "no message id"}`.slice(0, 300) };
  } catch {
    // it may or may not have reached Meta: do not risk a second greeting
    return { status: "failed", error: "Outcome unknown (network error or timeout)" };
  }
}
