import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { cloudinarySignature } from '../src/signature.js';

describe('cloudinarySignature', () => {
  it('matches the documented Cloudinary algorithm (sorted params, secret appended, SHA-1)', () => {
    const params = { timestamp: 1700000000, folder: 'namma-perundhu', allowed_formats: 'jpg,png,webp' };
    const expected = createHash('sha1')
      .update('allowed_formats=jpg,png,webp&folder=namma-perundhu&timestamp=1700000000' + 'SECRET')
      .digest('hex');
    expect(cloudinarySignature(params, 'SECRET')).toBe(expected);
  });

  it('changes when any parameter or the secret changes', () => {
    const base = cloudinarySignature({ timestamp: 1, folder: 'a' }, 's');
    expect(cloudinarySignature({ timestamp: 2, folder: 'a' }, 's')).not.toBe(base);
    expect(cloudinarySignature({ timestamp: 1, folder: 'b' }, 's')).not.toBe(base);
    expect(cloudinarySignature({ timestamp: 1, folder: 'a' }, 't')).not.toBe(base);
  });
});
