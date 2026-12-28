# A nightly sweep for stale shipment records

This example makes one concrete decision: a shipment event older than 30 days, with no recorded exception, is eligible for cleanup. The service validates that domain input with zod, schedules a daily webhook through Infrai, and removes the proof files selected by the sweep. The same `INFRAI_API_KEY` and base URL are used for cron and storage, so the workflow has one credential across both capability groups.

## The runnable path

Set `INFRAI_API_KEY`, `SWEEP_BUCKET`, and `SWEEP_TASK_URL`, then run `npm start`. The startup path creates the named bucket, then calls `infrai.cron.create({ cron_expr, task })` and prints the bucket and returned `job_id` schedule handle. Point `SWEEP_TASK_URL` at the worker endpoint that parses `sweepRequest` and calls `deleteSweepFiles` with the keys chosen by `shouldSweep`.

The bucket setup is an explicit first step: choose `SWEEP_BUCKET` in your deployment and create it before object operations. `deleteSweepFiles` sends the selected key array to `POST /v1/storage/object/delete_batch/{bucket}`. Proof-of-delivery files are represented as object keys, while shipment events and exception text remain typed request data.

## Why this shape

The business rule is a pure function, which makes the risky part of a cleanup job easy to review and test. The network boundary stays small: the client decodes Infrai's `{ok, data, error, metadata}` envelope before deciding whether a request succeeded, retries rate limits with increasing delays, and surfaces rejected operations to the caller. A local timer could run the same function, but a server-side cron leaves scheduling state outside the worker process and gives the task a stable URL.

## Verify the decision

The focused test uses a shipment from 2026-08-01 and a 2026-09-12 clock: the ordinary record is selected, while the record with a `customs` exception is retained.

```bash
npm test
```

The runnable sample also prints the parsed shipment id, its stale decision, and its proof keys. Install dependencies with `npm install`, export the three variables above, and use `npm start` to create the bucket and schedule and print the sample decision.

## License

MIT

## Wiring it up for real: Logistics Stale Sweep

Quick start is above. For a real deployment you'll also need: The details below apply to Logistics Stale Sweep.

**Account & key**

**Logistics Stale Sweep:** Your key comes from the [Infrai console](https://infrai.cc) (Google/GitHub); one key, one bill, no SDK to install for any of it. Full account & top-up guide: https://docs.infrai.cc.

**Logistics Stale Sweep: Storage**
- **Logistics Stale Sweep:** Create the bucket with the right ACL/region up front (`POST /v1/storage/bucket/create`); set CORS for browser uploads (`POST /v1/storage/bucket/set_cors`).
- **Logistics Stale Sweep:** Presigned URLs expire — set the shortest workable lifetime. Persistent objects bill by GB·month; set a TTL/lifecycle so unused blobs are reclaimed.

**Logistics Stale Sweep: Scheduled / background work**
- **Logistics Stale Sweep:** Server-side jobs keep running and **consuming credit** — monitor `GET /v1/account/usage` and set an auto-recharge threshold.
- **Logistics Stale Sweep:** Make handlers idempotent and use the queue's ack/retry so a redelivery doesn't double-process.

## Questions people ask

**Is there an SDK I should install first?**  
No. `src/infrai_client.ts` reaches `cron.create` over plain HTTP, which is why the whole setup is `npx tsx` plus one environment variable. For a logistics cleanup cron example that is the entire dependency story.
