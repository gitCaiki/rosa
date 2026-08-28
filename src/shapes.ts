import { bezierPoints, Point } from './math';

// ============================================================
// PETAL SHAPES  (mirror of Python make_*_polygon)
// ============================================================

/** Soft rounded petal pointing right along X axis */
export function makeSoftPetalPath(): Path2D {
  const base: Point = [-50, 0];
  const tip: Point  = [55, 0];
  const upper = bezierPoints(base, [-20, 43], [33, 58], tip, 18);
  const lower = bezierPoints(tip, [33, -58], [-20, -43], base, 18);
  const pts = [...upper, ...lower.slice(1)];
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) p.lineTo(x, y);
  p.closePath();
  return p;
}

/** Pointed petal (teardrop) pointing right */
export function makePointedPetalPath(): Path2D {
  const base: Point = [-52, 0];
  const tip: Point  = [72, 0];
  const upper = bezierPoints(base, [-28, 49], [48, 42], tip, 22);
  const lower = bezierPoints(tip, [48, -42], [-28, -49], base, 22);
  const pts = [...upper, ...lower.slice(1)];
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) p.lineTo(x, y);
  p.closePath();
  return p;
}

/** Sepal shape */
export function makeSepalPath(): Path2D {
  const base: Point = [-50, 0];
  const tip: Point  = [55, 0];
  const upper = bezierPoints(base, [-12, 15], [22, 24], tip, 12);
  const lower = bezierPoints(tip, [20, -18], [-14, -13], base, 12);
  const pts = [...upper, ...lower.slice(1)];
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) p.lineTo(x, y);
  p.closePath();
  return p;
}

// Cache shapes so they are only built once
export const SOFT_PETAL   = makeSoftPetalPath();
export const POINTED_PETAL = makePointedPetalPath();
export const SEPAL         = makeSepalPath();
