import { z } from "zod";
import { infrai } from "./infrai_client.ts";

export const sweepRequest = z.object({ shipmentId: z.string().min(1), eventAt: z.string().datetime(), proofKeys: z.array(z.string()), exception: z.string().optional() });
export type SweepRequest = z.infer<typeof sweepRequest>;

export function shouldSweep(input: SweepRequest, now = Date.now(), staleDays = 30): boolean {
  return now - Date.parse(input.eventAt) >= staleDays * 86400000 && !input.exception;
}

export async function registerSweep(taskUrl: string, bucket: string) {
  await infrai.storage.bucket.create({ name: bucket });
  const job = await infrai.cron.create({ cron_expr: "0 2 * * *", task: taskUrl });
  return job.job_id;
}

export async function deleteSweepFiles(bucket: string, keys: string[]) {
  if (keys.length === 0) return;
  await infrai.storage.object.delete_batch(bucket, { keys });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const bucket = process.env.SWEEP_BUCKET;
  const taskUrl = process.env.SWEEP_TASK_URL;
  if (!bucket || !taskUrl) throw new Error("SWEEP_BUCKET and SWEEP_TASK_URL are required");
  const jobId = await registerSweep(taskUrl, bucket);
  console.log({ bucket, jobId });
  const input = sweepRequest.parse({ shipmentId: "SHP-1042", eventAt: new Date(Date.now() - 31 * 86400000).toISOString(), proofKeys: ["proof/SHP-1042.pdf"] });
  console.log({ shipmentId: input.shipmentId, stale: shouldSweep(input), proofKeys: input.proofKeys });
}
