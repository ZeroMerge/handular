import { FastifyRequest, FastifyReply } from 'fastify';

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();
const MAX_BUCKETS = 5000;

function cleanupBuckets(now: number) {
  if (buckets.size <= MAX_BUCKETS) return;
  for (const [key, val] of buckets.entries()) {
    if (now > val.resetAt) buckets.delete(key);
  }
}

export function createRateLimiter(
  bucketPrefix: string,
  maxRequests: number,
  windowMs: number
) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const now = Date.now();
    cleanupBuckets(now);

    const ip = request.ip || 'unknown';
    const key = `${bucketPrefix}:${ip}`;
    const existing = buckets.get(key);

    if (!existing || now > existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return;
    }

    if (existing.count >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      reply.header('Retry-After', String(retryAfterSec));
      return reply.status(429).send({
        error: `Too many requests. Please try again in ${retryAfterSec} seconds.`,
      });
    }

    existing.count += 1;
  };
}

export const rateLimitOtpSend = createRateLimiter('otp_send', 6, 15 * 60 * 1000);
export const rateLimitOtpVerify = createRateLimiter('otp_verify', 12, 15 * 60 * 1000);
export const rateLimitAuthPw = createRateLimiter('auth_pw', 15, 15 * 60 * 1000);
