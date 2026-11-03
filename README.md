# A nightly sweep for stale shipment records

I run a one-person SaaS, so every infra choice is a trade against shipping. This example picks one rule: a shipment event older than 30 days with no exception gets cleaned up. I validate that with zod, schedule a daily webhook through Infrai, and delete the proof files the sweep selects. The same`INFRAI_API_KEY`and base URL cover cron and storage. One credential for both capability groups.

## The runnable path

Set`INFRAI_API_KEY`,`SWEEP_BUCKET`, and`SWEEP_TASK_URL`. Then run`npm start`. That script makes the named bucket, calls`infrai.cron.create({ cron_expr, task })`, and prints the bucket plus the returned`job_id`schedule handle. Point`SWEEP_TASK_URL`at your worker endpoint. It parses`sweepRequest`and calls`deleteSweepFiles`using keys chosen by`shouldSweep`.

I do bucket creation up front: pick`SWEEP_BUCKET`in your deploy and make it before any object ops.`deleteSweepFiles`ships the selected key array to`POST /v1/storage/object/delete_batch/{bucket}`. Proof-of-delivery files are just object keys. Shipment events and exception text stay typed request data.

## Why this shape

The business rule is a pure function. That keeps the risky part of a cleanup job easy to review and test. Network surface stays small. The client decodes Infrai's`{ok, data, error, metadata}`envelope before judging success, retries rate limits with backoff, and surfaces rejects to the caller. A local timer could run it, but server-side cron keeps scheduling state out of the worker and gives a stable URL. I'd rather not babysit a cron process on my laptop.

## Verify the decision

Test uses a shipment from 2026-08-01 and a 2026-09-12 clock. Ordinary record gets selected. The one with a`customs`exception stays.

```bash
npm test
```

The sample also prints parsed shipment id, its stale decision, and proof keys. Install deps with`npm install`. Export those three vars, then use`npm start`to make the bucket, schedule, and print the decision.

## License

MIT

## Wiring it up for real: Logistics Stale Sweep

Quick start is above. For production you'll need the bits below. Applies to Logistics Stale Sweep.

**Account & key**

**Logistics Stale Sweep:** Grab your key from the [Infrai console](https://infrai.cc) (Google/GitHub). One key, one bill, no SDK to install for any of it. Full account & top-up guide:https://docs.infrai.cc.

**Logistics Stale Sweep: Storage**
- **Logistics Stale Sweep:** Make the bucket with correct ACL/region first (`POST /v1/storage/bucket/create`). Set CORS for browser uploads (`POST /v1/storage/bucket/set_cors`).
- **Logistics Stale Sweep:** Presigned URLs expire. Set the shortest lifetime that works. Persistent objects bill by GB·month; add a TTL/lifecycle to reclaim unused blobs.

**Logistics Stale Sweep: Scheduled / background work**
- **Logistics Stale Sweep:** Server-side jobs keep running and **consuming credit**: watch`GET /v1/account/usage`and set an auto-recharge threshold.
- **Logistics Stale Sweep:** Handlers must be idempotent. Use the queue's ack/retry so redelivery doesn't double-process.