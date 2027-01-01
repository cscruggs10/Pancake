import assert from "node:assert/strict";
import { createHmac } from "crypto";
import test from "node:test";
import { FALLBACK_REPLY, postSignedWebhook, shouldSendFallback, signPayload, webhookSignatureHeader } from "./support-contract";
import { upscaleAllowed } from "./upscale";

test("webhook signature is HMAC-SHA256 of the raw body", () => {
  const raw = JSON.stringify({ thread_id: "t1", message: { body: "the clip is short" } });
  const expected = createHmac("sha256", "secret").update(raw).digest("hex");
  assert.equal(signPayload("secret", raw), expected);
});

test("fallback waits two minutes and only follows a user message", () => {
  const user = { id: "m1", sender: "user" as const, body: "wrong score", createdAt: "2026-12-14T20:00:00.000Z" };
  const justAfter = new Date("2026-12-14T20:01:00.000Z").getTime();
  const later = new Date("2026-12-14T20:02:05.000Z").getTime();
  assert.equal(shouldSendFallback([user], justAfter), false);
  assert.equal(shouldSendFallback([user], later), true);
  assert.equal(
    shouldSendFallback([user, { id: "m2", sender: "pancake", body: "On it", createdAt: "2026-12-14T20:03:00.000Z" }], later),
    false,
  );
  assert.equal(shouldSendFallback([{ ...user, body: FALLBACK_REPLY }], later), false);
});

test("webhook signature header is t and v1 over timestamp dot body", () => {
  const raw = JSON.stringify({ thread_id: "t1", message: { body: "the clip is short" } });
  const header = webhookSignatureHeader("secret", raw, 1_704_067_200);
  const expected = createHmac("sha256", "secret").update(`1704067200.${raw}`).digest("hex");
  assert.equal(header, `t=1704067200,v1=${expected}`);
});

test("signed webhook retries then succeeds", async () => {
  const calls: string[] = [];
  const stamped: string[] = [];
  let tries = 0;
  const payload = {
    thread_id: "t1",
    message: { id: "m1", body: "help", created_at: "2026-12-14T20:00:00.000Z", sender: "user" as const },
    user: { id: "u1", name: "Alex" },
    context: { game: null, play: null, clip: null, recentJobErrors: [] },
  };
  const raw = JSON.stringify(payload);
  const result = await postSignedWebhook(
    "https://example.test/hook",
    "secret",
    payload,
    async (_url, init) => {
      tries += 1;
      const headers = init.headers as Record<string, string>;
      calls.push(String(headers["X-Pancake-Signature"]));
      stamped.push(String(headers["X-Pancake-Webhook-Signature"]));
      assert.equal(init.body, raw);
      if (tries < 3) return { ok: false, status: 500 };
      return { ok: true, status: 200 };
    },
    async () => undefined,
    () => 1_704_067_200,
  );
  assert.equal(result.ok, true);
  assert.equal(result.attempts, 3);
  assert.equal(calls[0], calls[2]);
  assert.equal(calls[0]?.length, 64);
  assert.equal(stamped[0], webhookSignatureHeader("secret", raw, 1_704_067_200));
  assert.equal(stamped[2], stamped[0]);
});

test("HD upscale stays off until the plan and the flag both allow it", () => {
  assert.equal(upscaleAllowed("premium", "false"), false);
  assert.equal(upscaleAllowed("free", "true"), false);
  assert.equal(upscaleAllowed("plus", "true"), true);
  assert.equal(upscaleAllowed("premium", "true"), true);
});
