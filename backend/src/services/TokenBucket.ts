export class TokenBucket {
  private capacity: number;
  private tokens: number;
  private refillRate: number;
  private refillInterval: number;
  private lastRefill: number;
  private timer?: NodeJS.Timeout;

  constructor(maxTps: number, refillIntervalMs: number = 100) {
    this.capacity = maxTps;
    this.tokens = maxTps;
    this.refillRate = Math.floor(maxTps * refillIntervalMs / 1000);
    this.refillInterval = refillIntervalMs;
    this.lastRefill = Date.now();
  }

  start(): void {
    this.timer = setInterval(() => {
      this.refill();
    }, this.refillInterval);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  private refill(): void {
    const now = Date.now();
    const elapsed = now - this.lastRefill;
    const tokensToAdd = Math.floor(this.refillRate * elapsed / this.refillInterval);
    
    if (tokensToAdd > 0) {
      this.tokens = Math.min(this.capacity, this.tokens + tokensToAdd);
      this.lastRefill = now;
    }
  }

  tryConsume(tokens: number = 1): boolean {
    this.refill();
    
    if (this.tokens >= tokens) {
      this.tokens -= tokens;
      return true;
    }
    
    return false;
  }

  waitForTokens(tokens: number = 1): Promise<void> {
    return new Promise((resolve) => {
      const check = () => {
        if (this.tryConsume(tokens)) {
          resolve();
        } else {
          setTimeout(check, 10);
        }
      };
      check();
    });
  }

  getAvailableTokens(): number {
    this.refill();
    return this.tokens;
  }

  updateMaxTps(maxTps: number): void {
    this.capacity = maxTps;
    this.refillRate = Math.floor(maxTps * this.refillInterval / 1000);
  }
}

export default TokenBucket;
