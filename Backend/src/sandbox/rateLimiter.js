export class TokenBucketRateLimiter {
  constructor({ capacity = 10, refillPerSecond = 0.5 } = {}) {
    this.capacity = capacity;
    this.refillPerSecond = refillPerSecond;
    this.buckets = new Map();
  }

  #getBucket(key, now) {
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = {
        tokens: this.capacity,
        lastRefill: now,
      };
      this.buckets.set(key, bucket);
      return bucket;
    }

    const elapsedSeconds = Math.max(0, (now - bucket.lastRefill) / 1000);
    const refilled = elapsedSeconds * this.refillPerSecond;
    bucket.tokens = Math.min(this.capacity, bucket.tokens + refilled);
    bucket.lastRefill = now;
    return bucket;
  }

  consume(key, cost = 1, now = Date.now()) {
    const bucket = this.#getBucket(key, now);

    if (bucket.tokens < cost) {
      const missingTokens = cost - bucket.tokens;
      const retryAfterMs = Math.ceil((missingTokens / this.refillPerSecond) * 1000);

      return {
        allowed: false,
        remainingTokens: Number(bucket.tokens.toFixed(2)),
        retryAfterMs,
      };
    }

    bucket.tokens -= cost;
    return {
      allowed: true,
      remainingTokens: Number(bucket.tokens.toFixed(2)),
      retryAfterMs: 0,
    };
  }

  getStatus(key, now = Date.now()) {
    const bucket = this.#getBucket(key, now);
    return {
      capacity: this.capacity,
      tokens: Number(bucket.tokens.toFixed(2)),
      refillPerSecond: this.refillPerSecond,
    };
  }
}

export const sandboxRateLimiter = new TokenBucketRateLimiter({
  capacity: 12,
  refillPerSecond: 1,
});