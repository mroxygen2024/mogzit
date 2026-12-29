import { Queue, type ConnectionOptions, type DefaultJobOptions } from 'bullmq';

/** Bounded retries with backoff; failed jobs are kept for dead-letter review (SRS 3.2). */
export const defaultJobOptions: DefaultJobOptions = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 2_000 },
  removeOnComplete: 1_000,
  removeOnFail: false,
};

export const createQueue = (name: string, connection: ConnectionOptions) =>
  new Queue(name, { connection, defaultJobOptions });
