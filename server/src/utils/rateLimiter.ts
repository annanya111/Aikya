interface Bucket {
  timestamps: number[];
}

export class SocketRateLimiter {
  private buckets = new Map<string, Bucket>();

  allow(key: string, maxEvents: number, windowMs: number, now = Date.now()): boolean {
    const cutoff = now - windowMs;
    const bucket = this.buckets.get(key) ?? { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);
    if (bucket.timestamps.length >= maxEvents) {
      this.buckets.set(key, bucket);
      return false;
    }
    bucket.timestamps.push(now);
    this.buckets.set(key, bucket);
    return true;
  }

  clearPrefix(prefix: string): void {
    for (const key of this.buckets.keys()) {
      if (key.startsWith(prefix)) {
        this.buckets.delete(key);
      }
    }
  }
}
