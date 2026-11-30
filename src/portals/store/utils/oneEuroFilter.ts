export class OneEuroFilter {
  private minCutoff: number;
  private beta: number;
  private dCutoff: number;
  private xPrev: number | null = null;
  private dxPrev = 0;
  private tPrev: number | null = null;

  constructor(minCutoff = 1.4, beta = 0.03, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  private alpha(cutoff: number, dt: number): number {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }

  private lowPass(prev: number, next: number, a: number): number {
    return a * next + (1 - a) * prev;
  }

  filter(value: number, timestampMs: number): number {
    if (this.xPrev === null || this.tPrev === null) {
      this.xPrev = value;
      this.tPrev = timestampMs;
      return value;
    }

    const dt = Math.max(1 / 120, (timestampMs - this.tPrev) / 1000);
    this.tPrev = timestampMs;

    const dx = (value - this.xPrev) / dt;
    const edx = this.lowPass(this.dxPrev, dx, this.alpha(this.dCutoff, dt));
    this.dxPrev = edx;

    const cutoff = this.minCutoff + this.beta * Math.abs(edx);
    const filtered = this.lowPass(this.xPrev, value, this.alpha(cutoff, dt));
    this.xPrev = filtered;
    return filtered;
  }

  reset() {
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }
}

export class LandmarkSmoother {
  private filters = new Map<string, { x: OneEuroFilter; y: OneEuroFilter }>();

  smooth(key: string, x: number, y: number, timestampMs: number): { x: number; y: number } {
    let pair = this.filters.get(key);
    if (!pair) {
      pair = {
        x: new OneEuroFilter(1.6, 0.04, 1.0),
        y: new OneEuroFilter(1.6, 0.04, 1.0),
      };
      this.filters.set(key, pair);
    }
    return {
      x: pair.x.filter(x, timestampMs),
      y: pair.y.filter(y, timestampMs),
    };
  }

  reset() {
    this.filters.forEach((p) => {
      p.x.reset();
      p.y.reset();
    });
    this.filters.clear();
  }
}
