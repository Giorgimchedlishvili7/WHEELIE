import { HELMETS } from './config';
import { supportsChiBattery } from './physics';
import type {
  BikeColors,
  BikeSpec,
  PlacedSticker,
  RiderPose,
  StickerZoneId,
  SuspensionState,
} from './types';

export interface StickerAnchorMap {
  shroud: { x: number; y: number; ang: number };
  front_plate: { x: number; y: number; ang: number };
  rear_fender: { x: number; y: number; ang: number };
  frame: { x: number; y: number; ang: number };
  swingarm: { x: number; y: number; ang: number };
  seat_side: { x: number; y: number; ang: number };
}

export interface RenderBikeParams {
  ctx: CanvasRenderingContext2D;
  bike: BikeSpec;
  wheelAngle: number;
  rearWheelRot: number;
  frontWheelRot: number;
  pose: RiderPose;
  helmetIndex: number;
  normalRider: boolean;
  suspension?: SuspensionState;
  chiBattery?: boolean;
  customColorHex?: string;
  gutsSeat?: boolean;
  seatBaseColorHex?: string;
  seatRibColorHex?: string;
  stickers?: PlacedSticker[];
}

const SLATE_REF = { rearX: 322, rearY: 530, frontX: 770, tireR: 95 };
const CRF_REF = { rearX: 310, rearY: 640, frontX: 1045, tireR: 174 };
const VARG_REF = { rearX: 497, rearY: 590, frontX: 1040, tireR: 131 };
const SURRON_REF = { rearX: 255, rearY: 445, frontX: 835, tireR: 128 };
const EBOX_REF = { rearX: 224, rearY: 448, frontX: 696, tireR: 108 };
const KAWI_REF = { rearX: 280, rearY: 540, frontX: 960, tireR: 138 };
const GOLF_REF = { rearX: 250, rearY: 560, frontX: 720, tireR: 92 };
const MTB_REF = { rearX: 217, rearY: 214, frontX: 473, tireR: 72 };
const BAT_BIKE_REF = { rearX: 270, rearY: 520, frontX: 860, tireR: 138 };
const BATMOBILE_REF = { rearX: 280, rearY: 540, frontX: 920, tireR: 112 };
const CORN_REF = { wb: 190, tireR: 42 };

function shadeHex(hex: string, delta: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp255(((n >> 16) & 255) + delta);
  const g = clamp255(((n >> 8) & 255) + delta);
  const b = clamp255((n & 255) + delta);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function makeColorRamp(hex: string): [string, string, string] {
  return [shadeHex(hex, 36), hex, shadeHex(hex, -44)];
}

function drawChiBatteryPack(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  angle = 0,
): void {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(angle);
  ctx.translate(-w / 2, -h / 2);

  // Small top connector lug peeking above top-left edge (matching photo)
  ctx.fillStyle = '#0a0f18';
  ctx.strokeStyle = '#04070c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(w * 0.14, -h * 0.035, w * 0.24, h * 0.06, 2);
  ctx.fill();
  ctx.stroke();

  // Main obsidian-navy casing with signature gentle downward slope left-to-right at top
  const slope = h * 0.065;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(w, slope);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(0, 0, w, h);
  bodyGrad.addColorStop(0, '#132033');
  bodyGrad.addColorStop(0.55, '#0b1220');
  bodyGrad.addColorStop(1, '#060a13');
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Clip vertical fine 3D-printed/extruded striations inside the casing
  ctx.save();
  ctx.clip();
  const ribStep = Math.max(2.2, w / 22);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = Math.max(0.9, w / 65);
  for (let rx = ribStep * 0.5; rx < w; rx += ribStep) {
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx, h);
    ctx.stroke();
  }
  // Subtle top bevel highlight
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.26)';
  ctx.lineWidth = Math.max(1.5, h * 0.018);
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(w, slope);
  ctx.stroke();
  ctx.restore();

  // Outer silhouette stroke
  ctx.strokeStyle = '#04070c';
  ctx.lineWidth = Math.max(2, w * 0.045);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(w, slope);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.stroke();

  // Signature Ice-Blue ChiBattery Interlocking Triangle Emblem at bottom-left
  const cx = w * 0.38;
  const cy = h * 0.8;
  const r = Math.min(w * 0.26, h * 0.13);
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 3);
    ctx.fillStyle = '#bae6fd';
    ctx.strokeStyle = '#071324';
    ctx.lineWidth = Math.max(1.2, r * 0.14);
    ctx.beginPath();
    ctx.moveTo(-r * 0.22, -r * 0.95);
    ctx.lineTo(r * 0.18, -r * 0.95);
    ctx.lineTo(r * 0.92, r * 0.34);
    ctx.lineTo(r * 0.52, r * 0.56);
    ctx.lineTo(-r * 0.02, -r * 0.38);
    ctx.lineTo(-r * 0.38, -r * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  ctx.restore();
}

function drawGutsBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale = 1,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Dark gripper backing pill + crisp white outer rim
  ctx.fillStyle = '#09090b';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Signature bold red GUTS racing text
  ctx.font = 'italic 900 12px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText('GUTS', 0, 0.5);
  ctx.fillStyle = '#dc2626';
  ctx.fillText('GUTS', 0, 0.5);
  ctx.restore();
}

function drawStyledSeat(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  ribSpec: {
    startX: number;
    endX: number;
    topY: (x: number) => number;
    botY: (x: number) => number;
    skew?: number;
    ribWidth?: number;
  },
  gutsBadge: { x: number; y: number; angle: number; scale?: number },
  opts: {
    defaultRamp: string[];
    stroke?: string;
    lw?: number;
    roundness?: number;
    seatBaseColorHex?: string;
    gutsSeat?: boolean;
    seatRibColorHex?: string;
  },
): void {
  const ramp = opts.seatBaseColorHex ? makeColorRamp(opts.seatBaseColorHex) : opts.defaultRamp;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [px, py] of pts) {
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }

  smoothPoly(
    ctx,
    pts,
    makeGrad(ctx, minX, minY, maxX, maxY, ramp),
    opts.stroke || '#09090b',
    opts.lw ?? 3.2,
    opts.roundness ?? 0.24,
  );

  if (opts.gutsSeat) {
    // 6 crisp GUTS Racing ribbed traction stripes across top contour of seat
    ctx.save();
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    ctx.clip();

    const ribCount = 6;
    const ribColor = opts.seatRibColorHex || '#f8fafc';
    const skew = ribSpec.skew ?? 9;
    const rw = ribSpec.ribWidth ?? Math.max(4, Math.abs(ribSpec.endX - ribSpec.startX) / 26);
    for (let i = 0; i < ribCount; i++) {
      const t = (i + 0.45) / ribCount;
      const rx = ribSpec.startX + (ribSpec.endX - ribSpec.startX) * t;
      const ty = ribSpec.topY(rx) - 4;
      const by = ribSpec.botY(rx);
      ctx.fillStyle = ribColor;
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = Math.max(1.2, rw * 0.22);
      ctx.beginPath();
      ctx.moveTo(rx - rw * 0.5, ty);
      ctx.lineTo(rx + rw * 0.5, ty);
      ctx.lineTo(rx - skew + rw * 0.5, by);
      ctx.lineTo(rx - skew - rw * 0.5, by);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    drawGutsBadge(ctx, gutsBadge.x, gutsBadge.y, gutsBadge.angle, gutsBadge.scale ?? 1);
  }
}

function drawChargingBullOutline(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  color: string,
  flip = false,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(flip ? -scale : scale, scale);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.9;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  // Lowered charging bull head + curved horns + muscled shoulder + rear kick legs + curved whip tail
  ctx.moveTo(18, -2);
  ctx.lineTo(24, -7);
  ctx.moveTo(18, -2);
  ctx.quadraticCurveTo(22, 3, 17, 7);
  ctx.lineTo(9, 7);
  ctx.lineTo(13, 13);
  ctx.moveTo(7, 6);
  ctx.lineTo(1, 13);
  ctx.moveTo(9, 7);
  ctx.quadraticCurveTo(2, 5, -9, 6);
  ctx.lineTo(-15, 13);
  ctx.moveTo(-11, 5);
  ctx.lineTo(-20, 10);
  ctx.moveTo(-15, -1);
  ctx.quadraticCurveTo(-22, -7, -18, -12);
  ctx.moveTo(-15, -1);
  ctx.quadraticCurveTo(-4, -9, 10, -7);
  ctx.quadraticCurveTo(16, -6, 18, -2);
  ctx.stroke();
  ctx.restore();
}

function drawSingleSticker(
  ctx: CanvasRenderingContext2D,
  sticker: PlacedSticker,
  anchor: { x: number; y: number; ang: number },
  coordScale = 1,
): void {
  ctx.save();
  ctx.translate(anchor.x + sticker.offsetX * coordScale, anchor.y + sticker.offsetY * coordScale);
  ctx.rotate(anchor.ang + (sticker.rotation * Math.PI) / 180);
  const s = sticker.size * coordScale;
  ctx.scale(s, s);

  const tint = sticker.tintHex || '#f1f5f9';
  const drawGlitterFill = (drawShape: () => void) => {
    ctx.save();
    drawShape();
    ctx.fillStyle = '#111217';
    ctx.fill();
    if (sticker.glitter) {
      ctx.clip();
      const dots: [number, number, number][] = [
        [-28, -9, 0.8], [-19, 5, 0.65], [-10, -11, 0.9], [-4, 8, 0.7],
        [4, -7, 0.75], [14, 7, 0.85], [22, -9, 0.7], [30, 3, 0.65],
        [-24, 1, 0.6], [-12, 2, 0.75], [8, 1, 0.6], [26, -2, 0.8],
        [-16, -5, 0.55], [18, -5, 0.6], [0, -2, 0.7], [-32, 6, 0.6],
      ];
      for (const [dx, dy, dr] of dots) {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.45)';
        ctx.beginPath();
        ctx.arc(dx, dy, dr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    drawShape();
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  };

  if (sticker.designId === 'blue_edition') {
    const chamferBar = () => {
      ctx.beginPath();
      ctx.moveTo(-36, -10);
      ctx.lineTo(-26, -15);
      ctx.lineTo(30, -15);
      ctx.lineTo(37, -6);
      ctx.lineTo(35, 9);
      ctx.lineTo(25, 15);
      ctx.lineTo(-30, 15);
      ctx.lineTo(-37, 6);
      ctx.closePath();
    };
    drawGlitterFill(chamferBar);

    ctx.fillStyle = tint;
    ctx.font = '800 5.5px Outfit, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MXW', -30, -7);

    ctx.font = '700 4.5px Outfit, sans-serif';
    ctx.fillText('THE', -31, 0);
    ctx.strokeStyle = tint;
    ctx.lineWidth = 1.05;
    ctx.font = '900 11px Outfit, sans-serif';
    ctx.strokeText('BLUE', -22, 6);
    ctx.font = '700 4.8px Outfit, sans-serif';
    ctx.fillText('EDITION', -22, 12.2);

    drawChargingBullOutline(ctx, 18, 1, 0.68, tint, true);
  } else if (sticker.designId === 'twin_bulls') {
    const pill = () => {
      ctx.beginPath();
      ctx.roundRect(-36, -14, 72, 28, 9);
    };
    drawGlitterFill(pill);
    drawChargingBullOutline(ctx, -16, 1, 0.65, tint, false);
    drawChargingBullOutline(ctx, 16, 1, 0.65, tint, true);
    ctx.fillStyle = tint;
    ctx.font = '900 5.5px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MXW', 0, -6.5);
  } else if (sticker.designId === 'ext_edition') {
    const bar = () => {
      ctx.beginPath();
      ctx.moveTo(-32, -12);
      ctx.lineTo(34, -12);
      ctx.lineTo(29, 12);
      ctx.lineTo(-34, 12);
      ctx.closePath();
    };
    drawGlitterFill(bar);
    ctx.fillStyle = tint;
    ctx.font = 'italic 900 15px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EXT', 0, 1);
  } else if (sticker.designId === 'guts_decal') {
    ctx.save();
    ctx.fillStyle = '#09090b';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 29, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'italic 900 15px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText('GUTS', 0, 1);
    ctx.fillStyle = tint === '#f1f5f9' ? '#dc2626' : tint;
    ctx.fillText('GUTS', 0, 1);
    ctx.restore();
  } else if (sticker.designId === 'bat_emblem') {
    ctx.fillStyle = '#09090b';
    ctx.strokeStyle = tint;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 29, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(4, -12);
    ctx.lineTo(6, -5);
    ctx.quadraticCurveTo(15, -10, 22, -4);
    ctx.quadraticCurveTo(16, 2, 10, 5);
    ctx.quadraticCurveTo(5, 3, 0, 10);
    ctx.quadraticCurveTo(-5, 3, -10, 5);
    ctx.quadraticCurveTo(-16, 2, -22, -4);
    ctx.quadraticCurveTo(-15, -10, -6, -5);
    ctx.lineTo(-4, -12);
    ctx.closePath();
    ctx.fill();
  } else if (sticker.designId === 'lightning_bolt') {
    drawGlitterFill(() => {
      ctx.beginPath();
      ctx.roundRect(-24, -15, 48, 30, 8);
    });
    ctx.fillStyle = tint;
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(4, -12);
    ctx.lineTo(-9, 1);
    ctx.lineTo(-1, 1);
    ctx.lineTo(-5, 12);
    ctx.lineTo(10, -1);
    ctx.lineTo(2, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (sticker.designId === 'star_crown') {
    drawGlitterFill(() => {
      ctx.beginPath();
      ctx.roundRect(-24, -14, 48, 28, 8);
    });
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(-14, 8);
    ctx.lineTo(-16, -6);
    ctx.lineTo(-6, 1);
    ctx.lineTo(0, -10);
    ctx.lineTo(6, 1);
    ctx.lineTo(16, -6);
    ctx.lineTo(14, 8);
    ctx.closePath();
    ctx.fill();
  } else if (sticker.designId === 'number_67') {
    drawGlitterFill(() => {
      ctx.beginPath();
      ctx.roundRect(-24, -14, 48, 28, 7);
    });
    ctx.fillStyle = tint;
    ctx.font = 'italic 900 18px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('67', 0, 1);
  }

  ctx.restore();
}

function drawBikeStickers(
  ctx: CanvasRenderingContext2D,
  stickers: PlacedSticker[] | undefined,
  anchors: StickerAnchorMap,
  coordScale = 1,
): void {
  if (!stickers || stickers.length === 0) return;
  for (const st of stickers) {
    const anchor = anchors[st.zone as StickerZoneId] || anchors.shroud;
    drawSingleSticker(ctx, st, anchor, coordScale);
  }
}

function makeGrad(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stops: string[],
): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => g.addColorStop(i / Math.max(1, stops.length - 1), c));
  return g;
}

// Smooth rounded polygon so every fairing, shroud, and panel has clean curved corners
function smoothPoly(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  fill: string | CanvasGradient | null,
  stroke: string | null = '#0f172a',
  lw = 3.2,
  roundness = 0.24,
): void {
  const n = pts.length;
  if (n < 3) return;
  const lerp = (a: [number, number], b: [number, number], f: number): [number, number] => [
    a[0] + (b[0] - a[0]) * f,
    a[1] + (b[1] - a[1]) * f,
  ];
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const v = pts[i];
    const prev = pts[(i + n - 1) % n];
    const next = pts[(i + 1) % n];
    const a = lerp(v, prev, roundness);
    const b = lerp(v, next, roundness);
    if (i === 0) ctx.moveTo(a[0], a[1]);
    else ctx.lineTo(a[0], a[1]);
    ctx.quadraticCurveTo(v[0], v[1], b[0], b[1]);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function smoothLimb(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  fill: string | CanvasGradient,
  outline: string | null,
  width: number,
  outlineExtra = 5,
): void {
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (outline) {
    trace();
    ctx.strokeStyle = outline;
    ctx.lineWidth = width + outlineExtra;
    ctx.stroke();
  }
  trace();
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.stroke();
}

function cylinderTube(
  ctx: CanvasRenderingContext2D,
  a: [number, number],
  b: [number, number],
  w: number,
  stops: string[],
  out: string,
  outlineExtra = 5,
): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = out;
  ctx.lineWidth = w + outlineExtra;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
  ctx.strokeStyle = makeGrad(ctx, mx - (nx * w) / 2, my - (ny * w) / 2, mx + (nx * w) / 2, my + (ny * w) / 2, stops);
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}

function drawSpecularHighlight(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  alpha = 0.35,
  width = 3.5,
): void {
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i += 2) {
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
  }
  if (pts.length === 2) ctx.lineTo(pts[1][0], pts[1][1]);
  ctx.stroke();
  ctx.restore();
}

function drawChainAndSprocket(
  ctx: CanvasRenderingContext2D,
  rearX: number,
  rearY: number,
  frontX: number,
  frontY: number,
  rearR: number,
  frontR: number,
  linkColor = '#a1a1aa',
  starSprocket = false,
): void {
  ctx.save();
  // Rear sprocket
  if (starSprocket) {
    ctx.strokeStyle = '#d4d4d8';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(rearX, rearY, rearR - 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(rearX, rearY, rearR, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - 0.35;
      ctx.strokeStyle = '#e4e4e7';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(rearX + Math.cos(a) * 14, rearY + Math.sin(a) * 14);
      ctx.quadraticCurveTo(
        rearX + Math.cos(a + 0.32) * (rearR * 0.58),
        rearY + Math.sin(a + 0.32) * (rearR * 0.58),
        rearX + Math.cos(a + 0.16) * (rearR - 4),
        rearY + Math.sin(a + 0.16) * (rearR - 4),
      );
      ctx.stroke();
    }
    ctx.fillStyle = '#a1a1aa';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(rearX, rearY, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#52525b';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(rearX, rearY, rearR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.arc(rearX, rearY, rearR * 0.56, 0, Math.PI * 2);
    ctx.fill();
  }

  // Top & bottom chain runs
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(rearX, rearY - rearR + 1);
  ctx.lineTo(frontX, frontY - frontR + 1);
  ctx.moveTo(rearX, rearY + rearR - 1);
  ctx.lineTo(frontX, frontY + frontR - 1);
  ctx.stroke();

  ctx.strokeStyle = linkColor;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(rearX, rearY - rearR + 1);
  ctx.lineTo(frontX, frontY - frontR + 1);
  ctx.moveTo(rearX, rearY + rearR - 1);
  ctx.lineTo(frontX, frontY + frontR - 1);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// Clean unified off-road / supermoto wheel with smooth rounded lugs, alloy rim, laced spokes, rotor & anodized hub
function drawCleanMotoWheel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rot: number,
  opts: {
    rimColor: string;
    rimPinColor?: string;
    hubColor: string;
    spokeColor: string;
    rotorRadius?: number;
    knobs?: number;
    hideRotor?: boolean;
    fatTire?: boolean;
    sportStar?: boolean;
    golfWheel?: boolean;
    batCycleWheel?: boolean;
    batmobileWheel?: boolean;
    tireHighlight?: boolean;
    caliper?: { angle: number; color: string };
  },
): void {
  const s = radius / 100;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  ctx.save();
  ctx.rotate(rot);

  // Smooth rounded tire lugs (skipped for supermoto/sport slick, fat pit, or golf cart tires)
  const knobCount =
    opts.fatTire || opts.sportStar || opts.golfWheel || opts.batCycleWheel || opts.batmobileWheel
      ? 0
      : (opts.knobs ?? 30);
  for (let i = 0; i < knobCount; i++) {
    ctx.save();
    ctx.rotate((i / knobCount) * Math.PI * 2);
    const kw = i % 2 === 0 ? 11 : 8.5;
    ctx.fillStyle = '#141418';
    ctx.strokeStyle = '#070709';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-kw / 2, -101, kw, 11, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (opts.batmobileWheel) {
    // Wide stealth matte-black Batmobile performance tire + turbine rim + silver bat center crest
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.arc(0, 0, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#1d1e24';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.arc(0, 0, 82, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#111114';
    ctx.strokeStyle = opts.rimColor;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.strokeStyle = '#27272a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20);
      ctx.lineTo(Math.cos(a + 0.18) * 57, Math.sin(a + 0.18) * 57);
      ctx.stroke();
    }

    // Crisp miniature bat emblem inside center cap
    ctx.fillStyle = '#18181b';
    ctx.strokeStyle = '#a1a1aa';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e4e4e7';
    ctx.beginPath();
    ctx.moveTo(-13, -2);
    ctx.quadraticCurveTo(-8, -8, -3, -3);
    ctx.lineTo(0, -8);
    ctx.lineTo(3, -3);
    ctx.quadraticCurveTo(8, -8, 13, -2);
    ctx.quadraticCurveTo(7, 4, 0, 7);
    ctx.quadraticCurveTo(-7, 4, -13, -2);
    ctx.fill();
  } else if (opts.batCycleWheel) {
    // Chunky sculpted street/monster Batcycle tire with chevron tread grooves & 24K gold turbine spokes
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 38;
    ctx.beginPath();
    ctx.arc(0, 0, 80, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#1a1b20';
    ctx.lineWidth = 27;
    ctx.beginPath();
    ctx.arc(0, 0, 80, 0, Math.PI * 2);
    ctx.stroke();

    // Sculpted chevron tread blocks around perimeter
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 3.2;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 66, Math.sin(a) * 66);
      ctx.lineTo(Math.cos(a + 0.14) * 95, Math.sin(a + 0.14) * 95);
      ctx.stroke();
    }

    ctx.fillStyle = '#0b0b0e';
    ctx.strokeStyle = opts.rimColor;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = opts.spokeColor;
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-3.2, 16);
      ctx.lineTo(-9, 57);
      ctx.lineTo(-2, 57);
      ctx.lineTo(3.5, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (opts.golfWheel) {
    // Wide smooth club-car rubber turf tire
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 38;
    ctx.beginPath();
    ctx.arc(0, 0, 81, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#1d1e24';
    ctx.lineWidth = 27;
    ctx.beginPath();
    ctx.arc(0, 0, 81, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle molded sidewall bead ring
    ctx.strokeStyle = '#2d2e36';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 68, 0, Math.PI * 2);
    ctx.stroke();

    // Machined silver/chrome golf-cart alloy rim lip & dark recessed dish
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = opts.rimColor;
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.arc(0, 0, 57, 0, Math.PI * 2);
    ctx.stroke();

    // 6 sculpted alloy wheel spokes
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = opts.spokeColor;
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-4.5, 14);
      ctx.lineTo(-7.2, 54);
      ctx.lineTo(7.2, 54);
      ctx.lineTo(4.5, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Center hub lug bolts
    ctx.fillStyle = '#71717a';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 12, Math.sin(a) * 12, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (opts.fatTire) {
    // Chunky smooth street pit-bike tire
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 40;
    ctx.beginPath();
    ctx.arc(0, 0, 80, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#1d1d22';
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.arc(0, 0, 80, 0, Math.PI * 2);
    ctx.stroke();

    // Inner bead groove
    ctx.strokeStyle = '#101014';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 64, 0, Math.PI * 2);
    ctx.stroke();

    // Compact dark alloy rim barrel & 6-spoke machined dish
    ctx.strokeStyle = opts.rimColor;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#1c1c21';
    ctx.beginPath();
    ctx.arc(0, 0, 54, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.strokeStyle = opts.spokeColor;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
      ctx.lineTo(Math.cos(a) * 52, Math.sin(a) * 52);
      ctx.stroke();
    }
  } else {
    // Smooth rubber tire body (full slick supermoto sidewall when knobs === 0)
    ctx.strokeStyle = '#0c0c0f';
    ctx.lineWidth = knobCount === 0 ? 28 : 23;
    ctx.beginPath();
    ctx.arc(0, 0, knobCount === 0 ? 86 : 84, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#202026';
    ctx.lineWidth = knobCount === 0 ? 19 : 16;
    ctx.beginPath();
    ctx.arc(0, 0, knobCount === 0 ? 85 : 84, 0, Math.PI * 2);
    ctx.stroke();

    // Inner tire groove
    ctx.strokeStyle = '#121216';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 77, 0, Math.PI * 2);
    ctx.stroke();

    // Alloy rim barrel
    ctx.strokeStyle = opts.rimColor;
    ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.arc(0, 0, 70, 0, Math.PI * 2);
    ctx.stroke();

    if (opts.rimPinColor) {
      ctx.strokeStyle = opts.rimPinColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 73.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Clean laced spokes or 5-spoke machined Kawasaki star spokes
    if (opts.sportStar) {
      ctx.fillStyle = '#0c0c0f';
      ctx.beginPath();
      ctx.arc(0, 0, 66, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.save();
        ctx.rotate(a);
        // Sculpted split-V machined silver star arm
        ctx.fillStyle = '#e4e4e7';
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6.5, 16);
        ctx.lineTo(-14, 42);
        ctx.lineTo(-8, 65);
        ctx.lineTo(-2.2, 65);
        ctx.lineTo(-4.5, 42);
        ctx.lineTo(0, 22);
        ctx.lineTo(4.5, 42);
        ctx.lineTo(2.2, 65);
        ctx.lineTo(8, 65);
        ctx.lineTo(14, 42);
        ctx.lineTo(6.5, 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Central star web recess
        ctx.fillStyle = '#27272a';
        ctx.beginPath();
        ctx.moveTo(-3.2, 34);
        ctx.lineTo(0, 56);
        ctx.lineTo(3.2, 34);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else {
      const spokes = 18;
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2;
        for (const dir of [-1, 1]) {
          const a2 = a + dir * 0.52;
          ctx.strokeStyle = dir > 0 ? opts.spokeColor : 'rgba(63,63,70,0.65)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 19, Math.sin(a) * 19);
          ctx.lineTo(Math.cos(a2) * 66, Math.sin(a2) * 66);
          ctx.stroke();
        }
      }
    }
  }

  // Drilled wave brake rotor
  if (!opts.hideRotor) {
    const rr = opts.rotorRadius ?? 42;
    ctx.strokeStyle = '#d4d4d8';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#71717a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, rr + 5, 0, Math.PI * 2);
    ctx.arc(0, 0, rr - 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#18181b';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Metallic hub
  const hubG = ctx.createRadialGradient(-4, -4, 2, 0, 0, 20);
  hubG.addColorStop(0, '#f4f4f5');
  hubG.addColorStop(0.45, opts.hubColor);
  hubG.addColorStop(1, '#18181b');
  ctx.fillStyle = hubG;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 19.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Axle bolt
  ctx.fillStyle = '#d4d4d8';
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  // Non-rotating brake caliper mounted over rotor
  if (opts.caliper) {
    const rr = opts.rotorRadius ?? 42;
    ctx.save();
    ctx.rotate(opts.caliper.angle);
    smoothPoly(
      ctx,
      [[rr - 11, -13], [rr + 12, -11], [rr + 14, 12], [rr - 10, 14]],
      opts.caliper.color,
      '#09090b',
      2.4,
      0.22,
    );
    ctx.fillStyle = '#d4d4d8';
    ctx.beginPath();
    ctx.arc(rr + 2, -4, 2.5, 0, Math.PI * 2);
    ctx.arc(rr + 2, 5, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Static subtle rim sheen (does not spin)
  if (opts.tireHighlight !== false) {
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 90, -2.4, -1.35);
    ctx.stroke();
  }

  ctx.restore();
}

function handDragTarget(
  hip: [number, number],
  kv: number,
  S: { x: number; y: number },
  w: number,
  wheelAngle: number,
  wheelRadius: number,
) {
  // Reach clearly behind the tail fender toward the asphalt road at all wheelie angles
  const a = Math.min(Math.max(wheelAngle, 0.4), 1.32);
  const wx = -114;
  const wy = wheelRadius - 6;
  const tx = wx * Math.cos(a) - wy * Math.sin(a);
  const ty = wx * Math.sin(a) + wy * Math.cos(a);
  const H = { x: (tx - hip[0]) / kv, y: (ty - hip[1]) / kv };
  let dxTarget = H.x - S.x;
  let dyTarget = H.y - S.y;
  const distTarget = Math.hypot(dxTarget, dyTarget) || 1;
  const maxArmReach = 212;
  if (distTarget > maxArmReach) {
    dxTarget = (dxTarget / distTarget) * maxArmReach;
    dyTarget = (dyTarget / distTarget) * maxArmReach;
  }
  const hx = S.x + dxTarget * w;
  const hy = S.y + dyTarget * w;
  const dx = hx - S.x;
  const dy = hy - S.y;
  const d = Math.hypot(dx, dy) || 1;
  let px = -dy / d;
  let py = dx / d;
  if (px > 0) {
    px = -px;
    py = -py;
  }
  const bulge = Math.max(0, 220 - d) * 0.4 + 22;
  return { x: hx, y: hy, ex: S.x + dx / 2 + px * bulge, ey: S.y + dy / 2 + py * bulge };
}

function footDragTarget(
  hip: [number, number],
  kv: number,
  baseAnkle: { x: number; y: number },
  w: number,
  wheelAngle: number,
  wheelRadius: number,
): { x: number; y: number } {
  const a = Math.min(Math.max(wheelAngle, 0.3), 1.32);
  const wx = -62;
  const wy = wheelRadius - 5;
  const tx = wx * Math.cos(a) - wy * Math.sin(a);
  const ty = wx * Math.sin(a) + wy * Math.cos(a);
  const F = { x: (tx - hip[0]) / kv, y: (ty - hip[1]) / kv };
  const dist = Math.hypot(F.x, F.y) || 1;
  const maxLegReach = 244;
  if (dist > maxLegReach) {
    F.x = (F.x / dist) * maxLegReach;
    F.y = (F.y / dist) * maxLegReach;
  }
  return {
    x: baseAnkle.x + (F.x - baseAnkle.x) * w,
    y: baseAnkle.y + (F.y - baseAnkle.y) * w,
  };
}

function drawBlackRider(
  ctx: CanvasRenderingContext2D,
  hip: [number, number],
  ankle: [number, number],
  grip: [number, number],
  lean: number,
  pose: RiderPose,
  helmetIndex: number,
  wheelAngle: number,
  wheelRadius: number,
): void {
  const seatHip = hip;
  const nextHip: [number, number] = [seatHip[0] + pose.hx, seatHip[1] + pose.hy];
  const lerp2 = (a: [number, number], b: [number, number], t: number): [number, number] => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
  ];
  let nextAnkle: [number, number] = pose.fSeat ? lerp2(ankle, [seatHip[0] - 4, seatHip[1] - 9], pose.fSeat) : ankle;
  if (pose.superman > 0.01) {
    nextAnkle = lerp2(nextAnkle, [nextHip[0] - 88, nextHip[1] + 4], pose.superman);
  }
  const nextLean = lean * (1 - pose.leanW) + pose.leanAbs * pose.leanW + pose.leanAdd;

  const kv = 41 / 131;
  const OUT = '#09090b';
  const SKIN = '#d6a37c';
  const SKIN_BACK = '#b5835f';
  const SLEEVE = '#141417';
  const GLOVE = '#111114';
  const HIP: [number, number] = [655, 350];

  ctx.save();
  ctx.translate(nextHip[0], nextHip[1]);
  ctx.scale(kv, kv);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const A = { x: (nextAnkle[0] - nextHip[0]) / kv, y: (nextAnkle[1] - nextHip[1]) / kv };
  const A_near = pose.foot > 0.03 ? footDragTarget(nextHip, kv, A, pose.foot, wheelAngle, wheelRadius) : A;
  const G = { x: (grip[0] - nextHip[0]) / kv, y: (grip[1] - nextHip[1]) / kv };

  const solveKnee = (footPt: { x: number; y: number }) => {
    const dA = Math.hypot(footPt.x, footPt.y) || 1;
    const T = Math.max(230, dA * 1.06);
    const la = T * 0.42;
    const lb = T * 0.58;
    const ux = footPt.x / dA;
    const uy = footPt.y / dA;
    const along = (la * la - lb * lb + dA * dA) / (2 * dA);
    const hh = Math.sqrt(Math.max(0, la * la - along * along));
    return { x: ux * along + uy * hh, y: uy * along - ux * hh };
  };
  const kneeFar = solveKnee(A);
  const kneeNear = solveKnee(A_near);

  const c = Math.cos(nextLean);
  const sn = Math.sin(nextLean);
  const sx = 86;
  const sy = -114;
  const S = { x: sx * c - sy * sn, y: sx * sn + sy * c };
  const S2 = { x: 30 * c - -102 * sn, y: 30 * sn + -102 * c };

  const pointAlong = (p: { x: number; y: number }, q: { x: number; y: number }, len: number): [number, number] => {
    const dd = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const t = Math.min(1, len / dd);
    return [p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t];
  };
  const drawGlove = (x: number, y: number, ang: number, rx: number, ry: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = GLOVE;
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  const drawArm = (
    shoulder: { x: number; y: number },
    E: { x: number; y: number },
    H: { x: number; y: number },
    hx: number,
    hy: number,
    rx: number,
    ry: number,
    ang: number,
    skinTone: string,
    sleeveLen = 48,
  ) => {
    smoothLimb(ctx, [[shoulder.x, shoulder.y], [E.x, E.y], [H.x, H.y]], skinTone, OUT, 19, 6);
    const sl = pointAlong(shoulder, E, sleeveLen);
    smoothLimb(ctx, [[shoulder.x, shoulder.y], sl], SLEEVE, OUT, 32, 6);
    drawGlove(hx, hy, ang, rx, ry);
  };

  // Far/Hand-Drag Arm rendered behind torso so sleeve & shoulder tuck naturally behind rider
  if (pose.hand > 0.05) {
    const hd = handDragTarget(nextHip, kv, S2, pose.hand, wheelAngle, wheelRadius);
    const E2 = { x: hd.ex, y: hd.ey };
    drawArm(S2, E2, { x: hd.x, y: hd.y }, hd.x, hd.y, 14, 11, Math.atan2(hd.y - hd.ey, hd.x - hd.ex), SKIN_BACK, 54);
  }

  // Far-side grey leg & black shoe silhouette staying planted on peg
  smoothLimb(ctx, [[12, -16], [kneeFar.x + 14, kneeFar.y - 26], [A.x + 8, A.y - 10]], '#6d6f77', OUT, 42, 7);
  ctx.save();
  ctx.translate(A.x + 6, A.y - 8);
  smoothPoly(ctx, [[-28, 4], [8, -10], [28, 12], [22, 34], [-26, 30]], '#121215', OUT, 3, 0.25);
  ctx.restore();

  // Near grey riding pants (extends backward during Foot Drag or Superman)
  smoothLimb(
    ctx,
    [[0, 0], [kneeNear.x, kneeNear.y], [A_near.x, A_near.y]],
    makeGrad(ctx, 0, -40, 80, 180, ['#9a9ca3', '#8b8d94', '#76787f']),
    OUT,
    52,
    8,
  );

  // Clean solid black riding shoe
  ctx.save();
  ctx.translate(A_near.x, A_near.y);
  ctx.rotate(pose.foot * -0.35 + pose.superman * 0.45);
  smoothPoly(ctx, [[-44, 14], [0, -14], [38, 22], [32, 46], [-38, 46]], '#151518', OUT, 3.5, 0.26);
  smoothPoly(ctx, [[-44, -36], [-24, -42], [-18, 26], [-38, 38]], '#1c1c20', OUT, 3, 0.24);
  ctx.restore();

  // Torso & Head
  ctx.save();
  ctx.rotate(nextLean);
  ctx.translate(-HIP[0], -HIP[1]);

  smoothPoly(
    ctx,
    [[696, 192], [748, 184], [780, 220], [788, 268], [750, 326], [684, 344], [634, 326], [644, 266], [668, 224]],
    makeGrad(ctx, 640, 184, 780, 344, ['#202024', '#151518', '#0e0e10']),
    OUT,
    4,
    0.24,
  );
  ctx.fillStyle = '#1c1c20';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(716, 196, 30, 20, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Clean profile face & neck
  smoothPoly(
    ctx,
    [[722, 130], [774, 134], [792, 158], [768, 166], [760, 192], [736, 198], [720, 172]],
    SKIN,
    OUT,
    3.5,
    0.24,
  );
  ctx.fillStyle = '#bf8c66';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(735, 160, 9, 12, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const hm = HELMETS[helmetIndex] || HELMETS[4];
  if (!hm.vent && !hm.color) {
    // Only draw exposed hair when helmet is off
    smoothPoly(
      ctx,
      [[692, 118], [716, 98], [762, 94], [792, 110], [784, 126], [732, 130], [722, 160], [696, 150]],
      '#111114',
      OUT,
      3,
      0.25,
    );
  } else {
    // Subtle dark nape hair under helmet
    smoothPoly(ctx, [[704, 138], [728, 136], [722, 166], [704, 158]], '#111114', OUT, 2.5, 0.25);
  }

  if (hm.vent) {
    // Matte black vented enduro/MTB helmet matching reference screenshot
    smoothPoly(
      ctx,
      [[684, 152], [686, 110], [716, 82], [766, 76], [804, 98], [806, 122], [770, 126], [742, 134], [726, 156], [704, 168]],
      makeGrad(ctx, 684, 76, 806, 168, ['#222226', '#141417', '#0b0b0d']),
      OUT,
      3.5,
      0.26,
    );
    // Sharp short forward visor peak
    smoothPoly(ctx, [[786, 106], [828, 113], [820, 127], [782, 125]], '#141417', OUT, 3.2, 0.22);
    // Angular vent cutouts
    smoothPoly(ctx, [[704, 126], [724, 102], [748, 96], [732, 118]], '#34343c', OUT, 2.4, 0.2);
    smoothPoly(ctx, [[718, 138], [748, 116], [774, 104], [752, 124]], '#34343c', OUT, 2.4, 0.2);
    smoothPoly(ctx, [[746, 128], [772, 112], [790, 112], [768, 126]], '#34343c', OUT, 2.2, 0.2);
    // Chin strap
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(732, 146);
    ctx.lineTo(748, 186);
    ctx.lineTo(762, 192);
    ctx.moveTo(724, 156);
    ctx.lineTo(746, 186);
    ctx.stroke();
  } else if (hm.color) {
    smoothPoly(
      ctx,
      [[688, 150], [690, 112], [716, 88], [766, 84], [798, 104], [800, 134], [776, 146], [744, 146], [730, 176], [706, 172]],
      hm.color,
      OUT,
      3.5,
      0.26,
    );
    smoothPoly(ctx, [[744, 112], [800, 110], [802, 136], [746, 140]], '#0f172a', OUT, 2.5, 0.2);
    if (hm.full) {
      smoothPoly(ctx, [[742, 146], [792, 146], [784, 196], [750, 200]], hm.color, OUT, 3.5, 0.24);
    }
    if (hm.stripe) {
      ctx.strokeStyle = hm.stripe;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(710, 94);
      ctx.quadraticCurveTo(750, 80, 790, 100);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Near Arm holding handlebar
  const handTarget = { x: G.x - 9, y: G.y + 3 };
  const glovePos = G;
  const dx = handTarget.x - S.x;
  const dy = handTarget.y - S.y;
  const d = Math.hypot(dx, dy) || 1;
  const total = Math.max(164, d * 1.12);
  const half = total / 2;
  const px = -dy / d;
  const py = dx / d;
  const eh = Math.sqrt(Math.max(0, half * half - (d / 2) * (d / 2)));
  const E = { x: S.x + dx / 2 + px * eh, y: S.y + dy / 2 + py * eh };
  drawArm(S, E, handTarget, glovePos.x, glovePos.y, 13, 11, Math.atan2(glovePos.y - E.y, glovePos.x - E.x), SKIN, 46);

  ctx.restore();
}

function drawCornRider(
  ctx: CanvasRenderingContext2D,
  hip: [number, number],
  ankle: [number, number],
  grip: [number, number],
  lean: number,
  pose: RiderPose,
  helmetIndex: number,
  wheelAngle: number,
  wheelRadius: number,
): void {
  const seatHip = hip;
  const nextHip: [number, number] = [seatHip[0] + pose.hx, seatHip[1] + pose.hy];
  const lerp2 = (a: [number, number], b: [number, number], t: number): [number, number] => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
  ];
  let nextAnkle: [number, number] = pose.fSeat ? lerp2(ankle, [seatHip[0] - 4, seatHip[1] - 9], pose.fSeat) : ankle;
  if (pose.superman > 0.01) {
    nextAnkle = lerp2(nextAnkle, [nextHip[0] - 88, nextHip[1] + 4], pose.superman);
  }
  const nextLean = lean * (1 - pose.leanW) + pose.leanAbs * pose.leanW + pose.leanAdd;

  const kv = 41 / 131;
  const INK = '#22217a';
  const YEL = '#f7dc52';
  const GRN = '#43a047';

  ctx.save();
  ctx.translate(nextHip[0], nextHip[1]);
  ctx.scale(kv, kv);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const A = { x: (nextAnkle[0] - nextHip[0]) / kv, y: (nextAnkle[1] - nextHip[1]) / kv };
  const A_near = pose.foot > 0.03 ? footDragTarget(nextHip, kv, A, pose.foot, wheelAngle, wheelRadius) : A;
  const G = { x: (grip[0] - nextHip[0]) / kv, y: (grip[1] - nextHip[1]) / kv };

  const dA = Math.hypot(A_near.x, A_near.y) || 1;
  const T = Math.max(230, dA * 1.06);
  const la = T * 0.42;
  const lb = T * 0.58;
  const ux = A_near.x / dA;
  const uy = A_near.y / dA;
  const along = (la * la - lb * lb + dA * dA) / (2 * dA);
  const hh = Math.sqrt(Math.max(0, la * la - along * along));
  const knee = { x: ux * along + uy * hh, y: uy * along - ux * hh };
  smoothLimb(ctx, [[0, 0], [knee.x, knee.y], [A_near.x, A_near.y]], YEL, INK, 34, 8);

  ctx.save();
  ctx.translate(A_near.x, A_near.y);
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(8, 6, 40, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.rotate(nextLean);
  const cx = 8;
  const cy = -128;
  const rx = 84;
  const ry = 142;
  const body = () => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  };
  ctx.save();
  body();
  ctx.clip();
  ctx.fillStyle = makeGrad(ctx, cx - rx, cy, cx + rx, cy, ['#fde047', '#f6d84a', '#eab308']);
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
  ctx.strokeStyle = 'rgba(34,33,122,0.55)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let x = cx - rx + 14; x < cx + rx; x += 22) {
    ctx.moveTo(x, cy - ry);
    ctx.lineTo(x, cy + ry);
  }
  for (let y = cy - ry + 18; y < cy + ry; y += 22) {
    ctx.moveTo(cx - rx, y);
    ctx.lineTo(cx + rx, y);
  }
  ctx.stroke();
  ctx.fillStyle = GRN;
  ctx.beginPath();
  ctx.moveTo(cx - rx - 10, 30);
  ctx.lineTo(cx - rx - 10, -52);
  for (let x = cx - rx - 10, i = 0; x < cx + rx + 12; x += 19, i++) {
    ctx.lineTo(x + 9, i % 2 ? -52 : -86);
  }
  ctx.lineTo(cx + rx + 10, 30);
  ctx.closePath();
  ctx.fill();
  const hm = HELMETS[helmetIndex || 0];
  if (hm && hm.color) {
    ctx.fillStyle = hm.color;
    ctx.strokeStyle = '#0b1020';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(cx + 4, cy - 62, rx + 8, 92, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  body();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.stroke();

  if (!(hm && hm.color)) {
    const hcx = 8;
    const hcy = -232;
    const hrx = 94;
    const hry = 76;
    const dome = () => {
      ctx.beginPath();
      ctx.ellipse(hcx, hcy, hrx, hry, 0, Math.PI, 0);
      ctx.closePath();
    };
    ctx.save();
    dome();
    ctx.clip();
    ctx.fillStyle = '#3f9b3f';
    ctx.fillRect(hcx - hrx, hcy - hry, hrx * 2, hry);
    const streaks: [string, number, number][] = [
      ['#1f6b2a', -78, 14],
      ['#b5d62e', -58, 10],
      ['#2e8b3a', -38, 16],
      ['#b5d62e', -14, 12],
      ['#1f6b2a', 8, 16],
      ['#8fc02a', 30, 12],
      ['#2e8b3a', 52, 16],
      ['#1f6b2a', 76, 14],
    ];
    streaks.forEach(([col, sdx, w]) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(hcx + sdx, hcy - hry - 6);
      ctx.quadraticCurveTo(hcx + sdx + 8, hcy - hry * 0.4, hcx + sdx - 2, hcy + 4);
      ctx.stroke();
    });
    ctx.restore();
    dome();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(58, -196, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1e1b6e';
  ctx.beginPath();
  ctx.arc(66, -194, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(26, -118);
  ctx.quadraticCurveTo(70, -90, 88, -128);
  ctx.quadraticCurveTo(70, -150, 26, -134);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const c = Math.cos(nextLean);
  const sn = Math.sin(nextLean);
  const sx = 70;
  const sy = -92;
  const S = { x: sx * c - sy * sn, y: sx * sn + sy * c };
  const W = { x: G.x - 14, y: G.y + 4 };
  const dx = W.x - S.x;
  const dy = W.y - S.y;
  const d = Math.hypot(dx, dy) || 1;
  const total = Math.max(132, d);
  const half = total / 2;
  const px = -dy / d;
  const py = dx / d;
  const eh = Math.sqrt(Math.max(0, half * half - (d / 2) * (d / 2)));
  const E = { x: S.x + dx / 2 + px * eh, y: S.y + dy / 2 + py * eh };
  smoothLimb(ctx, [[S.x, S.y], [E.x, E.y], [W.x, W.y]], YEL, INK, 24, 8);
  ctx.fillStyle = YEL;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(G.x, G.y, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (pose.hand > 0.05) {
    const hd = handDragTarget(nextHip, kv, S, pose.hand, wheelAngle, wheelRadius);
    smoothLimb(ctx, [[S.x, S.y], [hd.ex, hd.ey], [hd.x, hd.y]], YEL, INK, 24, 8);
    ctx.fillStyle = YEL;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(hd.x, hd.y, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

interface BikeCosmeticOpts {
  gutsSeat?: boolean;
  seatBaseColorHex?: string;
  seatRibColorHex?: string;
  stickers?: PlacedSticker[];
}

function drawSlateBikeAndRider(
  ctx: CanvasRenderingContext2D,
  r: number,
  frontRot: number,
  pose: RiderPose,
  helmetIndex: number,
  wheelAngle: number,
  frontComp: number,
  chiBattery = false,
  customColorHex?: string,
  cos?: BikeCosmeticOpts,
): void {
  const k = r / SLATE_REF.tireR;
  const OUT = '#0f172a';
  const fDrop = frontComp * 1.4;
  const bodyRamp = customColorHex ? makeColorRamp(customColorHex) : ['#ffffff', '#e2e8f0', '#cbd5e1'];
  const tipCol = customColorHex || '#f8fafc';

  ctx.save();
  ctx.scale(k, k);
  ctx.translate(-SLATE_REF.rearX, -SLATE_REF.rearY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Front wheel
  drawCleanMotoWheel(ctx, SLATE_REF.frontX, SLATE_REF.rearY - fDrop, SLATE_REF.tireR, frontRot, {
    rimColor: '#94a3b8',
    rimPinColor: customColorHex,
    hubColor: '#64748b',
    spokeColor: '#cbd5e1',
    rotorRadius: 42,
    knobs: 30,
  });

  // Drive chain & rear sprocket
  drawChainAndSprocket(ctx, SLATE_REF.rearX, SLATE_REF.rearY, 498, 498, 22, 10);

  // Lower motor / bash plate
  smoothPoly(
    ctx,
    [[488, 514], [510, 548], [562, 562], [620, 548], [650, 520], [580, 516]],
    makeGrad(ctx, 490, 514, 640, 562, ['#cbd5e1', '#94a3b8', '#475569']),
    OUT,
    3,
    0.25,
  );

  // Rear shock absorber
  smoothLimb(ctx, [[474, 412], [442, 488]], '#334155', OUT, 14, 4);
  smoothLimb(ctx, [[466, 428], [450, 470]], tipCol, '#475569', 8, 2);

  // Tapered brushed aluminum swingarm
  smoothPoly(
    ctx,
    [[318, 526], [452, 474], [492, 478], [506, 498], [434, 524], [336, 546]],
    makeGrad(ctx, 320, 474, 340, 548, ['#f1f5f9', '#cbd5e1', '#94a3b8']),
    OUT,
    3.2,
    0.24,
  );
  smoothPoly(ctx, [[416, 498], [452, 494], [434, 512]], '#64748b', OUT, 2, 0.25);

  // Sculpted black tail & seat (supports GUTS ribbed cover + custom seat colors)
  drawStyledSeat(
    ctx,
    [[386, 346], [444, 348], [522, 368], [560, 372], [562, 420], [520, 438], [494, 414], [440, 392], [404, 372]],
    {
      startX: 398,
      endX: 544,
      topY: (x) => 346 + ((x - 386) / 174) * 26,
      botY: (x) => 372 + ((x - 386) / 174) * 44,
      skew: 8,
      ribWidth: 7.5,
    },
    { x: 454, y: 374, angle: 0.22, scale: 0.92 },
    {
      defaultRamp: ['#27272a', '#18181b', '#09090b'],
      stroke: OUT,
      lw: 3.2,
      roundness: 0.26,
      ...cos,
    },
  );
  smoothPoly(ctx, [[344, 341], [400, 346], [394, 362], [378, 352]], tipCol, OUT, 2.5, 0.28);

  // Frame block
  smoothPoly(
    ctx,
    [[520, 368], [588, 350], [616, 364], [602, 404], [560, 424], [540, 402]],
    makeGrad(ctx, 520, 350, 616, 424, ['#3f3f46', '#27272a']),
    OUT,
    3.2,
    0.24,
  );

  // Smooth sculpted battery shroud
  smoothPoly(
    ctx,
    [[545, 392], [566, 372], [642, 348], [660, 360], [630, 440], [606, 500], [582, 526], [522, 546], [498, 520], [514, 470], [534, 420]],
    makeGrad(ctx, 500, 348, 660, 546, bodyRamp),
    OUT,
    3.2,
    0.26,
  );
  drawSpecularHighlight(ctx, [[566, 374], [614, 358], [648, 360]], 0.75, 3);

  if (chiBattery) {
    drawChiBatteryPack(ctx, 546, 382, 62, 126, 0.16);
  } else {
    // Gloss black battery core panel + Slate triangle emblem
    smoothPoly(
      ctx,
      [[566, 388], [604, 381], [612, 402], [597, 468], [606, 498], [560, 506], [540, 488], [548, 432]],
      makeGrad(ctx, 540, 381, 612, 506, ['#27272a', '#09090b']),
      OUT,
      2.5,
      0.22,
    );
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(573, 462);
    ctx.lineTo(589, 491);
    ctx.lineTo(557, 491);
    ctx.closePath();
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(573, 473);
    ctx.lineTo(581, 487);
    ctx.lineTo(565, 487);
    ctx.closePath();
    ctx.stroke();

    ctx.save();
    ctx.translate(602, 395);
    ctx.rotate(-0.16);
    ctx.fillStyle = customColorHex ? '#ffffff' : '#0f172a';
    ctx.font = 'italic 700 22px "Brush Script MT", "Segoe Script", cursive';
    ctx.fillText('Slate', 0, 0);
    ctx.restore();
  }

  // Front fork (telescopes cleanly with frontComp)
  cylinderTube(ctx, [646, 328], [714, 430 - fDrop * 0.5], 21, ['#eab308', '#ca8a04', '#854d0e'], '#422006', 4);
  smoothLimb(ctx, [[656, 372], [690, 388]], '#18181b', OUT, 13, 3);
  smoothPoly(
    ctx,
    [[700, 408 - fDrop * 0.5], [724, 402 - fDrop * 0.5], [790, 544 - fDrop], [764, 558 - fDrop]],
    makeGrad(ctx, 700, 402, 790, 558, [bodyRamp[0], bodyRamp[1]]),
    OUT,
    3,
    0.2,
  );

  // Stem, bars & grip
  smoothLimb(ctx, [[644, 330], [630, 306]], '#18181b', OUT, 12, 3);
  smoothLimb(ctx, [[636, 302], [658, 306]], '#94a3b8', OUT, 8, 3);
  ctx.fillStyle = '#18181b';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(625, 302, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawBikeStickers(
    ctx,
    cos?.stickers,
    {
      shroud: { x: 604, y: 418, ang: -0.22 },
      front_plate: { x: 668, y: 356, ang: 0.55 },
      rear_fender: { x: 378, y: 348, ang: 0.1 },
      frame: { x: 562, y: 468, ang: -0.25 },
      swingarm: { x: 404, y: 508, ang: -0.26 },
      seat_side: { x: 486, y: 382, ang: 0.2 },
    },
    1.15,
  );

  ctx.restore();

  const sp = (x: number, y: number): [number, number] => [(x - SLATE_REF.rearX) * k, (y - SLATE_REF.rearY) * k];
  drawBlackRider(ctx, sp(452, 352), sp(520, 498), sp(622, 300), 0, pose, helmetIndex, wheelAngle, r);
}

function drawVargBikeAndRider(
  ctx: CanvasRenderingContext2D,
  r: number,
  frontRot: number,
  colors: BikeColors | undefined,
  pose: RiderPose,
  helmetIndex: number,
  wheelAngle: number,
  frontComp: number,
  chiBattery = false,
  customColorHex?: string,
  cos?: BikeCosmeticOpts,
): void {
  const k = r / VARG_REF.tireR;
  const OUT = '#09090b';
  const C: BikeColors = {
    body: customColorHex || '#18181b',
    fender: customColorHex || '#141417',
    swing: '#cbd5e1',
    fork: '#d6c58a',
    ...colors,
    ...(customColorHex
      ? {
          body: customColorHex,
          fender: customColorHex,
          accent: shadeHex(customColorHex, 52),
        }
      : {}),
  };
  const fDrop = frontComp * 1.9;

  ctx.save();
  ctx.scale(k, k);
  ctx.translate(-VARG_REF.rearX, -VARG_REF.rearY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  drawCleanMotoWheel(ctx, VARG_REF.frontX, VARG_REF.rearY - fDrop, VARG_REF.tireR, frontRot, {
    rimColor: '#18181b',
    rimPinColor: C.accent || '#52525b',
    hubColor: '#52525b',
    spokeColor: '#a1a1aa',
    rotorRadius: 44,
    knobs: 34,
  });

  drawChainAndSprocket(ctx, VARG_REF.rearX, VARG_REF.rearY, 756, 558, 30, 12);

  // Skid & motor block
  smoothPoly(
    ctx,
    [[700, 566], [722, 594], [830, 594], [872, 548], [866, 520], [780, 540]],
    makeGrad(ctx, 700, 520, 872, 594, ['#27272a', '#09090b']),
    OUT,
    4,
    0.25,
  );
  smoothPoly(
    ctx,
    [[756, 424], [862, 424], [884, 478], [862, 536], [782, 542], [766, 490]],
    makeGrad(ctx, 756, 424, 884, 542, ['#3f3f46', '#18181b']),
    OUT,
    4,
    0.22,
  );
  ctx.strokeStyle = '#52525b';
  ctx.lineWidth = 2.4;
  for (let y = 440; y < 530; y += 10) {
    ctx.beginPath();
    ctx.moveTo(774, y);
    ctx.lineTo(868 - (y > 500 ? (y - 500) * 0.7 : 0), y);
    ctx.stroke();
  }

  // Rear shock
  smoothLimb(ctx, [[724, 386], [682, 536]], '#27272a', OUT, 16, 4);
  smoothLimb(ctx, [[714, 416], [692, 502]], '#e4e4e7', '#27272a', 9, 2);

  // Brushed alloy swingarm
  smoothPoly(
    ctx,
    [[478, 576], [692, 536], [708, 552], [704, 568], [504, 608], [480, 598]],
    makeGrad(ctx, 480, 536, 504, 608, ['#f4f4f5', C.swing, '#71717a']),
    OUT,
    4,
    0.24,
  );
  drawSpecularHighlight(ctx, [[504, 580], [600, 560], [690, 544]], 0.35, 3);

  // Frame spar
  smoothLimb(ctx, [[872, 432], [772, 514]], '#18181b', OUT, 26, 5);

  // Smooth sculpted bodywork
  smoothPoly(
    ctx,
    [[405, 325], [520, 336], [640, 346], [780, 350], [880, 318], [915, 296], [952, 340], [988, 368], [962, 410], [905, 452], [868, 428], [780, 424], [742, 472], [702, 494], [640, 460], [588, 410], [540, 368], [500, 346]],
    makeGrad(ctx, 430, 296, 960, 490, [shadeHex(C.body, 22), C.body, shadeHex(C.body, -48)]),
    OUT,
    4,
    0.24,
  );
  drawSpecularHighlight(ctx, [[450, 332], [580, 348], [750, 356]], 0.25, 4);

  if (cos?.seatBaseColorHex || cos?.gutsSeat) {
    drawStyledSeat(
      ctx,
      [[540, 332], [656, 344], [790, 348], [866, 320], [858, 346], [774, 374], [648, 376], [546, 356]],
      {
        startX: 560,
        endX: 790,
        topY: (x) => 336 + ((x - 540) / 260) * 12,
        botY: (x) => 358 + ((x - 540) / 260) * 16,
        skew: 10,
        ribWidth: 9.5,
      },
      { x: 642, y: 360, angle: 0.04, scale: 1.05 },
      {
        defaultRamp: ['#27272a', '#18181b', '#09090b'],
        stroke: OUT,
        lw: 3,
        roundness: 0.22,
        ...cos,
      },
    );
  }

  if (chiBattery) {
    drawChiBatteryPack(ctx, 766, 382, 74, 146, 0.14);
  }

  if (C.accent) {
    smoothPoly(ctx, [[690, 352], [790, 350], [880, 324], [905, 328], [820, 362], [700, 372]], C.accent, null, 0, 0.22);
  }
  if (C.num) {
    smoothPoly(ctx, [[548, 356], [640, 364], [628, 420], [572, 396]], '#ffffff', OUT, 3, 0.22);
    ctx.save();
    ctx.translate(572, 394);
    ctx.rotate(0.12);
    ctx.fillStyle = '#09090b';
    ctx.font = '900 44px Outfit, sans-serif';
    ctx.fillText(C.num, 0, 0);
    ctx.restore();
  }

  // Smooth pointed front fender
  smoothPoly(
    ctx,
    [[952, 366], [1040, 370], [1140, 404], [1040, 394], [988, 386]],
    C.fender,
    OUT,
    4,
    0.28,
  );

  // Inverted USD fork
  cylinderTube(ctx, [912, 292], [992, 472 - fDrop * 0.5], 25, ['#fef08a', C.fork, '#713f12'], '#272716', 5);
  cylinderTube(ctx, [992, 468 - fDrop * 0.5], [1042, 590 - fDrop], 24, ['#52525b', '#18181b', '#09090b'], OUT, 4);
  smoothLimb(ctx, [[906, 282], [926, 304]], '#94a3b8', OUT, 16, 4);
  smoothLimb(ctx, [[944, 368], [962, 376]], '#94a3b8', OUT, 14, 3);

  drawBikeStickers(
    ctx,
    cos?.stickers,
    {
      shroud: { x: 842, y: 392, ang: 0.24 },
      front_plate: { x: 942, y: 318, ang: 0.36 },
      rear_fender: { x: 486, y: 342, ang: 0.14 },
      frame: { x: 814, y: 472, ang: -0.22 },
      swingarm: { x: 604, y: 566, ang: -0.18 },
      seat_side: { x: 696, y: 364, ang: 0.04 },
    },
    1.55,
  );

  ctx.restore();

  const vp = (x: number, y: number): [number, number] => [(x - VARG_REF.rearX) * k, (y - VARG_REF.rearY) * k];
  drawBlackRider(ctx, vp(655, 350), vp(744, 532), vp(886, 256), 0, pose, helmetIndex, wheelAngle, r);
}

function drawCrfBikeAndRider(
  ctx: CanvasRenderingContext2D,
  r: number,
  frontRot: number,
  pose: RiderPose,
  helmetIndex: number,
  wheelAngle: number,
  frontComp: number,
  customColorHex?: string,
  cos?: BikeCosmeticOpts,
): void {
  const k = r / CRF_REF.tireR;
  const OUT = '#111114';
  const RED_E = customColorHex ? shadeHex(customColorHex, -86) : '#4a0006';
  const fDrop = frontComp * 2.2;
  const crfStops = customColorHex
    ? [shadeHex(customColorHex, 34), customColorHex, shadeHex(customColorHex, -32), shadeHex(customColorHex, -66)]
    : ['#ff4a3d', '#e1121a', '#a30b12', '#74080d'];
  const redGrad = (x0: number, y0: number, x1: number, y1: number) => makeGrad(ctx, x0, y0, x1, y1, crfStops);
  const alu = ['#eef0f3', '#b8bbc2', '#82858d', '#585a60'];

  ctx.save();
  ctx.scale(k, k);
  ctx.translate(-CRF_REF.rearX, -CRF_REF.rearY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Front knobby wheel with silver alloy rim, dark laced spokes, drilled wave rotor & caliper
  drawCleanMotoWheel(ctx, CRF_REF.frontX, CRF_REF.rearY - fDrop, CRF_REF.tireR, frontRot, {
    rimColor: '#9ca3af',
    rimPinColor: '#e4e4e7',
    hubColor: '#52525b',
    spokeColor: '#27272a',
    rotorRadius: 42,
    knobs: 30,
    caliper: { angle: 2.38, color: '#9ca3af' },
  });

  // Drive chain & rear sprocket
  drawChainAndSprocket(ctx, CRF_REF.rearX, CRF_REF.rearY, 558, 594, 38, 15, '#71717a');

  // Compact internal rear monoshock coil tucked behind swingarm
  smoothLimb(ctx, [[532, 414], [492, 548]], '#18181b', OUT, 18, 4);
  smoothLimb(ctx, [[526, 434], [500, 524]], '#e4e4e7', '#27272a', 11, 2.4);

  // Airbox / dark under-seat intake shroud
  smoothPoly(
    ctx,
    [[488, 376], [586, 360], [608, 476], [520, 496]],
    makeGrad(ctx, 488, 360, 608, 496, ['#27272a', '#111114']),
    OUT,
    4,
    0.2,
  );

  // Horizontal CRF air-cooled engine barrel, finned head, intake boot & crankcase nestled inside frame cradle
  smoothPoly(
    ctx,
    [[566, 510], [674, 512], [734, 532], [728, 618], [672, 630], [570, 624], [552, 574]],
    makeGrad(ctx, 560, 510, 734, 630, ['#c4c7ce', '#8d9097', '#5a5c62']),
    OUT,
    4,
    0.22,
  );
  // Black curved carburetor intake boot rising from cylinder cleanly behind frame spar
  smoothLimb(ctx, [[738, 524], [724, 464], [668, 412]], '#1c1c21', OUT, 20, 4);

  // Horizontal cylinder head & cooling fins extending forward inside cradle
  smoothPoly(
    ctx,
    [[706, 520], [812, 522], [820, 578], [708, 580]],
    makeGrad(ctx, 706, 520, 706, 580, ['#a1a4ab', '#6c6e75', '#4a4c52']),
    OUT,
    3.6,
    0.2,
  );
  ctx.strokeStyle = '#3f3f46';
  ctx.lineWidth = 3;
  for (let fx = 724; fx <= 786; fx += 13) {
    ctx.beginPath();
    ctx.moveTo(fx, 524);
    ctx.lineTo(fx, 576);
    ctx.stroke();
  }
  smoothPoly(ctx, [[792, 524], [820, 528], [822, 576], [794, 576]], '#27272a', OUT, 3, 0.2);

  // Round polished aluminum clutch cover
  const cg = ctx.createRadialGradient(628, 566, 6, 636, 576, 46);
  cg.addColorStop(0, '#eef0f3');
  cg.addColorStop(0.6, '#b2b5bc');
  cg.addColorStop(1, '#686b72');
  ctx.fillStyle = cg;
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.arc(636, 576, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3f3f46';
  ctx.beginPath();
  ctx.arc(636, 576, 11, 0, Math.PI * 2);
  ctx.fill();

  // Downswept black exhaust header pipe wrapping cleanly inside cradle & up to tail muffler
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(790, 578);
  ctx.bezierCurveTo(808, 618, 718, 622, 672, 576);
  ctx.bezierCurveTo(648, 548, 646, 480, 546, 436);
  ctx.lineTo(426, 396);
  ctx.stroke();
  ctx.strokeStyle = makeGrad(ctx, 640, 440, 800, 622, ['#52525b', '#27272a', '#18181b']);
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(790, 578);
  ctx.bezierCurveTo(808, 618, 718, 622, 672, 576);
  ctx.bezierCurveTo(648, 548, 646, 480, 546, 436);
  ctx.lineTo(426, 396);
  ctx.stroke();

  // Brushed silver triangulated A-frame steel swingarm
  smoothLimb(ctx, [[310, 640], [456, 482], [568, 592]], '#b4b7be', OUT, 20, 5);
  smoothLimb(ctx, [[310, 640], [574, 598]], '#c8cbd1', OUT, 24, 5);
  drawSpecularHighlight(ctx, [[334, 636], [446, 616], [552, 596]], 0.35, 3.5);
  ctx.fillStyle = '#e4e4e7';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(310, 640, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Full brushed silver perimeter frame enclosing the engine (upper spar, front downtube & lower cradle rail)
  cylinderTube(ctx, [868, 304], [610, 444], 30, alu, OUT);
  cylinderTube(ctx, [610, 444], [562, 614], 28, alu, OUT);
  // Lower engine cradle & front downtube wrapping cleanly around bottom and front of engine
  smoothLimb(ctx, [[562, 624], [692, 640], [806, 626], [858, 558], [872, 336]], '#b4b7be', OUT, 22, 5);
  drawSpecularHighlight(ctx, [[576, 622], [798, 622], [854, 550]], 0.35, 3.5);
  smoothPoly(
    ctx,
    [[546, 606], [626, 606], [620, 636], [552, 638]],
    makeGrad(ctx, 546, 606, 626, 638, ['#d4d4d8', '#71717a']),
    OUT,
    3.4,
    0.2,
  );

  // Stubby angled brushed alloy CRF muffler canister along lower edge of tail panel
  cylinderTube(ctx, [428, 404], [288, 344], 46, ['#eceef2', '#aeb1b8', '#7a7d84', '#505258'], OUT, 5);
  ctx.fillStyle = '#18181b';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(278, 340, 11, 20, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Honda Red rear fender & sculpted rear side panel
  smoothPoly(
    ctx,
    [[188, 250], [358, 272], [492, 326], [548, 392], [516, 492], [428, 434], [322, 344], [248, 290]],
    redGrad(200, 250, 520, 492),
    RED_E,
    4,
    0.24,
  );
  drawSpecularHighlight(ctx, [[216, 260], [356, 286], [478, 336]], 0.32, 4.5);

  // Sculpted CRF seat flowing up to matte-black gas tank cap (with custom seat cover + GUTS support)
  drawStyledSeat(
    ctx,
    [[248, 254], [414, 276], [564, 274], [674, 224], [748, 218], [786, 254], [676, 296], [534, 326], [356, 294]],
    {
      startX: 300,
      endX: 640,
      topY: (x) => (x < 540 ? 256 + ((x - 248) / 292) * 18 : 274 - ((x - 540) / 140) * 46),
      botY: (x) => (x < 540 ? 294 + ((x - 248) / 292) * 28 : 322 - ((x - 540) / 140) * 32),
      skew: 12,
      ribWidth: 11,
    },
    { x: 422, y: 292, angle: 0.04, scale: 1.28 },
    {
      defaultRamp: crfStops.slice(0, 3),
      stroke: RED_E,
      lw: 4,
      roundness: 0.25,
      ...cos,
    },
  );
  drawSpecularHighlight(ctx, [[284, 262], [470, 282], [680, 232]], 0.25, 3.5);
  // Raised matte-black gas cap on top of tank
  smoothPoly(
    ctx,
    [[718, 200], [776, 198], [784, 226], [714, 224]],
    makeGrad(ctx, 714, 198, 784, 226, ['#2e2e34', '#141418']),
    OUT,
    3.5,
    0.22,
  );

  // Aggressive sculpted red tank shrouds + swept white/blue Honda CRF racing stripe
  smoothPoly(
    ctx,
    [[602, 304], [750, 228], [818, 240], [924, 326], [934, 376], [896, 434], [872, 480], [846, 466], [830, 396], [728, 368], [602, 346]],
    redGrad(620, 228, 920, 480),
    RED_E,
    4,
    0.22,
  );
  // Swept white & royal-blue Honda CRF shroud decal
  smoothPoly(
    ctx,
    [[614, 326], [746, 260], [798, 264], [912, 336], [906, 352], [756, 290], [614, 350]],
    '#f4f4f6',
    null,
    0,
    0.1,
  );
  smoothPoly(
    ctx,
    [[618, 346], [742, 288], [794, 294], [908, 350], [900, 362], [768, 314], [652, 364]],
    '#2545c8',
    null,
    0,
    0.1,
  );
  ctx.save();
  ctx.translate(772, 290);
  ctx.rotate(0.24);
  ctx.font = 'italic 900 38px Outfit, sans-serif';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#13207a';
  ctx.strokeText('CRF', 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CRF', 0, 0);
  ctx.restore();

  // Rear lower fork mudguard deflector wing
  smoothPoly(
    ctx,
    [[900, 410], [936, 368], [912, 460], [880, 492]],
    redGrad(880, 368, 936, 492),
    RED_E,
    3.6,
    0.22,
  );

  // High pointed Honda Red motocross front fender
  smoothPoly(
    ctx,
    [[904, 342], [1034, 336], [1162, 388], [1216, 440], [1120, 396], [1002, 366], [910, 368]],
    redGrad(904, 336, 1216, 440),
    RED_E,
    3.8,
    0.26,
  );
  drawSpecularHighlight(ctx, [[926, 350], [1048, 354], [1168, 404]], 0.35, 3.5);

  // Realistic silver telescopic forks + matte-black rubber dust boots + brushed alloy lowers
  const F0: [number, number] = [872, 186];
  const F1: [number, number] = [1045, 640 - fDrop];
  const at = (t: number): [number, number] => [F0[0] + (F1[0] - F0[0]) * t, F0[1] + (F1[1] - F0[1]) * t];
  cylinderTube(ctx, at(0.06), at(0.56), 28, ['#d4d4d8', '#9ca3af', '#52525b'], OUT, 4);
  cylinderTube(ctx, at(0.5), at(0.98), 32, ['#f4f4f5', '#c8cbd1', '#7d8087', '#52525b'], OUT, 4);
  // Corrugated black rubber fork dust seal
  cylinderTube(ctx, at(0.46), at(0.56), 34, ['#27272a', '#141418'], OUT, 3);
  // Machined silver triple clamps
  smoothPoly(ctx, [[856, 198], [898, 190], [906, 212], [864, 220]], '#d4d4d8', OUT, 3.2, 0.2);

  // Honda RED curved front number plate (no numbers)
  smoothPoly(
    ctx,
    [[868, 214], [912, 200], [946, 344], [902, 354], [876, 288]],
    redGrad(868, 200, 946, 354),
    RED_E,
    3.8,
    0.24,
  );
  drawSpecularHighlight(ctx, [[898, 212], [918, 272], [930, 326]], 0.3, 3);

  // Matte-black riser handlebars & black waffle grip
  smoothLimb(ctx, [[870, 196], [844, 152]], '#52525b', OUT, 14, 3.5);
  smoothLimb(ctx, [[842, 152], [872, 150]], '#27272a', OUT, 12, 3);
  ctx.fillStyle = '#0c0c0e';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(828, 150, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawBikeStickers(
    ctx,
    cos?.stickers,
    {
      shroud: { x: 774, y: 334, ang: 0.24 },
      front_plate: { x: 904, y: 274, ang: 0.22 },
      rear_fender: { x: 382, y: 330, ang: 0.36 },
      frame: { x: 690, y: 400, ang: -0.45 },
      swingarm: { x: 438, y: 608, ang: -0.18 },
      seat_side: { x: 492, y: 294, ang: 0.02 },
    },
    1.85,
  );

  ctx.restore();

  const cp = (x: number, y: number): [number, number] => [(x - CRF_REF.rearX) * k, (y - CRF_REF.rearY) * k];
  drawBlackRider(ctx, cp(456, 266), cp(598, 616), cp(828, 150), 0.34, pose, helmetIndex, wheelAngle, r);
}

function drawSurronBikeAndRider(
  ctx: CanvasRenderingContext2D,
  r: number,
  frontRot: number,
  pose: RiderPose,
  helmetIndex: number,
  wheelAngle: number,
  frontComp: number,
  chiBattery = false,
  customColorHex?: string,
  cos?: BikeCosmeticOpts,
): void {
  const k = r / SURRON_REF.tireR;
  const OUT = '#09090b';
  const bodyRamp = customColorHex ? makeColorRamp(customColorHex) : ['#6aa672', '#538959', '#3a623f'];
  const BLK = '#151518';
  const fDrop = frontComp * 1.8;
  const sageGrad = (x0: number, y0: number, x1: number, y1: number) => makeGrad(ctx, x0, y0, x1, y1, bodyRamp);

  ctx.save();
  ctx.scale(k, k);
  ctx.translate(-SURRON_REF.rearX, -SURRON_REF.rearY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Front supermoto street wheel with black spokes, drilled rotor & lime-yellow caliper
  drawCleanMotoWheel(ctx, SURRON_REF.frontX, SURRON_REF.rearY - fDrop, SURRON_REF.tireR, frontRot, {
    rimColor: '#111114',
    hubColor: '#18181b',
    spokeColor: '#27272a',
    rotorRadius: 46,
    knobs: 0,
    caliper: { angle: 2.38, color: '#bef264' },
  });

  // Large CNC silver 5-spoke rear sprocket & gold drive chain
  drawChainAndSprocket(ctx, SURRON_REF.rearX, SURRON_REF.rearY, 476, 408, 52, 13, '#b5893a', true);

  // Rear shock tucked behind subframe
  smoothLimb(ctx, [[432, 294], [406, 368]], '#18181b', OUT, 14, 3.5);
  smoothLimb(ctx, [[428, 304], [412, 356]], '#27272a', '#09090b', 8, 2);

  // Sage-green tapered swingarm with dark triangular lightening pocket
  smoothPoly(
    ctx,
    [[246, 434], [386, 372], [436, 372], [430, 412], [268, 464], [244, 448]],
    sageGrad(244, 372, 270, 464),
    OUT,
    4,
    0.22,
  );
  smoothPoly(ctx, [[296, 424], [362, 396], [354, 426]], '#1c1c20', OUT, 2.2, 0.2);

  // Lower black skid plate & motor housing
  smoothPoly(
    ctx,
    [[472, 416], [490, 462], [568, 458], [608, 410], [566, 380], [492, 384]],
    makeGrad(ctx, 472, 380, 608, 462, ['#222226', '#141418', '#0a0a0c']),
    OUT,
    4,
    0.2,
  );
  // Circular motor jackshaft cover & silver center cap
  ctx.fillStyle = '#27272a';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(518, 412, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#71717a';
  ctx.beginPath();
  ctx.arc(518, 412, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tall matte-black ribbed battery box inside frame cradle (or ChiBattery upgrade pack)
  if (chiBattery) {
    drawChiBatteryPack(ctx, 488, 186, 92, 188, 0.14);
  } else {
    smoothPoly(
      ctx,
      [[476, 198], [562, 180], [604, 212], [562, 384], [480, 378]],
      makeGrad(ctx, 476, 180, 604, 384, ['#232328', '#141418', '#0b0b0d']),
      OUT,
      4,
      0.16,
    );
    // Vertical cooling fins on battery casing
    ctx.strokeStyle = '#2c2c34';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const bx = 510 + i * 16;
      ctx.beginPath();
      ctx.moveTo(bx, 224);
      ctx.lineTo(bx - 12, 336);
      ctx.stroke();
    }
    // Angled textured black top battery lid
    smoothPoly(ctx, [[474, 194], [556, 170], [584, 184], [506, 206]], '#1c1c21', OUT, 3.5, 0.22);
  }

  // Slim matte-black rear tail & curved saddle
  smoothPoly(
    ctx,
    [[192, 212], [278, 224], [358, 234], [336, 248], [244, 232]],
    makeGrad(ctx, 192, 212, 358, 248, ['#222226', '#111114']),
    OUT,
    3.5,
    0.22,
  );
  drawStyledSeat(
    ctx,
    [[268, 214], [358, 226], [446, 244], [438, 260], [344, 244], [264, 226]],
    {
      startX: 274,
      endX: 432,
      topY: (x) => 214 + ((x - 268) / 178) * 30,
      botY: (x) => 228 + ((x - 268) / 178) * 32,
      skew: 8,
      ribWidth: 7.5,
    },
    { x: 356, y: 238, angle: 0.16, scale: 0.92 },
    {
      defaultRamp: ['#1f1f24', '#0e0e11'],
      stroke: OUT,
      lw: 3.2,
      roundness: 0.22,
      ...cos,
    },
  );

  // Matte-black rear seatstay strut under saddle
  smoothPoly(ctx, [[340, 244], [420, 264], [412, 290], [362, 262]], BLK, OUT, 3.2, 0.18);

  // Iconic Sage-Green Surron perimeter cradle frame
  // Rear triangle gusset & seat bridge
  smoothPoly(
    ctx,
    [[416, 256], [496, 238], [508, 254], [472, 292], [412, 304]],
    sageGrad(412, 238, 508, 304),
    OUT,
    3.8,
    0.2,
  );
  smoothPoly(ctx, [[446, 264], [478, 258], [462, 280]], '#151518', OUT, 2, 0.2);

  // Sweeping sage-green main spar + lower downtube + footpeg mount
  smoothPoly(
    ctx,
    [
      [632, 166],
      [660, 190],
      [576, 376],
      [500, 412],
      [482, 450],
      [458, 444],
      [436, 404],
      [458, 360],
      [548, 344],
      [604, 200],
    ],
    sageGrad(436, 166, 660, 450),
    OUT,
    4,
    0.2,
  );
  // Subtle upper frame brace linking head tube to battery mid-rail
  smoothPoly(
    ctx,
    [[544, 230], [634, 174], [646, 198], [566, 258]],
    sageGrad(544, 174, 646, 258),
    OUT,
    3.6,
    0.2,
  );

  // Gold/bronze USD inverted front fork tubes + twin black triple clamps + black lower fork guards (no high fender)
  cylinderTube(ctx, [656, 134], [768, 308 - fDrop * 0.5], 26, ['#e5c98e', '#b59050', '#7c5d2a'], OUT, 4);
  cylinderTube(ctx, [768, 308 - fDrop * 0.5], [835, 445 - fDrop], 17, ['#d4d4d8', '#71717a'], OUT, 3.2);
  // Twin black triple clamps at steering head
  smoothPoly(ctx, [[640, 134], [674, 128], [682, 148], [646, 154]], BLK, OUT, 3, 0.18);
  smoothPoly(ctx, [[664, 174], [698, 168], [706, 188], [670, 194]], BLK, OUT, 3, 0.18);
  // Matte-black angled lower fork guards wrapping down to front axle
  smoothPoly(
    ctx,
    [[744, 286 - fDrop * 0.4], [768, 276 - fDrop * 0.4], [842, 446 - fDrop], [812, 454 - fDrop]],
    makeGrad(ctx, 744, 276, 842, 454, ['#27272a', '#141418', '#09090b']),
    OUT,
    3.4,
    0.16,
  );
  drawSpecularHighlight(ctx, [[760, 294 - fDrop * 0.4], [794, 366 - fDrop * 0.7], [824, 434 - fDrop]], 0.28, 2.2);

  // Direct-mount stem & black handlebars + grip
  smoothLimb(ctx, [[652, 134], [634, 118]], '#18181b', OUT, 13, 3);
  smoothLimb(ctx, [[630, 118], [656, 118]], '#27272a', OUT, 10, 3);
  ctx.fillStyle = '#0c0c0e';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(628, 118, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawBikeStickers(
    ctx,
    cos?.stickers,
    {
      shroud: { x: 540, y: 280, ang: -0.18 },
      front_plate: { x: 662, y: 164, ang: 0.45 },
      rear_fender: { x: 256, y: 226, ang: 0.16 },
      frame: { x: 590, y: 280, ang: -1.1 },
      swingarm: { x: 338, y: 410, ang: -0.35 },
      seat_side: { x: 382, y: 242, ang: 0.16 },
    },
    1.35,
  );

  ctx.restore();

  const p = (x: number, y: number): [number, number] => [(x - SURRON_REF.rearX) * k, (y - SURRON_REF.rearY) * k];
  drawBlackRider(ctx, p(342, 220), p(416, 412), p(628, 118), 0.36, pose, helmetIndex, wheelAngle, r);
}

function drawEboxPitBikeAndRider(
  ctx: CanvasRenderingContext2D,
  r: number,
  frontRot: number,
  pose: RiderPose,
  helmetIndex: number,
  wheelAngle: number,
  frontComp: number,
  chiBattery = false,
  customColorHex?: string,
  cos?: BikeCosmeticOpts,
): void {
  const k = r / EBOX_REF.tireR;
  const OUT = '#09090b';
  const STEEL = customColorHex ? shadeHex(customColorHex, -12) : '#2d2d34';
  const BODY_RAMP = customColorHex ? makeColorRamp(customColorHex) : ['#2c2c32', '#1b1b20', '#111114'];
  const BLK = '#16161a';
  const fDrop = frontComp * 1.6;

  ctx.save();
  ctx.scale(k, k);
  ctx.translate(-EBOX_REF.rearX, -EBOX_REF.rearY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Front chunky fat street pit-bike wheel with drilled silver rotor & titanium caliper
  drawCleanMotoWheel(ctx, EBOX_REF.frontX, EBOX_REF.rearY - fDrop, EBOX_REF.tireR, frontRot, {
    rimColor: '#18181b',
    hubColor: '#27272a',
    spokeColor: '#383840',
    rotorRadius: 36,
    fatTire: true,
    caliper: { angle: 2.38, color: '#9ca3af' },
  });

  // Compact mini-moto chain & rear sprocket
  drawChainAndSprocket(ctx, EBOX_REF.rearX, EBOX_REF.rearY, 376, 404, 24, 11, '#71717a');

  // Sleek matte-black rear tire hugger fender over rear tire
  smoothPoly(
    ctx,
    [[214, 326], [262, 336], [298, 366], [278, 376], [244, 348]],
    makeGrad(ctx, 214, 326, 298, 376, ['#27272a', '#141418']),
    OUT,
    3,
    0.26,
  );

  // Mid-drive electric motor canister + rear coil shock tucked behind belly box
  smoothLimb(ctx, [[376, 304], [344, 376]], '#18181b', OUT, 14, 3.5);
  smoothLimb(ctx, [[370, 316], [350, 364]], '#71717a', '#09090b', 8, 2);

  ctx.fillStyle = makeGrad(ctx, 354, 382, 406, 426, ['#3f3f46', '#1c1c21']);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(380, 404, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#9ca3af';
  ctx.beginPath();
  ctx.arc(380, 404, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Triangulated steel tubular A-frame swingarm
  smoothLimb(ctx, [[224, 448], [304, 356], [362, 424]], STEEL, OUT, 13, 4);
  smoothLimb(ctx, [[224, 448], [396, 422]], STEEL, OUT, 14, 4);
  ctx.fillStyle = '#d4d4d8';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(224, 448, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Armored trapezoidal battery/controller belly box (or ChiBattery upgrade pack)
  smoothPoly(
    ctx,
    [[398, 396], [428, 434], [516, 422], [546, 368], [560, 266], [456, 286], [408, 344]],
    makeGrad(ctx, 400, 266, 560, 434, BODY_RAMP),
    OUT,
    4,
    0.18,
  );
  if (chiBattery) {
    drawChiBatteryPack(ctx, 436, 286, 86, 134, 0.11);
  } else {
    // Crisp beveled side service hatch & hardware bolts
    smoothPoly(ctx, [[426, 346], [536, 286], [522, 390], [438, 412]], '#232329', '#3f3f46', 2.4, 0.16);
    ctx.fillStyle = '#a1a1aa';
    for (const [bx, by] of [
      [466, 298],
      [526, 296],
      [442, 396],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tubular steel perimeter frame backbone, diagonal brace & lower cradle
  smoothLimb(ctx, [[254, 256], [452, 232], [596, 228]], STEEL, OUT, 15, 4);
  smoothLimb(ctx, [[404, 356], [478, 256], [588, 244]], STEEL, OUT, 13, 4);
  smoothLimb(ctx, [[408, 418], [522, 434], [566, 368], [584, 254]], STEEL, OUT, 12, 4);

  // Knurled grey footpeg & bracket
  smoothPoly(ctx, [[400, 422], [444, 418], [440, 434], [398, 436]], '#71717a', OUT, 2.5, 0.2);

  // Under-seat tail panel + pointed tail fender
  smoothPoly(
    ctx,
    [[196, 254], [380, 272], [358, 314], [244, 286]],
    makeGrad(ctx, 196, 254, 380, 314, customColorHex ? [BODY_RAMP[0], BODY_RAMP[1]] : ['#27272a', '#16161a']),
    OUT,
    3.5,
    0.2,
  );
  smoothPoly(
    ctx,
    [[134, 248], [218, 250], [214, 264], [142, 258]],
    makeGrad(ctx, 134, 248, 218, 264, customColorHex ? [BODY_RAMP[0], BODY_RAMP[2]] : ['#2c2c32', '#141418']),
    OUT,
    3.2,
    0.24,
  );

  // Long sculpted matte gripper bench seat with subtle stitched ribs (plus GUTS & custom color)
  drawStyledSeat(
    ctx,
    [[196, 238], [276, 226], [384, 238], [490, 226], [552, 234], [536, 256], [364, 268], [198, 254]],
    {
      startX: 218,
      endX: 486,
      topY: () => 228,
      botY: () => 260,
      skew: 9,
      ribWidth: 9.5,
    },
    { x: 300, y: 248, angle: 0.04, scale: 1.0 },
    {
      defaultRamp: ['#282c2a', '#171918', '#0d0e0e'],
      stroke: OUT,
      lw: 3.6,
      roundness: 0.24,
      ...cos,
    },
  );
  drawSpecularHighlight(ctx, [[218, 236], [330, 238], [516, 234]], 0.22, 2.8);
  if (!cos?.gutsSeat) {
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    for (let sx = 240; sx <= 440; sx += 28) {
      ctx.beginPath();
      ctx.moveTo(sx, 234);
      ctx.lineTo(sx - 8, 254);
      ctx.stroke();
    }
  }

  // Lower curved tire-hugging front fender wing under lower clamp
  smoothPoly(
    ctx,
    [[576, 252], [550, 294], [566, 298], [592, 262]],
    makeGrad(ctx, 550, 252, 592, 298, ['#27272a', '#141418']),
    OUT,
    3,
    0.22,
  );
  // Sleek horizontal upper front beak fender
  smoothPoly(
    ctx,
    [[592, 238], [676, 246], [712, 258], [648, 258], [590, 252]],
    makeGrad(ctx, 590, 238, 712, 258, customColorHex ? [BODY_RAMP[0], BODY_RAMP[2]] : ['#2c2c32', '#141418']),
    OUT,
    3.2,
    0.24,
  );

  // Champagne / warm cream-gold USD inverted fork tubes + machined silver top clamp + black fork guards
  cylinderTube(ctx, [588, 198], [648, 326 - fDrop * 0.5], 26, ['#f5eed6', '#e3d5ab', '#b5a479'], OUT, 4);
  cylinderTube(ctx, [648, 326 - fDrop * 0.5], [696, 448 - fDrop], 14, ['#f4f4f5', '#9ca3af'], OUT, 3);
  smoothPoly(
    ctx,
    [[568, 192], [604, 184], [612, 204], [576, 212]],
    makeGrad(ctx, 568, 184, 612, 212, ['#f4f4f5', '#a1a1aa']),
    OUT,
    3,
    0.18,
  );
  // Matte-black tapered lower fork guards down to axle
  smoothPoly(
    ctx,
    [[628, 304 - fDrop * 0.4], [656, 298 - fDrop * 0.4], [704, 444 - fDrop], [676, 452 - fDrop]],
    makeGrad(ctx, 628, 298, 704, 452, ['#2b2b31', '#18181b', '#0b0b0d']),
    OUT,
    3.4,
    0.18,
  );
  drawSpecularHighlight(ctx, [[644, 312 - fDrop * 0.4], [666, 376 - fDrop * 0.7], [686, 434 - fDrop]], 0.25, 2.2);

  // Tall BMX/Pit-Bike riser handlebars & black grip
  smoothLimb(ctx, [[584, 192], [568, 152], [556, 134]], BLK, OUT, 12, 3.2);
  smoothLimb(ctx, [[564, 156], [584, 152]], '#27272a', OUT, 7, 2.4);
  ctx.fillStyle = '#0c0c0e';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(556, 134, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawBikeStickers(
    ctx,
    cos?.stickers,
    {
      shroud: { x: 484, y: 344, ang: -0.18 },
      front_plate: { x: 642, y: 248, ang: 0.08 },
      rear_fender: { x: 266, y: 274, ang: 0.14 },
      frame: { x: 486, y: 256, ang: -0.22 },
      swingarm: { x: 314, y: 424, ang: -0.1 },
      seat_side: { x: 374, y: 250, ang: 0.02 },
    },
    1.28,
  );

  ctx.restore();

  const p = (x: number, y: number): [number, number] => [(x - EBOX_REF.rearX) * k, (y - EBOX_REF.rearY) * k];
  drawBlackRider(ctx, p(286, 228), p(414, 424), p(556, 134), 0.34, pose, helmetIndex, wheelAngle, r);
}

function drawMtbBikeAndRider(
  ctx: CanvasRenderingContext2D,
  r: number,
  frontRot: number,
  pose: RiderPose,
  helmetIndex: number,
  wheelAngle: number,
  frontComp: number,
  chiBattery = false,
  customColorHex?: string,
  cos?: BikeCosmeticOpts,
): void {
  const k = r / MTB_REF.tireR;
  const OUT = '#14101a';
  const FR = customColorHex || '#4c3f54';
  const FRD = customColorHex ? shadeHex(customColorHex, -36) : '#352b3b';
  const BLK = '#111114';
  const fDrop = frontComp * 1.1;

  ctx.save();
  ctx.scale(k, k);
  ctx.translate(-MTB_REF.rearX, -MTB_REF.rearY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  drawCleanMotoWheel(ctx, MTB_REF.frontX, MTB_REF.rearY - fDrop, MTB_REF.tireR, frontRot, {
    rimColor: '#27272a',
    hubColor: customColorHex || '#7c3aed',
    spokeColor: '#cbd5e1',
    rotorRadius: 36,
    knobs: 28,
  });

  drawChainAndSprocket(ctx, MTB_REF.rearX, MTB_REF.rearY, 305, 221, 14, 9);

  smoothLimb(ctx, [[292, 162], [214, 210]], FR, OUT, 7.5, 2);
  smoothLimb(ctx, [[214, 213], [310, 214]], FR, OUT, 9.5, 2);
  smoothPoly(ctx, [[346, 128], [400, 112], [398, 121], [362, 162], [332, 164]], FRD, OUT, 1.5, 0.22);
  smoothLimb(ctx, [[312, 210], [421, 114]], FR, OUT, 9.5, 2);
  smoothLimb(ctx, [[299, 132], [417, 101]], FR, OUT, 6.5, 2);
  smoothLimb(ctx, [[296, 118], [302, 214]], FRD, OUT, 6.5, 2);
  if (chiBattery) {
    drawChiBatteryPack(ctx, 326, 126, 32, 64, 0.72);
  }
  drawStyledSeat(
    ctx,
    [[272, 108], [301, 111], [301, 118], [275, 116]],
    {
      startX: 274,
      endX: 299,
      topY: () => 108,
      botY: () => 118,
      skew: 2,
      ribWidth: 2,
    },
    { x: 287, y: 113, angle: 0.08, scale: 0.35 },
    {
      defaultRamp: [BLK, BLK],
      stroke: OUT,
      lw: 1.5,
      roundness: 0.25,
      ...cos,
    },
  );

  ctx.fillStyle = BLK;
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(305, 221, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  smoothLimb(ctx, [[424, 118], [473, 212 - fDrop]], BLK, OUT, 14, 2.2);
  smoothLimb(ctx, [[417, 95], [425, 122]], FR, OUT, 8, 2);
  smoothLimb(ctx, [[413, 92], [404, 70]], BLK, OUT, 6, 1.8);
  ctx.fillStyle = BLK;
  ctx.beginPath();
  ctx.arc(402, 66, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawBikeStickers(
    ctx,
    cos?.stickers,
    {
      shroud: { x: 358, y: 158, ang: -0.6 },
      front_plate: { x: 420, y: 112, ang: 0.45 },
      rear_fender: { x: 256, y: 185, ang: -0.4 },
      frame: { x: 356, y: 118, ang: -0.25 },
      swingarm: { x: 262, y: 212, ang: 0 },
      seat_side: { x: 288, y: 113, ang: 0.08 },
    },
    0.58,
  );

  ctx.restore();

  const cp = (x: number, y: number): [number, number] => [(x - MTB_REF.rearX) * k, (y - MTB_REF.rearY) * k];
  drawBlackRider(ctx, cp(283, 110), cp(306, 200), cp(402, 66), 0.3, pose, helmetIndex, wheelAngle, r);
}

function drawCornBikeAndRider(
  ctx: CanvasRenderingContext2D,
  r: number,
  frontRot: number,
  pose: RiderPose,
  helmetIndex: number,
  normalRider: boolean,
  wheelAngle: number,
  frontComp: number,
  chiBattery = false,
  customColorHex?: string,
  cos?: BikeCosmeticOpts,
): void {
  const k = r / CORN_REF.tireR;
  const WB = CORN_REF.wb;
  const fDrop = frontComp * 0.7;
  const cobPath = () => {
    ctx.beginPath();
    ctx.moveTo(-18, -50);
    ctx.bezierCurveTo(20, -90, 120, -108, 178, -90);
    ctx.bezierCurveTo(190, -74, 182, -52, 150, -40);
    ctx.bezierCurveTo(100, -30, 30, -32, -18, -50);
    ctx.closePath();
  };

  ctx.save();
  ctx.scale(k, k);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  drawCleanMotoWheel(ctx, WB, -fDrop, CORN_REF.tireR, frontRot, {
    rimColor: customColorHex || '#eab308',
    hubColor: customColorHex ? shadeHex(customColorHex, -35) : '#16a34a',
    spokeColor: '#cbd5e1',
    rotorRadius: 34,
    knobs: 24,
  });

  ctx.save();
  cobPath();
  ctx.clip();
  ctx.fillStyle = makeGrad(ctx, -18, -108, 180, -30, ['#fef08a', '#f6d84a', '#eab308']);
  ctx.fillRect(-30, -120, 240, 100);
  ctx.strokeStyle = 'rgba(160,125,18,0.65)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let x = -10; x <= 96; x += 9) {
    ctx.moveTo(x, -120);
    ctx.lineTo(x, -20);
  }
  for (let y = -40; y >= -100; y -= 12) {
    ctx.moveTo(-30, y);
    ctx.lineTo(100, y);
  }
  ctx.stroke();
  ctx.fillStyle = customColorHex || '#4caf50';
  ctx.beginPath();
  ctx.moveTo(210, -120);
  ctx.lineTo(100, -120);
  for (let y = -120, i = 0; y < -20; y += 9, i++) {
    ctx.lineTo(100 + (i % 2 ? 9 : 0), y + 9);
  }
  ctx.lineTo(210, -20);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  cobPath();
  ctx.strokeStyle = '#1e2a6b';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  if (chiBattery) {
    drawChiBatteryPack(ctx, 58, -88, 28, 48, 0.12);
  }

  if (cos?.gutsSeat || cos?.seatBaseColorHex) {
    drawStyledSeat(
      ctx,
      [[24, -84], [78, -94], [86, -82], [28, -72]],
      {
        startX: 28,
        endX: 78,
        topY: () => -94,
        botY: () => -72,
        skew: 3,
        ribWidth: 3.5,
      },
      { x: 52, y: -82, angle: -0.15, scale: 0.42 },
      {
        defaultRamp: ['#27272a', '#111114'],
        stroke: '#09090b',
        lw: 1.6,
        roundness: 0.25,
        ...cos,
      },
    );
  }

  ctx.fillStyle = '#14226b';
  ctx.font = '800 8px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BRIAN RIPPER', 143, -74);
  ctx.fillText('3000', 143, -64);

  drawBikeStickers(
    ctx,
    cos?.stickers,
    {
      shroud: { x: 118, y: -64, ang: -0.1 },
      front_plate: { x: 158, y: -74, ang: 0.2 },
      rear_fender: { x: 12, y: -56, ang: -0.25 },
      frame: { x: 84, y: -54, ang: -0.12 },
      swingarm: { x: 42, y: -44, ang: -0.05 },
      seat_side: { x: 54, y: -82, ang: -0.15 },
    },
    0.45,
  );

  ctx.restore();

  if (normalRider) {
    drawBlackRider(ctx, [56 * k, -90 * k], [96 * k, -32 * k], [150 * k, -96 * k], 0.3, pose, helmetIndex, wheelAngle, r);
  } else {
    drawCornRider(ctx, [56 * k, -90 * k], [96 * k, -32 * k], [150 * k, -96 * k], 0.3, pose, helmetIndex, wheelAngle, r);
  }
}

function drawKawiBikeAndRider(
  ctx: CanvasRenderingContext2D,
  r: number,
  frontRot: number,
  pose: RiderPose,
  helmetIndex: number,
  wheelAngle: number,
  frontComp: number,
  customColorHex?: string,
  cos?: BikeCosmeticOpts,
): void {
  const k = r / KAWI_REF.tireR;
  const OUT = '#0b0c10';
  const fDrop = frontComp * 1.1;
  const kawiGreen = ['#4ade80', '#22c55e', '#15803d'];
  const chromeSilver = customColorHex
    ? [
        shadeHex(customColorHex, 55),
        shadeHex(customColorHex, 18),
        customColorHex,
        shadeHex(customColorHex, -42),
        shadeHex(customColorHex, -72),
      ]
    : ['#ffffff', '#e2e8f0', '#94a3b8', '#475569', '#1e293b'];
  const darkMetal = ['#4a4b53', '#2d2e34', '#18181c'];

  ctx.save();
  ctx.scale(k, k);
  ctx.translate(-KAWI_REF.rearX, -KAWI_REF.rearY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Front slick racing tire + 5-spoke star alloy wheel + oversized drilled rotor & silver Brembo caliper
  drawCleanMotoWheel(ctx, KAWI_REF.frontX, KAWI_REF.rearY - fDrop, KAWI_REF.tireR, frontRot, {
    rimColor: '#141418',
    rimPinColor: '#e4e4e7',
    hubColor: '#3f3f46',
    spokeColor: '#f4f4f5',
    rotorRadius: 68,
    sportStar: true,
    caliper: { angle: 2.58, color: '#e4e4e7' },
  });

  // Carbon-black rear tire hugger fender hugging upper front edge of rear slick
  smoothPoly(
    ctx,
    [[254, 408], [362, 410], [430, 466], [428, 524], [386, 488], [332, 444], [250, 428]],
    makeGrad(ctx, 250, 408, 430, 524, ['#27272a', '#141418', '#09090b']),
    OUT,
    3.5,
    0.22,
  );

  // Dark inner radiator & bellypan cowling behind header pipes
  smoothPoly(
    ctx,
    [[694, 358], [766, 360], [750, 502], [680, 520]],
    makeGrad(ctx, 694, 358, 766, 520, ['#27272a', '#18181b', '#09090b']),
    OUT,
    3.2,
    0.16,
  );

  // Sweeping titanium exhaust headers wrapping cleanly under belly into stainless megaphone
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(732, 424);
  ctx.bezierCurveTo(750, 540, 718, 586, 634, 586);
  ctx.lineTo(548, 580);
  ctx.stroke();
  ctx.strokeStyle = makeGrad(ctx, 548, 580, 750, 424, ['#e4e4e7', '#a1a1aa', '#78716c', '#f4f4f5']);
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(732, 424);
  ctx.bezierCurveTo(750, 540, 718, 586, 634, 586);
  ctx.lineTo(548, 580);
  ctx.stroke();

  // Supercharged inline-4 DOHC engine crankcase, machined ribs & oil sump
  smoothPoly(
    ctx,
    [[492, 412], [678, 396], [724, 474], [696, 556], [622, 572], [522, 562], [490, 496]],
    makeGrad(ctx, 488, 396, 724, 574, darkMetal),
    OUT,
    3.8,
    0.18,
  );
  // Subtle lower crankcase casing highlight & sump fins
  smoothPoly(
    ctx,
    [[594, 520], [678, 508], [672, 558], [590, 556]],
    makeGrad(ctx, 590, 508, 678, 558, ['#52525b', '#27272a']),
    OUT,
    2.4,
    0.16,
  );
  // Satin clutch cover housing + bolted perimeter ring
  const clutchG = ctx.createRadialGradient(576, 484, 6, 582, 492, 50);
  clutchG.addColorStop(0, '#5a5b65');
  clutchG.addColorStop(0.55, '#35363d');
  clutchG.addColorStop(1, '#1b1b20');
  ctx.fillStyle = clutchG;
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(582, 492, 50, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#a1a1aa';
  for (let bi = 0; bi < 6; bi++) {
    const ba = (bi / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(582 + Math.cos(ba) * 40, 492 + Math.sin(ba) * 40, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#71717a';
  ctx.beginPath();
  ctx.arc(582, 492, 11, 0, Math.PI * 2);
  ctx.fill();

  // Signature Supercharged red & silver impeller emblem framed openly beneath green trellis
  ctx.fillStyle = '#e4e4e7';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(556, 424, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(556, 424, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(556, 424, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Rear shock Ohlins yellow coil + reservoir peeking above swingarm
  smoothLimb(ctx, [[432, 376], [472, 468]], '#eab308', OUT, 16, 4);
  cylinderTube(ctx, [366, 394], [404, 394], 16, ['#fde047', '#ca8a04'], OUT, 3);

  // Single-sided gunmetal swingarm & chain run
  drawChainAndSprocket(ctx, KAWI_REF.rearX, KAWI_REF.rearY, 486, 514, 32, 15, '#a1a1aa');
  smoothPoly(
    ctx,
    [[272, 536], [462, 504], [486, 532], [290, 558]],
    makeGrad(ctx, 272, 504, 486, 558, ['#52525b', '#27272a', '#18181b']),
    OUT,
    3.6,
    0.22,
  );

  // Iconic Kawasaki Candy Lime Green tubular steel trellis frame
  cylinderTube(ctx, [486, 524], [456, 376], 13, kawiGreen, OUT, 3.2);
  cylinderTube(ctx, [456, 376], [584, 364], 13, kawiGreen, OUT, 3.2);
  cylinderTube(ctx, [584, 364], [734, 326], 14, kawiGreen, OUT, 3.2);
  cylinderTube(ctx, [486, 524], [584, 364], 11, kawiGreen, OUT, 3);
  cylinderTube(ctx, [456, 376], [534, 424], 11, kawiGreen, OUT, 3);
  cylinderTube(ctx, [534, 424], [584, 364], 11, kawiGreen, OUT, 3);
  cylinderTube(ctx, [534, 424], [664, 356], 11, kawiGreen, OUT, 3);
  cylinderTube(ctx, [584, 364], [664, 356], 11, kawiGreen, OUT, 3);
  cylinderTube(ctx, [664, 356], [734, 326], 11, kawiGreen, OUT, 3);
  cylinderTube(ctx, [404, 352], [456, 376], 12, kawiGreen, OUT, 3);

  // Smooth titanium mid-pipe sleeve transitioning seamlessly into brushed stainless megaphone canister
  smoothLimb(ctx, [[562, 582], [520, 556]], '#cbd5e1', OUT, 16, 4);
  smoothPoly(
    ctx,
    [[334, 434], [356, 412], [546, 554], [524, 584]],
    makeGrad(ctx, 334, 412, 546, 584, ['#ffffff', '#cbd5e1', '#71717a', '#3f3f46']),
    OUT,
    3.6,
    0.12,
  );
  drawSpecularHighlight(ctx, [[360, 428], [450, 494], [532, 556]], 0.5, 3.5);
  ctx.fillStyle = '#09090b';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(344, 423, 11, 20, 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Machined aluminum rearset footpeg bracket & heel guard
  smoothPoly(
    ctx,
    [[412, 404], [478, 424], [496, 508], [468, 514], [442, 456]],
    makeGrad(ctx, 412, 404, 496, 514, ['#f4f4f5', '#a1a1aa', '#71717a']),
    OUT,
    3.2,
    0.18,
  );
  smoothLimb(ctx, [[474, 502], [498, 502]], '#e4e4e7', OUT, 10, 3);

  // Sculpted matte-black / dark-chrome under-seat subframe & tail lower wing
  smoothPoly(
    ctx,
    [[296, 336], [462, 344], [446, 398], [326, 388]],
    makeGrad(ctx, 296, 336, 462, 398, ['#27272a', '#141418']),
    OUT,
    3.4,
    0.18,
  );

  // Razor-sharp H2R mirror-chrome tail cowling + raised solo cowl + red LED tail blade
  smoothPoly(
    ctx,
    [[188, 246], [264, 244], [340, 286], [406, 326], [344, 376], [244, 304]],
    makeGrad(ctx, 188, 244, 380, 376, chromeSilver),
    OUT,
    3.8,
    0.12,
  );
  smoothPoly(ctx, [[192, 250], [234, 284], [224, 294], [188, 258]], '#ef4444', OUT, 2.4, 0.12);
  drawSpecularHighlight(ctx, [[208, 252], [286, 282], [358, 322]], 0.5, 3.2);

  // Deeply scooped sportbike black leather rider saddle (supports GUTS cover + custom color)
  drawStyledSeat(
    ctx,
    [[334, 308], [412, 324], [486, 324], [496, 348], [406, 354], [336, 336]],
    {
      startX: 344,
      endX: 480,
      topY: (x) => (x < 412 ? 308 + ((x - 334) / 78) * 16 : 324),
      botY: (x) => 338 + ((x - 334) / 152) * 16,
      skew: 8,
      ribWidth: 7.5,
    },
    { x: 408, y: 338, angle: 0.08, scale: 0.96 },
    {
      defaultRamp: ['#27272a', '#111114'],
      stroke: OUT,
      lw: 3.4,
      roundness: 0.22,
      ...cos,
    },
  );

  // Muscular Ninja H2R mirror-chrome & obsidian sculpted fuel tank
  smoothPoly(
    ctx,
    [[476, 326], [514, 258], [596, 240], [684, 262], [744, 306], [682, 348], [564, 362], [484, 350]],
    makeGrad(
      ctx,
      510,
      240,
      686,
      362,
      customColorHex
        ? [shadeHex(customColorHex, -48), customColorHex, shadeHex(customColorHex, 50), shadeHex(customColorHex, -32), '#0f172a']
        : ['#18181b', '#64748b', '#f8fafc', '#334155', '#0f172a'],
    ),
    OUT,
    4,
    0.18,
  );
  smoothPoly(
    ctx,
    [[522, 266], [596, 248], [678, 268], [714, 296], [648, 306], [552, 290]],
    makeGrad(
      ctx,
      522,
      248,
      714,
      306,
      customColorHex ? [shadeHex(customColorHex, 60), customColorHex, shadeHex(customColorHex, -35)] : ['#ffffff', '#cbd5e1', '#64748b'],
    ),
    null,
    0,
    0.16,
  );
  ctx.save();
  ctx.translate(618, 284);
  ctx.rotate(0.18);
  ctx.font = '800 15px Outfit, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('Kawasaki', 0, 0);
  ctx.restore();

  // Tall aggressively raked tinted racing windscreen
  smoothPoly(
    ctx,
    [[772, 246], [820, 172], [900, 238], [848, 268]],
    makeGrad(ctx, 772, 172, 900, 268, ['rgba(248,250,252,0.88)', 'rgba(148,163,184,0.62)', 'rgba(15,23,42,0.85)']),
    OUT,
    3.2,
    0.14,
  );
  drawSpecularHighlight(ctx, [[818, 184], [852, 210], [882, 236]], 0.55, 3);

  // Inverted black/silver USD front fork tubes + silver fork-leg shroud
  cylinderTube(ctx, [786, 266], [876, 408 - fDrop * 0.5], 24, ['#3f3f46', '#18181b', '#09090b'], OUT, 4);
  cylinderTube(ctx, [876, 408 - fDrop * 0.5], [960, KAWI_REF.rearY - fDrop], 17, ['#f4f4f5', '#cbd5e1', '#64748b'], OUT, 3.2);
  smoothPoly(
    ctx,
    [[856, 404 - fDrop * 0.4], [890, 400 - fDrop * 0.4], [916, 466 - fDrop * 0.7], [886, 468 - fDrop * 0.7]],
    makeGrad(ctx, 856, 400, 916, 468, ['#e2e8f0', '#94a3b8']),
    OUT,
    2.6,
    0.14,
  );

  // Short carbon front fender hugging top of slick front tire
  smoothPoly(
    ctx,
    [[862, 412], [938, 394], [1024, 418], [948, 428], [878, 438]],
    makeGrad(ctx, 862, 394, 1024, 438, ['#64748b', '#27272a', '#0f172a']),
    OUT,
    3.4,
    0.18,
  );

  // Sharp faceted Ninja H2R nose cowling + carbon ram-air brow
  smoothPoly(
    ctx,
    [[744, 272], [848, 248], [954, 294], [1018, 344], [964, 376], [860, 368], [750, 330]],
    makeGrad(
      ctx,
      744,
      248,
      1018,
      376,
      customColorHex
        ? [shadeHex(customColorHex, -45), customColorHex, shadeHex(customColorHex, 52), shadeHex(customColorHex, -30)]
        : ['#1e293b', '#94a3b8', '#e2e8f0', '#334155'],
    ),
    OUT,
    3.8,
    0.12,
  );
  smoothPoly(
    ctx,
    [[828, 234], [912, 262], [1002, 328], [964, 338], [866, 274]],
    makeGrad(ctx, 828, 234, 1002, 338, ['#3f3f46', '#18181b']),
    OUT,
    3,
    0.12,
  );

  // Razor-faceted mirror-chrome side fairing sweeping backward to green trellis frame
  smoothPoly(
    ctx,
    [[704, 344], [834, 316], [936, 358], [886, 444], [794, 496], [734, 466], [728, 386]],
    makeGrad(ctx, 704, 316, 936, 496, chromeSilver),
    OUT,
    3.8,
    0.1,
  );
  // Lower carbon-fiber aero winglet blade jutting sharply out of fairing flank
  smoothPoly(
    ctx,
    [[780, 396], [898, 388], [908, 408], [790, 418]],
    makeGrad(ctx, 780, 388, 908, 418, ['#52525b', '#18181b']),
    OUT,
    2.8,
    0.12,
  );
  drawSpecularHighlight(ctx, [[752, 346], [836, 334], [916, 362]], 0.55, 3.2);
  ctx.save();
  ctx.translate(874, 304);
  ctx.rotate(0.24);
  ctx.font = 'italic 800 18px Outfit, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('Ninja', 0, 0);
  ctx.font = '900 11px Outfit, sans-serif';
  ctx.fillStyle = '#dc2626';
  ctx.fillText('H2R', 4, 12);
  ctx.restore();

  // Clip-on racing handlebars + lever + black grip
  smoothLimb(ctx, [[776, 264], [750, 282]], '#3f3f46', OUT, 11, 3);
  ctx.fillStyle = '#0c0c0e';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(746, 284, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawBikeStickers(
    ctx,
    cos?.stickers,
    {
      shroud: { x: 804, y: 396, ang: -0.18 },
      front_plate: { x: 890, y: 334, ang: 0.24 },
      rear_fender: { x: 304, y: 302, ang: 0.45 },
      frame: { x: 604, y: 294, ang: 0.16 },
      swingarm: { x: 382, y: 530, ang: -0.14 },
      seat_side: { x: 422, y: 338, ang: 0.04 },
    },
    1.52,
  );

  ctx.restore();

  const p = (x: number, y: number): [number, number] => [(x - KAWI_REF.rearX) * k, (y - KAWI_REF.rearY) * k];
  drawBlackRider(ctx, p(414, 326), p(490, 500), p(746, 284), 0.44, pose, helmetIndex, wheelAngle, r);
}

// Detailed smooth two-tone cream & matte-charcoal club Golf Cart with canopy cabin, curved armrest, steering wheel & alloy wheels
function drawGolfCartAndRider(
  ctx: CanvasRenderingContext2D,
  r: number,
  frontWheelRot: number,
  pose: RiderPose,
  helmetIndex: number,
  wheelAngle: number,
  frontComp = 0,
  chiBattery = false,
  customColorHex?: string,
  cos?: BikeCosmeticOpts,
): void {
  const k = r / GOLF_REF.tireR;
  const fDrop = frontComp / k;
  const OUT = '#111114';
  const creamBody = customColorHex ? makeColorRamp(customColorHex) : ['#f2f0ec', '#e4e1d9', '#cbc6bc'];
  const creamShade = customColorHex
    ? [customColorHex, shadeHex(customColorHex, -22), shadeHex(customColorHex, -46)]
    : ['#dad7cf', '#c4bfb4', '#a8a296'];
  const seatLeather = cos?.seatBaseColorHex ? makeColorRamp(cos.seatBaseColorHex) : ['#f2f0ec', '#e4e1d9', '#cbc6bc'];
  const charcoalTrim = ['#3f4047', '#27272d', '#16161a'];
  const darkSteel = ['#52525b', '#2e2f36', '#18181b'];

  const drawRoofAndInterior = () => {
    ctx.save();
    ctx.scale(k, k);
    ctx.translate(-GOLF_REF.rearX, -GOLF_REF.rearY);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Far-side dark inner rear canopy strut & far windshield pillar (adds genuine 3D cabin depth)
    smoothPoly(ctx, [[320, 144], [336, 144], [344, 314], [326, 314]], '#1b1b20', OUT, 2.4, 0.14);
    smoothLimb(ctx, [[654, 422], [608, 144]], '#27272d', OUT, 9, 3);

    // Rear lower cream body panel shaped above rear wheel arch (leaves rear tire 100% unobstructed)
    ctx.beginPath();
    ctx.moveTo(156, 514);
    ctx.lineTo(164, 418);
    ctx.quadraticCurveTo(170, 402, 200, 402);
    ctx.lineTo(436, 402);
    ctx.quadraticCurveTo(466, 402, 472, 426);
    ctx.lineTo(474, 520);
    ctx.lineTo(356, 520);
    ctx.arc(GOLF_REF.rearX, GOLF_REF.rearY, 108, -0.38, Math.PI + 0.42, true);
    ctx.closePath();
    ctx.fillStyle = makeGrad(ctx, 160, 402, 474, 520, creamBody);
    ctx.fill();
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3.4;
    ctx.stroke();
    drawSpecularHighlight(ctx, [[204, 412], [318, 410], [434, 412]], 0.55, 3.2);

    // Tail lamp recess on rear corner
    smoothPoly(ctx, [[162, 434], [180, 434], [180, 458], [162, 458]], '#b91c1c', OUT, 2.2, 0.18);

    // Sloped front cream hood cowl shaped above front wheel arch
    ctx.beginPath();
    ctx.moveTo(614, 480);
    ctx.lineTo(632, 424);
    ctx.quadraticCurveTo(656, 386, 684, 396);
    ctx.quadraticCurveTo(744, 420, 780, 464);
    ctx.lineTo(744, 472);
    ctx.arc(GOLF_REF.frontX, GOLF_REF.rearY, 108, -0.82, Math.PI + 0.62, true);
    ctx.closePath();
    ctx.fillStyle = makeGrad(ctx, 614, 390, 780, 480, creamBody);
    ctx.fill();
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3.4;
    ctx.stroke();
    drawSpecularHighlight(ctx, [[664, 402], [716, 424], [754, 452]], 0.5, 2.8);
    // Subtle flush front LED headlight bezel on cowl nose
    smoothPoly(ctx, [[742, 438], [774, 454], [768, 466], [734, 452]], '#e2e8f0', OUT, 2, 0.2);

    // Front wheel clean draw (unobstructed full tire & machined 6-spoke alloy dish)
    drawCleanMotoWheel(ctx, GOLF_REF.frontX, GOLF_REF.rearY - fDrop, GOLF_REF.tireR, frontWheelRot, {
      rimColor: '#e4e4e7',
      hubColor: '#52525b',
      spokeColor: '#d4d4d8',
      hideRotor: true,
      golfWheel: true,
    });

    // Continuous matte-charcoal bumper skirt, concentric wheel-arch flares, and flat floorboard sill
    ctx.beginPath();
    ctx.moveTo(142, 546);
    ctx.lineTo(146, 484);
    ctx.arc(GOLF_REF.rearX, GOLF_REF.rearY, 118, Math.PI + 0.55, -0.44, false);
    ctx.lineTo(612, 512);
    ctx.arc(GOLF_REF.frontX, GOLF_REF.rearY, 118, Math.PI + 0.44, -0.34, false);
    ctx.lineTo(830, 526);
    ctx.lineTo(824, 548);
    ctx.arc(GOLF_REF.frontX, GOLF_REF.rearY, 102, -0.14, Math.PI + 0.14, true);
    ctx.lineTo(616, 548);
    ctx.lineTo(354, 548);
    ctx.arc(GOLF_REF.rearX, GOLF_REF.rearY, 102, -0.14, Math.PI + 0.14, true);
    ctx.closePath();
    ctx.fillStyle = makeGrad(ctx, 142, 442, 830, 550, charcoalTrim);
    ctx.fill();
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3.4;
    ctx.stroke();

    // Dark recessed cabin floorboard deck & angled toeboard firewall
    smoothPoly(
      ctx,
      [[468, 496], [596, 496], [640, 434], [622, 424], [584, 482], [468, 482]],
      makeGrad(ctx, 468, 424, 640, 496, ['#27272a', '#141418']),
      OUT,
      3,
      0.16,
    );

    // Brake & accelerator floor pedals at front firewall
    smoothLimb(ctx, [[576, 500], [588, 470]], '#27272a', OUT, 7, 2.4);
    smoothPoly(ctx, [[576, 466], [598, 476], [594, 484], [572, 474]], '#52525b', OUT, 2, 0.2);

    // Rear bench seat charcoal side bolster shell & plush cream seat bottom
    smoothPoly(
      ctx,
      [[294, 304], [326, 304], [374, 396], [420, 432], [358, 438], [294, 408]],
      makeGrad(ctx, 294, 304, 420, 438, charcoalTrim),
      OUT,
      3.2,
      0.18,
    );
    // Plush seat cushion (supports GUTS cover + custom color)
    drawStyledSeat(
      ctx,
      [[342, 420], [452, 424], [472, 444], [456, 458], [344, 446]],
      {
        startX: 354,
        endX: 454,
        topY: () => 420,
        botY: () => 456,
        skew: 6,
        ribWidth: 6.5,
      },
      { x: 404, y: 440, angle: 0.04, scale: 0.85 },
      {
        defaultRamp: seatLeather,
        stroke: OUT,
        lw: 3.2,
        roundness: 0.26,
        ...cos,
      },
    );
    // Plush contoured backrest cushion
    smoothPoly(
      ctx,
      [[312, 292], [348, 286], [388, 376], [398, 424], [354, 428], [324, 356]],
      makeGrad(ctx, 312, 286, 398, 428, seatLeather),
      OUT,
      3.2,
      0.24,
    );
    // Optional ChiBattery power pack mounted cleanly inside lower under-seat battery bay
    if (chiBattery) {
      drawChiBatteryPack(ctx, 408, 424, 52, 74, 0);
    }
    // Subtle cushion bolster stitching line
    drawSpecularHighlight(ctx, [[334, 306], [362, 366], [376, 412]], 0.35, 2.2);

    // Near rear structural roof support pillar (canted neatly behind seat shell)
    smoothPoly(
      ctx,
      [[276, 138], [302, 138], [312, 408], [286, 408]],
      makeGrad(ctx, 276, 138, 312, 408, darkSteel),
      OUT,
      3.2,
      0.12,
    );

    // Front steering column & sculpted matte-black steering wheel
    smoothPoly(
      ctx,
      [[610, 386], [646, 390], [648, 432], [612, 432]],
      makeGrad(ctx, 610, 386, 648, 432, charcoalTrim),
      OUT,
      3,
      0.14,
    );
    smoothLimb(ctx, [[620, 404], [520, 336]], '#27272d', OUT, 11, 3.2);
    // Angled oval steering wheel rim & center horn hub
    ctx.save();
    ctx.translate(518, 334);
    ctx.rotate(-0.62);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#3f4047';
    ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#27272d';
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 4, 12, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Tinted translucent front windshield pane & near-side angled front roof strut
    smoothPoly(
      ctx,
      [[592, 146], [616, 146], [662, 396], [636, 396]],
      'rgba(226, 232, 240, 0.20)',
      'rgba(148, 163, 184, 0.45)',
      2,
      0.08,
    );
    smoothLimb(ctx, [[654, 422], [646, 382], [600, 140]], '#3f4047', OUT, 10, 3.2);

    // Extended smooth cream canopy roof with clean underside dark valance trim (ample headroom above rider!)
    smoothPoly(
      ctx,
      [[242, 132], [626, 132], [616, 148], [250, 148]],
      makeGrad(ctx, 242, 132, 626, 148, charcoalTrim),
      OUT,
      2.8,
      0.16,
    );
    smoothPoly(
      ctx,
      [[224, 124], [254, 98], [596, 98], [634, 122], [618, 138], [238, 138]],
      makeGrad(ctx, 224, 98, 634, 138, creamBody),
      OUT,
      3.4,
      0.24,
    );
    smoothPoly(
      ctx,
      [[264, 106], [588, 106], [604, 118], [248, 118]],
      makeGrad(
        ctx,
        264,
        106,
        604,
        118,
        customColorHex
          ? [shadeHex(customColorHex, 55), creamBody[0], creamShade[0]]
          : ['#ffffff', '#eceae4', creamShade[0]],
      ),
      null,
      0,
      0.2,
    );
    drawSpecularHighlight(ctx, [[274, 106], [430, 104], [580, 106]], 0.65, 3);

    ctx.restore();
  };

  drawRoofAndInterior();

  // Seated upright inside open golf-cart cabin with plenty of roof headroom, hands on wheel rim & foot on pedal
  const p = (x: number, y: number): [number, number] => [(x - GOLF_REF.rearX) * k, (y - GOLF_REF.rearY) * k];
  drawBlackRider(ctx, p(382, 422), p(562, 488), p(518, 334), 0.14, pose, helmetIndex, wheelAngle, r);

  // Foreground wrap-around matte-charcoal armrest layered cleanly in front of rider's hip
  ctx.save();
  ctx.scale(k, k);
  ctx.translate(-GOLF_REF.rearX, -GOLF_REF.rearY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  smoothPoly(
    ctx,
    [[352, 396], [418, 404], [462, 438], [446, 448], [406, 420], [346, 414]],
    makeGrad(ctx, 346, 396, 462, 448, ['#3f4047', '#27272d', '#18181b']),
    OUT,
    3,
    0.26,
  );
  drawSpecularHighlight(ctx, [[362, 402], [410, 410], [446, 434]], 0.25, 2.2);

  drawBikeStickers(
    ctx,
    cos?.stickers,
    {
      shroud: { x: 252, y: 444, ang: 0 },
      front_plate: { x: 702, y: 432, ang: 0.28 },
      rear_fender: { x: 196, y: 428, ang: 0 },
      frame: { x: 422, y: 118, ang: 0 },
      swingarm: { x: 526, y: 526, ang: 0 },
      seat_side: { x: 356, y: 360, ang: 0.22 },
    },
    1.15,
  );

  ctx.restore();
}

// Smooth detailed Batcycle modeled on the matte-black & 24K gold Batcycle with twin bat-ear cowl and oval Bat crest
function drawBatBikeAndRider(
  ctx: CanvasRenderingContext2D,
  r: number,
  frontRot: number,
  colors: BikeColors | undefined,
  pose: RiderPose,
  helmetIndex: number,
  wheelAngle: number,
  frontComp: number,
  chiBattery = false,
  customColorHex?: string,
  cos?: BikeCosmeticOpts,
): void {
  const k = r / BAT_BIKE_REF.tireR;
  const OUT = '#050507';
  const fDrop = frontComp * 1.4;
  const goldAccent = customColorHex || colors?.accent || '#eab308';
  const carbonStops = customColorHex
    ? makeColorRamp(shadeHex(customColorHex, -65))
    : ['#363842', '#1d1e24', '#0b0c0f'];
  const armorDark = ['#272830', '#16171c', '#09090c'];

  ctx.save();
  ctx.scale(k, k);
  ctx.translate(-BAT_BIKE_REF.rearX, -BAT_BIKE_REF.rearY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Chunky Batcycle front wheel w/ 24K gold turbine spokes & gold drilled disc rotor
  drawCleanMotoWheel(ctx, BAT_BIKE_REF.frontX, BAT_BIKE_REF.rearY - fDrop, BAT_BIKE_REF.tireR, frontRot, {
    rimColor: goldAccent,
    hubColor: goldAccent,
    spokeColor: shadeHex(goldAccent, 18),
    rotorRadius: 68,
    batCycleWheel: true,
    caliper: { angle: 2.35, color: '#52525b' },
  });

  // Heavy matte-black sculpted belly pan & turbine block
  smoothPoly(
    ctx,
    [[480, 520], [520, 566], [678, 568], [730, 496], [684, 396], [516, 404]],
    makeGrad(ctx, 480, 396, 730, 568, ['#2d2e36', '#18191e', '#09090b']),
    OUT,
    3.8,
    0.2,
  );
  // Subtle gold trim vent accent along lower belly cowling
  smoothLimb(ctx, [[542, 542], [656, 540]], goldAccent, OUT, 7, 2);

  // Sculpted twin black exhaust headers wrapping cleanly back into dual short cannon pipes
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(648, 434);
  ctx.bezierCurveTo(632, 488, 544, 526, 466, 498);
  ctx.lineTo(418, 468);
  ctx.stroke();
  ctx.strokeStyle = makeGrad(ctx, 418, 434, 648, 526, ['#52525b', '#27272a', '#111114']);
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(648, 434);
  ctx.bezierCurveTo(632, 488, 544, 526, 466, 498);
  ctx.lineTo(418, 468);
  ctx.stroke();

  // Heavy armored single-sided rear swingarm & gold rear trim fin
  smoothPoly(
    ctx,
    [[254, 496], [434, 444], [484, 462], [472, 514], [286, 544]],
    makeGrad(ctx, 254, 444, 484, 544, armorDark),
    OUT,
    3.8,
    0.22,
  );
  smoothLimb(ctx, [[304, 522], [430, 490]], goldAccent, OUT, 6, 1.8);

  // Muscular carbon tail hump & armored rear fender hugging upper rear tire
  smoothPoly(
    ctx,
    [[208, 356], [288, 326], [374, 342], [432, 376], [362, 416], [244, 388]],
    makeGrad(ctx, 208, 326, 432, 416, carbonStops),
    OUT,
    3.8,
    0.26,
  );
  smoothLimb(ctx, [[236, 372], [320, 348]], goldAccent, null, 4.5, 0);

  // Deeply bucketed Batcycle saddle (supports GUTS cover + custom colors)
  drawStyledSeat(
    ctx,
    [[346, 336], [420, 352], [496, 346], [516, 384], [424, 396], [344, 368]],
    {
      startX: 356,
      endX: 492,
      topY: (x) => (x < 420 ? 336 + ((x - 346) / 74) * 16 : 350),
      botY: (x) => 368 + ((x - 346) / 150) * 24,
      skew: 9,
      ribWidth: 8,
    },
    { x: 422, y: 372, angle: 0.06, scale: 0.96 },
    {
      defaultRamp: ['#27272a', '#141418', '#09090b'],
      stroke: OUT,
      lw: 3.4,
      roundness: 0.24,
      ...cos,
    },
  );

  // Aggressive sculpted matte-black Bat-Armor tank & flared side shroud + bright yellow/gold oval Bat crest
  smoothPoly(
    ctx,
    [[486, 338], [546, 266], [658, 252], [756, 286], [734, 372], [652, 434], [552, 412], [500, 372]],
    makeGrad(ctx, 486, 252, 756, 434, carbonStops),
    OUT,
    4,
    0.22,
  );
  // Diagonal tactical vent louvers along shroud flank
  ctx.strokeStyle = '#3f3f46';
  ctx.lineWidth = 3.2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(644 + i * 11, 294);
    ctx.lineTo(632 + i * 11, 346);
    ctx.stroke();
  }
  drawSpecularHighlight(ctx, [[542, 276], [628, 266], [712, 286]], 0.35, 3);

  // Optional ChiBattery power core on tank flank
  if (chiBattery) {
    drawChiBatteryPack(ctx, 514, 314, 70, 114, 0.1);
  } else {
    // Iconic gold/yellow Bat Emblem Badge centered on armored tank shroud
    ctx.save();
    ctx.translate(612, 344);
    ctx.rotate(0.08);
    ctx.fillStyle = goldAccent;
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 44, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(6, -21);
    ctx.lineTo(10, -8);
    ctx.quadraticCurveTo(24, -17, 36, -5);
    ctx.quadraticCurveTo(26, 4, 15, 9);
    ctx.quadraticCurveTo(7, 5, 0, 18);
    ctx.quadraticCurveTo(-7, 5, -15, 9);
    ctx.quadraticCurveTo(-26, 4, -36, -5);
    ctx.quadraticCurveTo(-24, -17, -10, -8);
    ctx.lineTo(-6, -21);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Twin pointed Bat-Ear cowl blades rising cleanly above the nose fairing (signature silhouette from photo!)
  smoothPoly(
    ctx,
    [[688, 250], [716, 148], [744, 198], [732, 254]],
    makeGrad(ctx, 688, 148, 744, 254, ['#27272a', '#111114']),
    OUT,
    3.2,
    0.16,
  );
  smoothPoly(
    ctx,
    [[744, 254], [790, 142], [810, 212], [790, 266]],
    makeGrad(ctx, 744, 142, 810, 266, ['#3f3f46', '#18181b']),
    OUT,
    3.4,
    0.16,
  );

  // Heavy USD matte-black front fork tubes & front fender cowl
  cylinderTube(ctx, [750, 272], [818, 410 - fDrop * 0.5], 28, ['#3f3f46', '#18181b', '#09090b'], OUT, 4);
  cylinderTube(ctx, [818, 410 - fDrop * 0.5], [860, BAT_BIKE_REF.rearY - fDrop], 22, ['#52525b', '#27272a'], OUT, 3.5);
  // Angular headlight cowl
  smoothPoly(
    ctx,
    [[724, 248], [826, 264], [872, 314], [794, 338], [734, 304]],
    makeGrad(ctx, 724, 248, 872, 338, armorDark),
    OUT,
    3.6,
    0.18,
  );
  // Razor white LED slit eye inside cowl
  smoothPoly(ctx, [[824, 286], [858, 296], [846, 304], [816, 294]], '#f8fafc', OUT, 1.8, 0.15);

  // Swept-back clip-on Batcycle bars & grip
  smoothLimb(ctx, [[724, 266], [674, 268]], '#27272a', OUT, 13, 3.2);
  ctx.fillStyle = '#09090b';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(668, 268, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawBikeStickers(
    ctx,
    cos?.stickers,
    {
      shroud: { x: 612, y: 344, ang: 0.08 },
      front_plate: { x: 786, y: 288, ang: 0.34 },
      rear_fender: { x: 298, y: 364, ang: -0.22 },
      frame: { x: 586, y: 494, ang: -0.05 },
      swingarm: { x: 374, y: 492, ang: -0.22 },
      seat_side: { x: 432, y: 372, ang: 0.04 },
    },
    1.42,
  );

  ctx.restore();

  const bp = (x: number, y: number): [number, number] => [(x - BAT_BIKE_REF.rearX) * k, (y - BAT_BIKE_REF.rearY) * k];
  drawBlackRider(ctx, bp(414, 344), bp(498, 496), bp(668, 268), 0.42, pose, helmetIndex, wheelAngle, r);
}

// Smooth detailed 1989 Turbine Batmobile with nose jet cone, wraparound smoked windshield, silver turbine pipes & bat-wing tail fins
function drawBatmobileAndRider(
  ctx: CanvasRenderingContext2D,
  r: number,
  frontRot: number,
  colors: BikeColors | undefined,
  pose: RiderPose,
  helmetIndex: number,
  wheelAngle: number,
  frontComp: number,
  chiBattery = false,
  customColorHex?: string,
  cos?: BikeCosmeticOpts,
): void {
  const k = r / BATMOBILE_REF.tireR;
  const OUT = '#050507';
  const fDrop = frontComp * 1.1;
  const trimAccent = customColorHex || colors?.accent;
  const gunmetalRamp = customColorHex
    ? makeColorRamp(shadeHex(customColorHex, -52))
    : ['#4b4d58', '#292a32', '#121318'];
  const darkStealth = ['#2b2c34', '#18191e', '#09090c'];

  const drawHull = () => {
    ctx.save();
    ctx.scale(k, k);
    ctx.translate(-BATMOBILE_REF.rearX, -BATMOBILE_REF.rearY);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Front turbine Batmobile wheel w/ bat center cap
    drawCleanMotoWheel(ctx, BATMOBILE_REF.frontX, BATMOBILE_REF.rearY - fDrop, BATMOBILE_REF.tireR, frontRot, {
      rimColor: trimAccent || '#52525b',
      hubColor: '#27272a',
      spokeColor: '#71717a',
      hideRotor: true,
      batmobileWheel: true,
    });

    // Long sculpted satin-gunmetal 1989 Batmobile monocoque fuselage (wheel arches clear both tires cleanly)
    ctx.beginPath();
    ctx.moveTo(156, 540);
    ctx.arc(BATMOBILE_REF.rearX, BATMOBILE_REF.rearY, 122, Math.PI, 0, false);
    ctx.lineTo(800, 540);
    ctx.arc(BATMOBILE_REF.frontX, BATMOBILE_REF.rearY, 122, Math.PI, 0, false);
    ctx.lineTo(1086, 540);
    ctx.quadraticCurveTo(1118, 494, 1084, 444);
    ctx.quadraticCurveTo(1006, 396, 886, 386);
    ctx.lineTo(758, 382);
    ctx.quadraticCurveTo(646, 376, 588, 336);
    ctx.quadraticCurveTo(494, 294, 408, 304);
    ctx.quadraticCurveTo(366, 338, 326, 358);
    ctx.lineTo(148, 396);
    ctx.lineTo(132, 488);
    ctx.closePath();
    ctx.fillStyle = makeGrad(ctx, 180, 304, 1060, 540, gunmetalRamp);
    ctx.fill();
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Specular satin highlight running full length of long hood and rear quarter fender
    drawSpecularHighlight(ctx, [[340, 376], [760, 392], [1052, 434]], 0.38, 4);

    // Jutting central Jet Turbine Nose Cone protruding between front split fenders
    smoothPoly(
      ctx,
      [[1042, 444], [1124, 466], [1142, 486], [1120, 508], [1038, 514]],
      makeGrad(ctx, 1038, 444, 1142, 514, ['#52525b', '#1c1d22', '#09090b']),
      OUT,
      3.5,
      0.24,
    );
    ctx.fillStyle = '#09090b';
    ctx.strokeStyle = '#71717a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(1062, 480, 20, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Red corner intake marker slit at nose tip
    smoothPoly(ctx, [[1056, 514], [1096, 514], [1090, 526], [1052, 526]], '#b91c1c', OUT, 2, 0.16);

    // Flared rocker sill + wheel-arch lip flares in matte obsidian
    smoothPoly(
      ctx,
      [[388, 534], [798, 534], [798, 558], [388, 558]],
      makeGrad(ctx, 388, 534, 798, 558, darkStealth),
      OUT,
      3.2,
      0.16,
    );
    if (trimAccent) {
      smoothLimb(ctx, [[400, 546], [786, 546]], trimAccent, null, 4, 0);
    }

    // Intricate brushed chrome/silver Side Turbine Manifold Pipes & circular side jet intake (signature detail from photo!)
    smoothPoly(
      ctx,
      [[618, 466], [734, 442], [744, 468], [628, 496]],
      makeGrad(ctx, 618, 442, 744, 496, ['#f4f4f5', '#a1a1aa', '#52525b']),
      OUT,
      2.6,
      0.14,
    );
    smoothLimb(ctx, [[626, 488], [728, 464]], '#e4e4e7', OUT, 7, 2);
    smoothLimb(ctx, [[642, 502], [734, 476]], '#94a3b8', OUT, 6, 2);
    // Circular jet side-intake duct behind front cockpit
    ctx.fillStyle = '#09090b';
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(544, 452, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Vertical cooling gill louvers ahead of rear wheel arch
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 3.2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(416 + i * 16, 444);
      ctx.lineTo(410 + i * 16, 508);
      ctx.stroke();
    }

    // Iconic scalloped Bat-Wing Tail Fins curving backward over rear quarter panel
    smoothPoly(
      ctx,
      [[272, 378], [218, 304], [134, 288], [164, 330], [140, 358], [168, 392], [148, 424], [254, 412]],
      makeGrad(ctx, 134, 288, 272, 424, ['#3b3c46', '#1c1d24', '#09090b']),
      OUT,
      3.6,
      0.14,
    );
    if (trimAccent) {
      smoothLimb(ctx, [[222, 314], [146, 298]], trimAccent, null, 4, 0);
    }

    // Sliding Batmobile cockpit cowl + smoked wraparound windshield
    smoothPoly(
      ctx,
      [[396, 306], [476, 294], [556, 314], [612, 356], [568, 374], [432, 368]],
      makeGrad(ctx, 396, 294, 612, 374, darkStealth),
      OUT,
      3.6,
      0.24,
    );
    smoothPoly(
      ctx,
      [[540, 326], [608, 354], [574, 370], [520, 358]],
      makeGrad(ctx, 520, 326, 608, 370, ['rgba(226,232,240,0.68)', 'rgba(100,116,139,0.55)', 'rgba(15,23,42,0.88)']),
      OUT,
      2.6,
      0.16,
    );

    // Optional ChiBattery power core mounted beside cockpit turbine bay
    if (chiBattery) {
      drawChiBatteryPack(ctx, 646, 394, 64, 96, 0.06);
    }

    // Batmobile cockpit seat cushion (supports GUTS cover + custom color)
    drawStyledSeat(
      ctx,
      [[428, 384], [524, 390], [534, 418], [426, 416]],
      {
        startX: 436,
        endX: 520,
        topY: () => 384,
        botY: () => 418,
        skew: 7,
        ribWidth: 7,
      },
      { x: 478, y: 402, angle: 0.02, scale: 0.88 },
      {
        defaultRamp: ['#27272a', '#141418'],
        stroke: OUT,
        lw: 3,
        roundness: 0.24,
        ...cos,
      },
    );

    ctx.restore();
  };

  drawHull();

  // Batman rider seated low in cockpit gripping steering yoke
  const mp = (x: number, y: number): [number, number] => [(x - BATMOBILE_REF.rearX) * k, (y - BATMOBILE_REF.rearY) * k];
  drawBlackRider(ctx, mp(468, 394), mp(616, 488), mp(568, 344), 0.18, pose, helmetIndex, wheelAngle, r);

  // Foreground cockpit canopy rim & stickers rendered cleanly on outer shell
  ctx.save();
  ctx.scale(k, k);
  ctx.translate(-BATMOBILE_REF.rearX, -BATMOBILE_REF.rearY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  smoothPoly(
    ctx,
    [[416, 368], [556, 374], [612, 392], [588, 414], [420, 404]],
    makeGrad(ctx, 416, 368, 612, 414, ['#2e303a', '#16171c']),
    OUT,
    3,
    0.2,
  );

  drawBikeStickers(
    ctx,
    cos?.stickers,
    {
      shroud: { x: 830, y: 434, ang: 0.04 },
      front_plate: { x: 966, y: 438, ang: 0.16 },
      rear_fender: { x: 194, y: 368, ang: -0.18 },
      frame: { x: 694, y: 416, ang: 0 },
      swingarm: { x: 470, y: 504, ang: 0 },
      seat_side: { x: 492, y: 392, ang: 0 },
    },
    1.35,
  );

  ctx.restore();
}

export function drawRearWheelForBike(
  ctx: CanvasRenderingContext2D,
  bike: BikeSpec,
  rot: number,
): void {
  const r = bike.wheelRadius;
  if (bike.styleType === 'slate_ebike') {
    drawCleanMotoWheel(ctx, 0, 0, r, rot, {
      rimColor: '#94a3b8',
      hubColor: '#64748b',
      spokeColor: '#cbd5e1',
      rotorRadius: 42,
      knobs: 30,
    });
  } else if (bike.styleType === 'stark_varg') {
    drawCleanMotoWheel(ctx, 0, 0, r, rot, {
      rimColor: '#18181b',
      rimPinColor: bike.colors?.accent || '#52525b',
      hubColor: '#52525b',
      spokeColor: '#a1a1aa',
      rotorRadius: 44,
      knobs: 34,
    });
  } else if (bike.styleType === 'surron') {
    drawCleanMotoWheel(ctx, 0, 0, r, rot, {
      rimColor: '#111114',
      hubColor: '#18181b',
      spokeColor: '#27272a',
      hideRotor: true,
      knobs: 0,
    });
  } else if (bike.styleType === 'ebox_pit') {
    drawCleanMotoWheel(ctx, 0, 0, r, rot, {
      rimColor: '#18181b',
      hubColor: '#27272a',
      spokeColor: '#383840',
      rotorRadius: 36,
      fatTire: true,
      caliper: { angle: -2.5, color: '#9ca3af' },
    });
  } else if (bike.styleType === 'kawasaki') {
    drawCleanMotoWheel(ctx, 0, 0, r, rot, {
      rimColor: '#18181b',
      rimPinColor: '#d4d4d8',
      hubColor: '#3f3f46',
      spokeColor: '#e4e4e7',
      rotorRadius: 48,
      sportStar: true,
      caliper: { angle: 1.55, color: '#d4d4d8' },
    });
  } else if (bike.styleType === 'golf_cart') {
    drawCleanMotoWheel(ctx, 0, 0, r, rot, {
      rimColor: '#e4e4e7',
      hubColor: '#52525b',
      spokeColor: '#d4d4d8',
      hideRotor: true,
      golfWheel: true,
    });
  } else if (bike.styleType === 'bat_bike') {
    const g = bike.colors?.accent || '#eab308';
    drawCleanMotoWheel(ctx, 0, 0, r, rot, {
      rimColor: g,
      hubColor: g,
      spokeColor: shadeHex(g, 18),
      rotorRadius: 56,
      batCycleWheel: true,
      caliper: { angle: 1.7, color: '#52525b' },
    });
  } else if (bike.styleType === 'batmobile') {
    drawCleanMotoWheel(ctx, 0, 0, r, rot, {
      rimColor: bike.colors?.accent || '#52525b',
      hubColor: '#27272a',
      spokeColor: '#71717a',
      hideRotor: true,
      batmobileWheel: true,
    });
  } else if (bike.styleType === 'dirtbike') {
    drawCleanMotoWheel(ctx, 0, 0, r, rot, {
      rimColor: '#9ca3af',
      rimPinColor: '#e4e4e7',
      hubColor: '#52525b',
      spokeColor: '#27272a',
      rotorRadius: 42,
      knobs: 30,
      caliper: { angle: -2.5, color: '#9ca3af' },
    });
  } else if (bike.styleType === 'mtb_300') {
    drawCleanMotoWheel(ctx, 0, 0, r, rot, {
      rimColor: '#27272a',
      hubColor: '#7c3aed',
      spokeColor: '#cbd5e1',
      rotorRadius: 36,
      knobs: 28,
    });
  } else {
    drawCleanMotoWheel(ctx, 0, 0, r, rot, {
      rimColor: '#eab308',
      hubColor: '#16a34a',
      spokeColor: '#cbd5e1',
      rotorRadius: 34,
      knobs: 24,
    });
  }
}

export function renderBikeAndRider(params: RenderBikeParams): void {
  const {
    ctx,
    bike,
    wheelAngle,
    rearWheelRot,
    frontWheelRot,
    pose,
    helmetIndex,
    normalRider,
    suspension,
    chiBattery,
    customColorHex,
    gutsSeat,
    seatBaseColorHex,
    seatRibColorHex,
    stickers,
  } = params;
  const r = bike.wheelRadius;
  const rearComp = suspension ? suspension.rearComp : 0;
  const frontComp = suspension ? suspension.frontComp : 0;
  const showChi = !!chiBattery && supportsChiBattery(bike);
  const cos: BikeCosmeticOpts = {
    gutsSeat,
    seatBaseColorHex,
    seatRibColorHex,
    stickers,
  };

  drawRearWheelForBike(ctx, bike, rearWheelRot);

  ctx.save();
  ctx.translate(0, rearComp * 0.55);
  ctx.rotate(-wheelAngle);

  const fRot = frontWheelRot - wheelAngle;
  if (bike.styleType === 'slate_ebike') {
    drawSlateBikeAndRider(ctx, r, fRot, pose, helmetIndex, wheelAngle, frontComp, showChi, customColorHex, cos);
  } else if (bike.styleType === 'corn_ebike') {
    drawCornBikeAndRider(
      ctx,
      r,
      fRot,
      pose,
      helmetIndex,
      normalRider,
      wheelAngle,
      frontComp,
      showChi,
      customColorHex,
      cos,
    );
  } else if (bike.styleType === 'mtb_300') {
    drawMtbBikeAndRider(ctx, r, fRot, pose, helmetIndex, wheelAngle, frontComp, showChi, customColorHex, cos);
  } else if (bike.styleType === 'stark_varg') {
    drawVargBikeAndRider(
      ctx,
      r,
      fRot,
      bike.colors,
      pose,
      helmetIndex,
      wheelAngle,
      frontComp,
      showChi,
      customColorHex,
      cos,
    );
  } else if (bike.styleType === 'surron') {
    drawSurronBikeAndRider(ctx, r, fRot, pose, helmetIndex, wheelAngle, frontComp, showChi, customColorHex, cos);
  } else if (bike.styleType === 'ebox_pit') {
    drawEboxPitBikeAndRider(ctx, r, fRot, pose, helmetIndex, wheelAngle, frontComp, showChi, customColorHex, cos);
  } else if (bike.styleType === 'kawasaki') {
    drawKawiBikeAndRider(ctx, r, fRot, pose, helmetIndex, wheelAngle, frontComp, customColorHex, cos);
  } else if (bike.styleType === 'golf_cart') {
    drawGolfCartAndRider(ctx, r, fRot, pose, helmetIndex, wheelAngle, frontComp, showChi, customColorHex, cos);
  } else if (bike.styleType === 'bat_bike') {
    drawBatBikeAndRider(
      ctx,
      r,
      fRot,
      bike.colors,
      pose,
      helmetIndex,
      wheelAngle,
      frontComp,
      showChi,
      customColorHex,
      cos,
    );
  } else if (bike.styleType === 'batmobile') {
    drawBatmobileAndRider(
      ctx,
      r,
      fRot,
      bike.colors,
      pose,
      helmetIndex,
      wheelAngle,
      frontComp,
      showChi,
      customColorHex,
      cos,
    );
  } else {
    drawCrfBikeAndRider(ctx, r, fRot, pose, helmetIndex, wheelAngle, frontComp, customColorHex, cos);
  }

  ctx.restore();
}

export function getBikeTailTip(bike: BikeSpec, angle: number): { x: number; y: number } {
  const ref =
    bike.styleType === 'dirtbike'
      ? { px: 188 - CRF_REF.rearX, py: 250 - CRF_REF.rearY, k: bike.wheelRadius / CRF_REF.tireR }
      : bike.styleType === 'mtb_300'
        ? { px: -30, py: -90, k: bike.wheelRadius / MTB_REF.tireR }
        : bike.styleType === 'corn_ebike'
          ? { px: -12, py: -52, k: bike.wheelRadius / 42 }
          : bike.styleType === 'stark_varg'
            ? { px: 405 - VARG_REF.rearX, py: 325 - VARG_REF.rearY, k: bike.wheelRadius / VARG_REF.tireR }
            : bike.styleType === 'surron'
              ? { px: 192 - SURRON_REF.rearX, py: 212 - SURRON_REF.rearY, k: bike.wheelRadius / SURRON_REF.tireR }
              : bike.styleType === 'ebox_pit'
                ? { px: 136 - EBOX_REF.rearX, py: 250 - EBOX_REF.rearY, k: bike.wheelRadius / EBOX_REF.tireR }
                : bike.styleType === 'kawasaki'
                  ? { px: 190 - KAWI_REF.rearX, py: 248 - KAWI_REF.rearY, k: bike.wheelRadius / KAWI_REF.tireR }
                  : bike.styleType === 'golf_cart'
                    ? { px: 158 - GOLF_REF.rearX, py: 540 - GOLF_REF.rearY, k: bike.wheelRadius / GOLF_REF.tireR }
                    : bike.styleType === 'bat_bike'
                      ? { px: 208 - BAT_BIKE_REF.rearX, py: 356 - BAT_BIKE_REF.rearY, k: bike.wheelRadius / BAT_BIKE_REF.tireR }
                      : bike.styleType === 'batmobile'
                        ? { px: 134 - BATMOBILE_REF.rearX, py: 358 - BATMOBILE_REF.rearY, k: bike.wheelRadius / BATMOBILE_REF.tireR }
                        : { px: 342 - SLATE_REF.rearX, py: 340 - SLATE_REF.rearY, k: bike.wheelRadius / SLATE_REF.tireR };
  const px = ref.px * ref.k;
  const py = ref.py * ref.k;
  return {
    x: px * Math.cos(angle) + py * Math.sin(angle),
    y: -px * Math.sin(angle) + py * Math.cos(angle),
  };
}
