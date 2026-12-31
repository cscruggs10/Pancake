import assert from "node:assert/strict";
import test from "node:test";
import { SHARE_GATE_COPY, shareAllowed } from "./share-gate";

test("the share warning names minors and outside AI apps", () => {
  assert.match(SHARE_GATE_COPY, /minors/);
  assert.match(SHARE_GATE_COPY, /ChatGPT/);
  assert.match(SHARE_GATE_COPY, /Claude/);
  assert.match(SHARE_GATE_COPY, /Grok/);
  assert.match(SHARE_GATE_COPY, /trust/);
});

test("a share stays blocked until this use is confirmed", () => {
  assert.equal(shareAllowed(false), false);
  assert.equal(shareAllowed(true), true);
});
