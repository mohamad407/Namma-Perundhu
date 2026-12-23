import { describe, expect, it } from 'vitest';
import { withTimeout } from '../../src/lib/timeout';

describe('withTimeout', () => {
  it('resolves with the value when the promise finishes in time', async () => {
    await expect(withTimeout(Promise.resolve(42), 1000)).resolves.toBe(42);
  });

  it('passes through a rejection from the original promise', async () => {
    await expect(withTimeout(Promise.reject(new Error('boom')), 1000)).rejects.toThrow('boom');
  });

  it('rejects when the promise never settles', async () => {
    const never = new Promise<number>(() => undefined);
    await expect(withTimeout(never, 20, 'slow')).rejects.toThrow('slow');
  });
});
