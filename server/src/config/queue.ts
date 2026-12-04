import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { v4 as uuid } from 'uuid';
import { env } from './env.js';
import { dbStore } from '../models/store.js';
import type { JobDoc } from '../types/models.js';

export type JobHandler = (
  job: JobDoc,
  updateProgress: (progress: number, stage: string) => Promise<void>
) => Promise<Record<string, unknown> | void>;

const handlers = new Map<JobDoc['type'], JobHandler>();
let bullQueue: Queue | null = null;
let useBull = false;

export function registerJobHandler(type: JobDoc['type'], handler: JobHandler): void {
  handlers.set(type, handler);
}

export async function initJobQueue(): Promise<{ mode: 'bullmq' | 'in-process' }> {
  if (!env.redisUrl) {
    console.log('[Queue] REDIS_URL not set. Using in-process async job queue.');
    return { mode: 'in-process' };
  }

  try {
    const connection = new Redis(env.redisUrl, {
      maxRetriesPerRequest: null,
      connectTimeout: 2500,
    });
    await connection.ping();

    bullQueue = new Queue('clipforge-jobs', { connection });
    new Worker(
      'clipforge-jobs',
      async (bullJob) => {
        const jobDoc = bullJob.data as JobDoc;
        await executeJob(jobDoc);
      },
      { connection }
    );
    useBull = true;
    console.log('[Queue] Connected to Redis/BullMQ.');
    return { mode: 'bullmq' };
  } catch (err) {
    console.warn(
      `[Queue] Redis unavailable (${(err as Error).message}). Using in-process async job queue.`
    );
    return { mode: 'in-process' };
  }
}

async function executeJob(jobDoc: JobDoc): Promise<void> {
  const handler = handlers.get(jobDoc.type);
  if (!handler) {
    await dbStore.jobs.updateById(jobDoc._id, {
      status: 'failed',
      error: `No handler registered for job type ${jobDoc.type}`,
    });
    return;
  }

  await dbStore.jobs.updateById(jobDoc._id, {
    status: 'processing',
    progress: 5,
    stage: 'Starting...',
  });

  try {
    const result = await handler(jobDoc, async (progress, stage) => {
      await dbStore.jobs.updateById(jobDoc._id, { progress, stage });
    });

    await dbStore.jobs.updateById(jobDoc._id, {
      status: 'completed',
      progress: 100,
      stage: 'Completed',
      result: result || {},
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Job failed';
    console.error(`[Job ${jobDoc._id}] Failed:`, message);
    await dbStore.jobs.updateById(jobDoc._id, {
      status: 'failed',
      stage: 'Failed',
      error: message,
    });
  }
}

export async function enqueueJob(
  userId: string,
  projectId: string,
  type: JobDoc['type'],
  initialStage = 'Queued',
  payload?: Record<string, unknown>
): Promise<JobDoc> {
  const now = new Date().toISOString();
  const jobDoc: JobDoc = {
    _id: uuid(),
    userId,
    projectId,
    type,
    status: 'queued',
    progress: 0,
    stage: initialStage,
    payload,
    createdAt: now,
    updatedAt: now,
  };

  await dbStore.jobs.create(jobDoc);

  if (useBull && bullQueue) {
    await bullQueue.add(type, jobDoc);
  } else {
    setImmediate(() => {
      void executeJob(jobDoc);
    });
  }

  return jobDoc;
}
