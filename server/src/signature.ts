import { createHash } from 'node:crypto';

/**
 * Cloudinary signed upload: sort parameter names, join as name=value with &,
 * append the API secret, and take the SHA-1 hex digest. The secret never leaves the server.
 */
export function cloudinarySignature(params: Record<string, string | number>, apiSecret: string): string {
  const base = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return createHash('sha1').update(base + apiSecret).digest('hex');
}
