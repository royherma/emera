import { describe, expect, it } from 'vitest';
import { makeEnv } from './helpers';
import { repeatable } from '../src/cron';
import { runAutoImports } from '../src/ingest';

const blip = () => new Error('D1_ERROR: internal error; reference = e_test');
const waits: number[] = [];
const wait = async (ms: number) => { waits.push(ms); };

describe('cron jobs and D1 internal errors', () => {
  it('auto-import finishes when the first query hits a D1 internal error', async () => {
    const env = makeEnv();
    let calls = 0;
    const DB = new Proxy(env.DB, {
      get(db, key) {
        if (key === 'prepare') return (sql: string) => { if (++calls === 1) throw blip(); return db.prepare(sql); };
        const v = Reflect.get(db, key);
        return typeof v === 'function' ? v.bind(db) : v;
      },
    });
    const report = await repeatable('auto-import', () => runAutoImports({ ...env, DB }, 'https://internal.emera'), 3, wait);
    expect(Array.isArray(report)).toBe(true);
    expect(calls).toBeGreaterThan(1);
  });

  it('stops after the last try and leaves the rest to the next tick', async () => {
    waits.length = 0;
    let runs = 0;
    expect(await repeatable('job', async () => { runs++; throw blip(); }, 3, wait)).toBeNull();
    expect(runs).toBe(3);
    expect(waits).toEqual([1000, 2000]);
  });

  it('throws any other error at once', async () => {
    let runs = 0;
    await expect(repeatable('job', async () => { runs++; throw new Error('D1_ERROR: no such column: x'); }, 3, wait)).rejects.toThrow('no such column');
    expect(runs).toBe(1);
  });
});
