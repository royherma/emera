import * as Sentry from '@sentry/cloudflare';

export const isD1Internal = (err: unknown) => /^D1_ERROR: internal error/.test(String((err as Error)?.message));

export const captureError = (err: unknown) =>
  Sentry.captureException(err, isD1Internal(err) ? { fingerprint: ['d1-internal-error'], level: 'warning' } : undefined);

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export async function retryD1<T>(run: () => Promise<T>, tries = 3, wait = sleep): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run();
    } catch (err) {
      if (!isD1Internal(err) || attempt >= tries) throw err;
      await wait(200 * attempt);
    }
  }
}

// Only for jobs that are safe to run again: the next tick picks up whatever a D1 outage left undone.
export async function repeatable<T>(name: string, run: () => Promise<T>, tries = 3, wait = sleep): Promise<T | null> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run();
    } catch (err) {
      if (!isD1Internal(err)) throw err;
      console.error(`[cron] ${name} try ${attempt} of ${tries}`, err);
      if (attempt >= tries) {
        captureError(err);
        return null;
      }
      await wait(1000 * 2 ** (attempt - 1));
    }
  }
}
