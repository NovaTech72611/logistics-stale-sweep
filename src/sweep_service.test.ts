import test from "node:test";
import assert from "node:assert/strict";
import { shouldSweep } from "./sweep_service.ts";

test("stale shipment without an exception is selected", () => {
  const now = Date.parse("2026-09-12T00:00:00.000Z");
  assert.equal(shouldSweep({ shipmentId: "SHP-1", eventAt: "2026-08-01T00:00:00.000Z", proofKeys: [] }, now), true);
  assert.equal(shouldSweep({ shipmentId: "SHP-2", eventAt: "2026-08-01T00:00:00.000Z", proofKeys: [], exception: "customs" }, now), false);
});
