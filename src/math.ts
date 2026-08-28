// ============================================================
// EASING
// ============================================================
export function clamp(v: number, a = 0, b = 1): number {
  return Math.max(a, Math.min(b, v));
}

export function easeInOutSine(t: number): number {
  t = clamp(t);
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

export function easeOutCubic(t: number): number {
  t = clamp(t);
  return 1 - (1 - t) ** 3;
}

export function easeOutBack(t: number): number {
  t = clamp(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
}

export function localProgress(global: number, start: number, end: number): number {
  if (global <= start) return 0;
  if (global >= end) return 1;
  return (global - start) / (end - start);
}

// ============================================================
// BÉZIER
// ============================================================
export type Point = [number, number];

export function cubicBezier(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const x = u ** 3 * p0[0] + 3 * u ** 2 * t * p1[0] + 3 * u * t ** 2 * p2[0] + t ** 3 * p3[0];
  const y = u ** 3 * p0[1] + 3 * u ** 2 * t * p1[1] + 3 * u * t ** 2 * p2[1] + t ** 3 * p3[1];
  return [x, y];
}

export function bezierPoints(p0: Point, p1: Point, p2: Point, p3: Point, steps = 100): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= steps; i++) pts.push(cubicBezier(p0, p1, p2, p3, i / steps));
  return pts;
}

export function rotatePoint(x: number, y: number, angleDeg: number): Point {
  const a = (angleDeg * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
}

export function transformPoint(p: Point, center: Point, angleDeg: number): Point {
  const [rx, ry] = rotatePoint(p[0], p[1], angleDeg);
  return [rx + center[0], ry + center[1]];
}

// ============================================================
// SEEDED RNG (replaces Python's random.Random(seed))
// ============================================================
export class SeededRng {
  private s: number;
  constructor(seed: number) { this.s = seed; }
  private next(): number {
    this.s = (this.s * 1664525 + 1013904223) & 0xffffffff;
    return (this.s >>> 0) / 0xffffffff;
  }
  uniform(a: number, b: number): number { return a + this.next() * (b - a); }
  choice<T>(arr: T[]): T { return arr[Math.floor(this.next() * arr.length)]; }
}
