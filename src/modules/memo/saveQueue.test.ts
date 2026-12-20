import { describe, expect, it } from 'vitest';
import { LatestSaveQueue } from './saveQueue';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('LatestSaveQueue', () => {
  it('writes newer content after an in-flight save finishes', async () => {
    const firstWrite = deferred();
    const saved: string[] = [];
    const queue = new LatestSaveQueue(async (body: string) => {
      saved.push(body);
      if (body === 'older content') await firstWrite.promise;
    });

    queue.enqueue('older content');
    const firstFlush = queue.flush();
    expect(saved).toEqual(['older content']);

    queue.enqueue('latest content');
    const secondFlush = queue.flush();
    firstWrite.resolve();
    await Promise.all([firstFlush, secondFlush]);

    expect(saved).toEqual(['older content', 'latest content']);
  });

  it('does not write queued content after cancellation completes', async () => {
    const firstWrite = deferred();
    const saved: string[] = [];
    const queue = new LatestSaveQueue(async (body: string) => {
      saved.push(body);
      if (body === 'in flight') await firstWrite.promise;
    });

    queue.enqueue('in flight');
    const flushing = queue.flush();
    queue.enqueue('pending');
    const cancelling = queue.cancelAndWait();
    firstWrite.resolve();
    await Promise.all([flushing, cancelling]);

    expect(saved).toEqual(['in flight']);
  });
});
