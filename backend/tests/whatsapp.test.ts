import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { encrypt, decrypt, validSignature, sendTemplate } from "../lib/whatsapp";
process.env.MESSAGING_KEY = randomBytes(32).toString("base64");
const send = () => sendTemplate("1", "t", "+919876543210", "n", "en", ["a"]);
const reply = (status: number, body: object) => { globalThis.fetch = async () => new Response(JSON.stringify(body), { status }); };
test("token encryption round trip", () => assert.equal(decrypt(encrypt("secret")), "secret"));
test("webhook signature", () => {
  const good = "sha256=" + createHmac("sha256", "s").update("{}").digest("hex");
  assert.ok(validSignature("{}", good, "s")); assert.ok(!validSignature("{ }", good, "s")); assert.ok(!validSignature("{}", null, "s"));
});
test("send outcomes", async () => {
  reply(200, { messages: [{ id: "w1" }] }); assert.deepEqual(await send(), { status: "sent", id: "w1" });
  reply(429, {}); assert.equal((await send()).status, "retry");
  reply(400, { error: { message: "bad" } }); assert.equal((await send()).status, "failed");
  reply(200, {}); assert.equal((await send()).status, "failed");
  globalThis.fetch = async () => { throw new Error("timeout"); }; assert.equal((await send()).status, "failed");
});
