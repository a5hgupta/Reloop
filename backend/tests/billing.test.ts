import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { razorpaySignature } from "../lib/billing";
test("Razorpay webhook signature", () => {
  const good = createHmac("sha256", "s").update("{}").digest("hex");
  assert.ok(razorpaySignature("{}", good, "s")); assert.ok(!razorpaySignature("{ }", good, "s")); assert.ok(!razorpaySignature("{}", null, "s"));
});
