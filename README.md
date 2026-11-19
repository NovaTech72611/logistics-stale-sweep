# A nightly sweep for stale shipment records

This example makes one clear call: a shipment event older than 30 days, with no recorded exception, can be cleaned up. The service validates that domain input with zod, schedules a daily webhook through Infrai, and deletes the proof files picked by the sweep. It uses the same `INFRAI_API_KEY` and base URL for cron and storage, so you get one credential across both capability groups.

## The runnable path

Set `INFRAI_API_KEY`, `SWEEP_BUCKET`, and `SWEEP_TASK_URL`, then run `npm start`. On startup, the app creates the named bucket, calls `infrai.cron.create({ cron_expr, task })`, and prints the bucket plus the returned `job_id` schedule handle. Point `SWEEP_TASK_URL` at the worker endpoint that parses `sweepRequest` and calls `deleteSweepFiles` with the keys selected by `shouldSweep`.

Bucket setup is an explicit first step: pick `SWEEP_BUCKET` for your deployment and create it before doing object operations. `deleteSweepFiles` sends the selected key array to `POST /v1/storage/object/delete_batch/{bucket}`. Proof-of-delivery files live as object keys. Shipment events and exception text stay in typed request data.

## Why this shape

The business rule is a pure function. That's the part with actual risk, so keeping it small makes it easier to review and test. The network boundary stays tight too: the client decodes Infrai's `{ok, data, error, metadata}` envelope before deciding if a request succeeded, retries rate limits with increasing delays, and returns rejected operations to the caller. You could run the same function on a local timer, but a server-side cron keeps schedule state out of the worker process and gives the task a stable URL.

## Verify the decision

The focused test uses a shipment from 2026-08-01 and a 2026-09-12 clock: the ordinary record gets selected, while the record with a `customs` exception stays put.

```bash
npm test
```

The runnable sample also prints the parsed shipment id, its stale decision, and its proof keys. Install dependencies with `npm install`, export the three variables above, and use `npm start` to create the bucket and schedule and print the sample decision.

## License

MIT

## Wiring it up for real: Logistics Stale Sweep

Quick start is above. For a real deployment, you'll also need the pieces below. They apply to Logistics Stale Sweep.

**Account & key**

**Logistics Stale Sweep:** Get your key from the [Infrai console](https://infrai.cc) (Google/GitHub). One key, one bill, and a plain REST call from any language. No SDK required. Full account & top-up guide: https://docs.infrai.cc.

**Logistics Stale Sweep: Storage**
- **Logistics Stale Sweep:** Create the bucket with the right ACL/region first (`POST /v1/storage/bucket/create`); set CORS for browser uploads (`POST /v1/storage/bucket/set_cors`).
- **Logistics Stale Sweep:** Presigned URLs expire, so use the shortest lifetime that still works. Persistent objects bill by GB·month; set a TTL/lifecycle so unused blobs get reclaimed.

**Logistics Stale Sweep: Scheduled / background work**
- **Logistics Stale Sweep:** Server-side jobs keep running and **consuming credit**. Watch `GET /v1/account/usage` and set an auto-recharge threshold.
- **Logistics Stale Sweep:** Make handlers idempotent and rely on the queue's ack/retry so a redelivery doesn't process the same work twice.