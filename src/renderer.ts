import {
  clamp, easeInOutSine, easeOutCubic, easeOutBack, localProgress,
  bezierPoints, transformPoint, SeededRng,
  type Point
} from './math';
import { SOFT_PETAL, POINTED_PETAL, SEPAL } from './shapes';

// ============================================================
// CONFIG  (all coords are turtle-space: X right, Y up, origin = canvas centre)
// ============================================================
const W = 1200;
const H = 860;
const BG = '#10080f';

const STEM_DARK  = '#123d26';
const STEM_LIGHT = '#2f8b50';
const LEAF_DARK  = '#164d2e';
const LEAF_LIGHT = '#3fa768';
const LEAF_VEIN  = '#83cd95';
const SEPAL_DARK  = '#164d2e';
const SEPAL_LIGHT = '#2e8d50';

// ── Turtle's ROSE_CENTER = (0, 160) – kept in turtle coords ──
const ROSE_CENTER: Point = [0, 160];

// ============================================================
// ROSE PLAN
// ============================================================
interface PetalDef {
  center: Point;
  width: number;   // desired width of petal (perpendicular to heading = Y-extent)
  height: number;  // desired length of petal (along heading = X-extent)
  angle: number;
  color: [string, string]; // [fill, outline]
  shape: 'soft' | 'pointed';
  finalExpand: number;
  openBias: number;
}
interface LayerDef { start: number; petals: PetalDef[]; }

const RED_PALETTES: Record<number, [string, string][]> = {
  0: [['#5c0913','#37060c'],['#6d0d18','#42070f'],['#7a111c','#4d0912']],
  1: [['#8b1420','#5e0b15'],['#9c1724','#6b0e19'],['#ad1c29','#79111e']],
  2: [['#bc2330','#861520'],['#ca2a36','#951a25'],['#d5333e','#a3212c']],
  3: [['#df4049','#ae2932'],['#e94e56','#bb323a'],['#f05c63','#c83e45']],
  4: [['#f36c72','#ce474d'],['#f67d82','#d8575d'],['#fa9195','#e1696e']],
};

function buildRosePlan(): LayerDef[] {
  const rng = new SeededRng(91);
  // [count, rx, ry, base_w, base_h, layer, start, shape, finalExpand]
  // base_w = desired petal width  (stretch_wid × natural-Y-size)
  // base_h = desired petal height (stretch_len × natural-X-size)
  const layers: [number,number,number,number,number,number,number,'soft'|'pointed',number][] = [
    [15,158,78,286,188,0,0.47,'pointed',1.18],
    [14,126,62,246,172,1,0.33,'pointed',1.12],
    [13, 92,46,190,138,2,0.20,'soft',   1.05],
    [11, 58,29,142,108,3,0.08,'soft',   1.00],
    [ 9, 30,15, 98, 78,4,0.00,'soft',   1.00],
  ];

  return layers.map(([count,rx,ry,baseW,baseH,layer,start,shapeName,finalExpand]) => {
    const phase = rng.uniform(-7, 7);
    const petals: PetalDef[] = [];
    for (let i = 0; i < count; i++) {
      const a   = 360 * i / count + phase;
      const rad = (a * Math.PI) / 180;
      petals.push({
        center: [
          ROSE_CENTER[0] + Math.cos(rad) * rx + rng.uniform(-4, 4),
          ROSE_CENTER[1] + Math.sin(rad) * ry + rng.uniform(-3, 3),
        ],
        width:       baseW * rng.uniform(0.94, 1.09),
        height:      baseH * rng.uniform(0.94, 1.07),
        angle:       a - 90 + rng.uniform(-7, 7),
        color:       rng.choice(RED_PALETTES[layer]),
        shape:       shapeName,
        finalExpand,
        openBias:    rng.uniform(-0.035, 0.035),
      });
    }
    return { start, petals };
  });
}

const ROSE_PLAN = buildRosePlan();

// ============================================================
// STEM BÉZIER
// ============================================================
const STEM_DARK_PTS  = bezierPoints([-5,-390],[-38,-230],[36,-52],[3,69], 180);
const STEM_LIGHT_PTS = bezierPoints([0,-390],[-30,-230],[43,-52],[10,69], 180);

// ============================================================
// RENDERER
// ============================================================
export class FlowerRenderer {
  private ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    canvas.width  = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D not available');
    this.ctx = ctx;
  }

  // ── turtle (X right, Y up, centred) → canvas (X right, Y down, top-left) ──
  private tx(p: Point): Point {
    return [p[0] + W / 2, H / 2 - p[1]];
  }

  // ──────────────────────────────────────────────────────────
  // stampShape
  //
  //  stretchLen : scale along the shape's local X axis  (= turtle stretch_len)
  //  stretchWid : scale along the shape's local Y axis  (= turtle stretch_wid)
  //  rotateDeg  : canvas rotation = -(turtle heading) because Y is flipped
  //
  // Context is already in canvas-pixel space.
  // ──────────────────────────────────────────────────────────
  private stampShape(
    path: Path2D,
    cx: number, cy: number,
    stretchLen: number, stretchWid: number,
    rotateDeg: number,
    fill: string, stroke: string
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(cx, cy);
    // canvas rotate: positive = clockwise.  turtle heading θ → rotate -θ
    ctx.rotate((rotateDeg * Math.PI) / 180);
    // Scale local X (length along heading) and local Y (perpendicular width)
    ctx.scale(stretchLen, stretchWid);
    ctx.fillStyle   = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth   = 1;
    ctx.fill(path);
    ctx.stroke(path);
    ctx.restore();
  }

  // ──────────────────────────────────────────────────────────
  // stampPetal  – mirrors Python's stamp_petal() exactly
  // ──────────────────────────────────────────────────────────
  private stampPetal(petal: PetalDef, openness: number): void {
    if (openness <= 0) return;
    openness = clamp(openness + petal.openBias);

    const smoothP = easeInOutSine(openness);
    const openP   = Math.min(easeOutBack(openness), 1.075);

    const [fx, fy] = petal.center;
    const radialP  = smoothP * (0.92 + 0.08 * openP);
    const cx_t     = ROSE_CENTER[0] + (fx - ROSE_CENTER[0]) * radialP;
    const cy_t     = ROSE_CENTER[1] + (fy - ROSE_CENTER[1]) * radialP;

    const bloomScale = 1.0 + (petal.finalExpand - 1.0) * smoothP;
    // width  = perpendicular to heading (stretch_wid in turtle)
    // height = along heading           (stretch_len in turtle)
    const w = petal.width  * (0.075 + 0.925 * openP) * bloomScale;
    const h = petal.height * (0.18  + 0.82  * smoothP) * bloomScale;

    // interpolate_angle: normalise then scale
    let finalAngle = ((petal.angle + 180) % 360) - 180;
    const angle = finalAngle * Math.min(openP, 1.06);

    const [fill, outline] = petal.color;
    const isPointed = petal.shape === 'pointed';

    // Natural X-extent (base to tip) and Y-extent of each shape polygon:
    //   petal_pointed : X ≈ 124  (72 - (-52))   Y ≈ 98  (±49)
    //   petal_soft    : X ≈ 105  (55 - (-50))   Y ≈ 116 (±58)
    const naturalX = isPointed ? 124 : 105;
    const naturalY = isPointed ? 98  : 116;

    // stretch_len = desired length / natural X-extent → scales local X axis
    const stretchLen = Math.max(0.05, h / naturalX);
    // stretch_wid = desired width / natural Y-extent → scales local Y axis
    const stretchWid = Math.max(0.05, w / naturalY);

    const [canX, canY] = this.tx([cx_t, cy_t]);
    const shape = isPointed ? POINTED_PETAL : SOFT_PETAL;

    // turtle: setheading(angle + 90)  →  canvas rotation = -(angle + 90)
    this.stampShape(shape, canX, canY, stretchLen, stretchWid, -(angle + 90), fill, outline);
  }

  // ──────────────────────────────────────────────────────────
  // stampSepal – mirrors Python's stamp_sepal()
  //
  //  Python: shapesize(stretch_wid=0.26+0.28*p, stretch_len=0.22+0.55*p)
  //  Natural sepal Y ≈ 42 (±24/18), natural X ≈ 105 (55-(-50))
  // ──────────────────────────────────────────────────────────
  private stampSepal(angleDeg: number, progress: number): void {
    if (progress <= 0) return;
    const p = easeOutCubic(progress);
    // Python: base_center = (ROSE_CENTER[0], ROSE_CENTER[1] - 87)
    const bc: Point = [ROSE_CENTER[0], ROSE_CENTER[1] - 87];
    const [cx, cy] = this.tx(bc);

    const stretchLen = 0.22 + 0.55 * p; // scales local X (along heading)
    const stretchWid = 0.26 + 0.28 * p; // scales local Y (perpendicular)

    // turtle: setheading(angleDeg)  →  canvas rotation = -angleDeg
    this.stampShape(SEPAL, cx, cy, stretchLen, stretchWid, -angleDeg, SEPAL_LIGHT, SEPAL_DARK);
  }

  // ──────────────────────────────────────────────────────────
  // Leaf drawing – unchanged (uses tx() correctly for bezier curves)
  // ──────────────────────────────────────────────────────────
  private drawFilledLeaf(
    center: Point, width: number, height: number, angleDeg: number, progress: number
  ): void {
    if (progress <= 0) return;
    const ctx = this.ctx;

    const p = Math.min(easeOutBack(progress), 1.05);
    const w = width  * (0.10 + 0.90 * p);
    const h = height * (0.15 + 0.85 * easeOutCubic(progress));

    const base: Point = [-w * 0.48, 0];
    const tip:  Point = [ w * 0.52, 0];
    const uc1: Point = [-w * 0.08,  h * 0.78];
    const uc2: Point = [ w * 0.35,  h * 0.60];
    const lc1: Point = [ w * 0.35, -h * 0.55];
    const lc2: Point = [-w * 0.10, -h * 0.43];

    const upper = bezierPoints(base, uc1, uc2, tip, 20);
    const lower = bezierPoints(tip,  lc1, lc2, base, 20);
    const allPts = [...upper, ...lower.slice(1)];

    ctx.save();
    ctx.strokeStyle = LEAF_DARK;
    ctx.fillStyle   = LEAF_LIGHT;
    ctx.lineWidth   = 1.5;
    ctx.beginPath();
    const [bx, by] = this.tx(transformPoint(allPts[0], center, angleDeg));
    ctx.moveTo(bx, by);
    for (const pt of allPts.slice(1)) {
      const [x, y] = this.tx(transformPoint(pt, center, angleDeg));
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // midrib vein
    ctx.beginPath();
    ctx.strokeStyle = LEAF_VEIN;
    ctx.lineWidth   = 1;
    const [vx0, vy0] = this.tx(transformPoint(base, center, angleDeg));
    const [vx1, vy1] = this.tx(transformPoint([w * 0.38, 0], center, angleDeg));
    ctx.moveTo(vx0, vy0);
    ctx.lineTo(vx1, vy1);
    ctx.stroke();
    ctx.restore();
  }

  private drawBezierLine(pts: Point[], color: string, lineWidth: number): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth   = lineWidth;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';
    const [sx, sy] = this.tx(pts[0]);
    ctx.moveTo(sx, sy);
    for (const p of pts.slice(1)) {
      const [x, y] = this.tx(p);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // ============================================================
  // PUBLIC draw(stemP, leafP, bloomP)  all in [0, 1]
  // ============================================================
  draw(stemP: number, leafP: number, bloomP: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);

    this.drawStem(stemP);
    this.drawLeaves(leafP);
    this.drawBloom(bloomP);
  }

  // ── STEM ──
  private drawStem(stemP: number): void {
    const count = Math.floor(stemP * (STEM_DARK_PTS.length - 1));
    if (count < 1) return;
    this.drawBezierLine(STEM_DARK_PTS.slice(0,  count + 1), STEM_DARK,  15);
    this.drawBezierLine(STEM_LIGHT_PTS.slice(0, count + 1), STEM_LIGHT,  5);
  }

  // ── LEAVES ──
  private drawLeaves(leafP: number): void {
    this.drawFilledLeaf([-28, -195], 122, 43, 168, localProgress(leafP, 0.00, 0.67));
    this.drawFilledLeaf([ 20, -105], 108, 39,  15, localProgress(leafP, 0.25, 1.00));
  }

  // ── BLOOM ──
  private drawBloom(p: number): void {
    if (p <= 0) return;

    // calyx (sepals)
    const calyxP = localProgress(p, 0.00, 0.21);
    for (const h of [35, 62, 90, 118, 145]) this.stampSepal(h, calyxP);

    // petals: outer layers drawn first (appear behind inner layers)
    for (const layer of ROSE_PLAN) {
      const lp = localProgress(p, layer.start, 1.0);
      for (const petal of layer.petals) this.stampPetal(petal, lp);
    }

    // centre bud
    const centerP = easeOutCubic(localProgress(p, 0.00, 0.40));
    if (centerP > 0) {
      const palette: [string,string][] = [
        ['#ffb1b5','#dd6c73'],
        ['#ff9da2','#d65a62'],
        ['#ff888f','#cc4750'],
      ];
      for (let i = 0; i < 9; i++) {
        const a   = i * 40 + 8;
        const rad = (a * Math.PI) / 180;
        const r   = 12 * centerP;
        const mini: PetalDef = {
          center:      [ROSE_CENTER[0] + Math.cos(rad) * r, ROSE_CENTER[1] + Math.sin(rad) * r * 0.58],
          width:       46,
          height:      48,
          angle:       a - 90,
          color:       palette[i % palette.length],
          shape:       'soft',
          finalExpand: 1.0,
          openBias:    0,
        };
        this.stampPetal(mini, centerP);
      }
    }

    if (p >= 1.0) this.drawFinalDetails();
  }

  private drawFinalDetails(): void {
    const ctx = this.ctx;
    const rng = new SeededRng(12);
    ctx.save();
    ctx.strokeStyle = '#8d1b27';
    ctx.lineWidth   = 1;
    for (let i = 0; i < 10; i++) {
      const angle  = i * 36 + rng.uniform(-4, 4);
      const rad    = (angle * Math.PI) / 180;
      const startR = rng.uniform(22, 38);
      const endR   = rng.uniform(62, 92);
      const p0: Point = [ROSE_CENTER[0] + Math.cos(rad)*startR, ROSE_CENTER[1] + Math.sin(rad)*startR*0.50];
      const p3: Point = [ROSE_CENTER[0] + Math.cos(rad)*endR,   ROSE_CENTER[1] + Math.sin(rad)*endR  *0.50];
      const tangent = angle + 25;
      const tr = (tangent * Math.PI) / 180;
      const p1: Point = [p0[0] + Math.cos(tr)*20, p0[1] + Math.sin(tr)*12];
      const p2: Point = [p3[0] - Math.cos(tr)*18, p3[1] - Math.sin(tr)*10];
      const pts = bezierPoints(p0, p1, p2, p3, 14);
      ctx.beginPath();
      const [sx, sy] = this.tx(pts[0]);
      ctx.moveTo(sx, sy);
      for (const pt of pts.slice(1)) { const [x,y]=this.tx(pt); ctx.lineTo(x,y); }
      ctx.stroke();
    }
    ctx.restore();
  }
}
