import assert from "node:assert/strict";
import test from "node:test";
import { isStale, phaseLabel, queueWaitLabel, reclaimDecision, workView } from "./job-health";

test("a heartbeat older than four minutes looks stuck", () => {
  const now = Date.parse("2026-12-31T05:00:00Z");
  assert.equal(isStale("2026-12-31T04:56:00Z", now), true);
  assert.equal(isStale("2026-12-31T04:57:00Z", now), false);
});

test("stale jobs requeue until the third claim, then fail", () => {
  assert.equal(reclaimDecision(1), "requeue");
  assert.equal(reclaimDecision(2), "requeue");
  assert.equal(reclaimDecision(3), "fail");
});

test("queue wait and phases stay plain", () => {
  const now = Date.parse("2026-12-31T05:10:00Z");
  assert.equal(queueWaitLabel("2026-12-31T05:09:30Z", now), "Waiting in line · under a minute");
  assert.equal(queueWaitLabel("2026-12-31T05:07:00Z", now), "Waiting in line · 3 min");
  assert.equal(phaseLabel("Pancake is finding set 2, 22-17", "running"), "Finding the play");
  assert.equal(phaseLabel("Cutting clip", "running"), "Cutting");
  assert.equal(phaseLabel("Uploading clip", "running"), "Uploading");
});

test("a quiet running job shows the stuck state and a retry", () => {
  const view = workView({
    jobStatus: "running",
    progress: 40,
    message: "Finding the play",
    createdAt: "2026-12-31T04:40:00Z",
    heartbeatAt: "2026-12-31T04:50:00Z",
    now: Date.parse("2026-12-31T05:00:00Z"),
  });
  assert.equal(view.stuck, true);
  assert.equal(view.canRetry, true);
  assert.equal(view.detail, "Taking longer than usual");
});
