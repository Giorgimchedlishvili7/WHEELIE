import { HELMETS } from './config';
import type { BikeColors, BikeSpec, RiderPose, SuspensionState } from './types';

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
}

const SLATE_REF = { rearX: 322, rearY: 530, frontX: 770, tireR: 95 };
const CRF_REF = { rearX: 310, rearY: 640, frontX: 1045, tireR: 174 };
const VARG_REF = { rearX: 497, rearY: 590, frontX: 1040, tireR: 131 };
const SURRON_REF = { rearX: 255, rearY: 445, frontX: 835, tireR: 128 };
const EBOX_REF = { rearX: 224, rearY: 448, frontX: 696, tireR: 108 };
const MTB_REF = { rearX: 217, rearY: 214, frontX: 473, tireR: 72 };
const CORN_REF = { wb: 190, tireR: 42 };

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

  // Smooth rounded tire lugs (skipped for supermoto slick or fat pit tires)
  const knobCount = opts.fatTire ? 0 : (opts.knobs ?? 30);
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

  if (opts.fatTire) {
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

    // Clean laced spokes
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
  const nextAnkle = pose.fSeat ? lerp2(ankle, [seatHip[0] - 4, seatHip[1] - 9], pose.fSeat) : ankle;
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
  const G = { x: (grip[0] - nextHip[0]) / kv, y: (grip[1] - nextHip[1]) / kv };

  // Leg IK (knee bends forward cleanly)
  const dA = Math.hypot(A.x, A.y) || 1;
  const T = Math.max(230, dA * 1.06);
  const la = T * 0.42;
  const lb = T * 0.58;
  const ux = A.x / dA;
  const uy = A.y / dA;
  const along = (la * la - lb * lb + dA * dA) / (2 * dA);
  const hh = Math.sqrt(Math.max(0, la * la - along * along));
  const knee = { x: ux * along + uy * hh, y: uy * along - ux * hh };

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

  // Far-side grey leg & black shoe silhouette peeking behind front leg
  smoothLimb(ctx, [[12, -16], [knee.x + 14, knee.y - 26], [A.x + 8, A.y - 10]], '#6d6f77', OUT, 42, 7);
  ctx.save();
  ctx.translate(A.x + 6, A.y - 8);
  smoothPoly(ctx, [[-28, 4], [8, -10], [28, 12], [22, 34], [-26, 30]], '#121215', OUT, 3, 0.25);
  ctx.restore();

  // Near grey riding pants
  smoothLimb(
    ctx,
    [[0, 0], [knee.x, knee.y], [A.x, A.y]],
    makeGrad(ctx, 0, -40, 80, 180, ['#9a9ca3', '#8b8d94', '#76787f']),
    OUT,
    52,
    8,
  );

  // Clean solid black riding shoe
  ctx.save();
  ctx.translate(A.x, A.y);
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

  // Near Arm holding handlebar (rendered over torso & thigh)
  const W = { x: G.x - 9, y: G.y + 3 };
  const dx = W.x - S.x;
  const dy = W.y - S.y;
  const d = Math.hypot(dx, dy) || 1;
  const total = Math.max(164, d * 1.12);
  const half = total / 2;
  const px = -dy / d;
  const py = dx / d;
  const eh = Math.sqrt(Math.max(0, half * half - (d / 2) * (d / 2)));
  const E = { x: S.x + dx / 2 + px * eh, y: S.y + dy / 2 + py * eh };
  drawArm(S, E, W, G.x, G.y, 13, 11, Math.atan2(G.y - E.y, G.x - E.x), SKIN, 46);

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
  const nextAnkle = pose.fSeat ? lerp2(ankle, [seatHip[0] - 4, seatHip[1] - 9], pose.fSeat) : ankle;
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
  const G = { x: (grip[0] - nextHip[0]) / kv, y: (grip[1] - nextHip[1]) / kv };

  const dA = Math.hypot(A.x, A.y) || 1;
  const T = Math.max(230, dA * 1.06);
  const la = T * 0.42;
  const lb = T * 0.58;
  const ux = A.x / dA;
  const uy = A.y / dA;
  const along = (la * la - lb * lb + dA * dA) / (2 * dA);
  const hh = Math.sqrt(Math.max(0, la * la - along * along));
  const knee = { x: ux * along + uy * hh, y: uy * along - ux * hh };
  smoothLimb(ctx, [[0, 0], [knee.x, knee.y], [A.x, A.y]], YEL, INK, 34, 8);

  ctx.save();
  ctx.translate(A.x, A.y);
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

function drawSlateBikeAndRider(
  ctx: CanvasRenderingContext2D,
  r: number,
  frontRot: number,
  pose: RiderPose,
  helmetIndex: number,
  wheelAngle: number,
  frontComp: number,
): void {
  const k = r / SLATE_REF.tireR;
  const OUT = '#0f172a';
  const fDrop = frontComp * 1.4;

  ctx.save();
  ctx.scale(k, k);
  ctx.translate(-SLATE_REF.rearX, -SLATE_REF.rearY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Front wheel
  drawCleanMotoWheel(ctx, SLATE_REF.frontX, SLATE_REF.rearY - fDrop, SLATE_REF.tireR, frontRot, {
    rimColor: '#94a3b8',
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
  smoothLimb(ctx, [[466, 428], [450, 470]], '#f8fafc', '#475569', 8, 2);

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

  // Sculpted black tail & seat
  smoothPoly(
    ctx,
    [[386, 346], [444, 348], [522, 368], [560, 372], [562, 420], [520, 438], [494, 414], [440, 392], [404, 372]],
    makeGrad(ctx, 390, 346, 560, 438, ['#27272a', '#18181b', '#09090b']),
    OUT,
    3.2,
    0.26,
  );
  smoothPoly(ctx, [[344, 341], [400, 346], [394, 362], [378, 352]], '#f8fafc', OUT, 2.5, 0.28);

  // Frame block
  smoothPoly(
    ctx,
    [[520, 368], [588, 350], [616, 364], [602, 404], [560, 424], [540, 402]],
    makeGrad(ctx, 520, 350, 616, 424, ['#3f3f46', '#27272a']),
    OUT,
    3.2,
    0.24,
  );

  // Smooth sculpted white battery shroud
  smoothPoly(
    ctx,
    [[545, 392], [566, 372], [642, 348], [660, 360], [630, 440], [606, 500], [582, 526], [522, 546], [498, 520], [514, 470], [534, 420]],
    makeGrad(ctx, 500, 348, 660, 546, ['#ffffff', '#e2e8f0', '#cbd5e1']),
    OUT,
    3.2,
    0.26,
  );
  drawSpecularHighlight(ctx, [[566, 374], [614, 358], [648, 360]], 0.75, 3);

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
  ctx.fillStyle = '#0f172a';
  ctx.font = 'italic 700 22px "Brush Script MT", "Segoe Script", cursive';
  ctx.fillText('Slate', 0, 0);
  ctx.restore();

  // Front fork (telescopes cleanly with frontComp)
  cylinderTube(ctx, [646, 328], [714, 430 - fDrop * 0.5], 21, ['#eab308', '#ca8a04', '#854d0e'], '#422006', 4);
  smoothLimb(ctx, [[656, 372], [690, 388]], '#18181b', OUT, 13, 3);
  smoothPoly(
    ctx,
    [[700, 408 - fDrop * 0.5], [724, 402 - fDrop * 0.5], [790, 544 - fDrop], [764, 558 - fDrop]],
    makeGrad(ctx, 700, 402, 790, 558, ['#ffffff', '#e2e8f0']),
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
): void {
  const k = r / VARG_REF.tireR;
  const OUT = '#09090b';
  const C: BikeColors = {
    body: '#18181b',
    fender: '#141417',
    swing: '#cbd5e1',
    fork: '#d6c58a',
    ...colors,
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
    makeGrad(ctx, 430, 296, 960, 490, [C.body, C.body, '#09090b']),
    OUT,
    4,
    0.24,
  );
  drawSpecularHighlight(ctx, [[450, 332], [580, 348], [750, 356]], 0.25, 4);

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
): void {
  const k = r / CRF_REF.tireR;
  const OUT = '#111114';
  const RED_E = '#4a0006';
  const fDrop = frontComp * 2.2;
  const redGrad = (x0: number, y0: number, x1: number, y1: number) =>
    makeGrad(ctx, x0, y0, x1, y1, ['#ff4a3d', '#e1121a', '#a30b12', '#74080d']);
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

  // All-red sculpted CRF seat flowing up to matte-black gas tank cap
  smoothPoly(
    ctx,
    [[248, 254], [414, 276], [564, 274], [674, 224], [748, 218], [786, 254], [676, 296], [534, 326], [356, 294]],
    makeGrad(ctx, 250, 218, 250, 326, ['#f02929', '#cc1016', '#8d090e']),
    RED_E,
    4,
    0.25,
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
): void {
  const k = r / SURRON_REF.tireR;
  const OUT = '#09090b';
  const SAGE_LT = '#6aa672';
  const SAGE = '#538959';
  const SAGE_DK = '#3a623f';
  const BLK = '#151518';
  const fDrop = frontComp * 1.8;
  const sageGrad = (x0: number, y0: number, x1: number, y1: number) =>
    makeGrad(ctx, x0, y0, x1, y1, [SAGE_LT, SAGE, SAGE_DK]);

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

  // Tall matte-black ribbed battery box inside frame cradle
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

  // Slim matte-black rear tail & curved saddle
  smoothPoly(
    ctx,
    [[192, 212], [278, 224], [358, 234], [336, 248], [244, 232]],
    makeGrad(ctx, 192, 212, 358, 248, ['#222226', '#111114']),
    OUT,
    3.5,
    0.22,
  );
  smoothPoly(
    ctx,
    [[268, 214], [358, 226], [446, 244], [438, 260], [344, 244], [264, 226]],
    makeGrad(ctx, 264, 214, 264, 260, ['#1f1f24', '#0e0e11']),
    OUT,
    3.2,
    0.22,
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
): void {
  const k = r / EBOX_REF.tireR;
  const OUT = '#09090b';
  const STEEL = '#2d2d34';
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

  // Armored matte-charcoal trapezoidal battery/controller belly box
  smoothPoly(
    ctx,
    [[398, 396], [428, 434], [516, 422], [546, 368], [560, 266], [456, 286], [408, 344]],
    makeGrad(ctx, 400, 266, 560, 434, ['#2c2c32', '#1b1b20', '#111114']),
    OUT,
    4,
    0.18,
  );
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
    makeGrad(ctx, 196, 254, 380, 314, ['#27272a', '#16161a']),
    OUT,
    3.5,
    0.2,
  );
  smoothPoly(
    ctx,
    [[134, 248], [218, 250], [214, 264], [142, 258]],
    makeGrad(ctx, 134, 248, 218, 264, ['#2c2c32', '#141418']),
    OUT,
    3.2,
    0.24,
  );

  // Long sculpted matte gripper bench seat with subtle stitched ribs
  smoothPoly(
    ctx,
    [[196, 238], [276, 226], [384, 238], [490, 226], [552, 234], [536, 256], [364, 268], [198, 254]],
    makeGrad(ctx, 200, 226, 200, 268, ['#282c2a', '#171918', '#0d0e0e']),
    OUT,
    3.6,
    0.24,
  );
  drawSpecularHighlight(ctx, [[218, 236], [330, 238], [516, 234]], 0.22, 2.8);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  for (let sx = 240; sx <= 440; sx += 28) {
    ctx.beginPath();
    ctx.moveTo(sx, 234);
    ctx.lineTo(sx - 8, 254);
    ctx.stroke();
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
    makeGrad(ctx, 590, 238, 712, 258, ['#2c2c32', '#141418']),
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
): void {
  const k = r / MTB_REF.tireR;
  const OUT = '#14101a';
  const FR = '#4c3f54';
  const FRD = '#352b3b';
  const BLK = '#111114';
  const fDrop = frontComp * 1.1;

  ctx.save();
  ctx.scale(k, k);
  ctx.translate(-MTB_REF.rearX, -MTB_REF.rearY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  drawCleanMotoWheel(ctx, MTB_REF.frontX, MTB_REF.rearY - fDrop, MTB_REF.tireR, frontRot, {
    rimColor: '#27272a',
    hubColor: '#7c3aed',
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
  smoothPoly(ctx, [[272, 108], [301, 111], [301, 118], [275, 116]], BLK, OUT, 1.5, 0.25);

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
    rimColor: '#eab308',
    hubColor: '#16a34a',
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
  ctx.fillStyle = '#4caf50';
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

  ctx.fillStyle = '#14226b';
  ctx.font = '800 8px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BRIAN RIPPER', 143, -74);
  ctx.fillText('3000', 143, -64);
  ctx.restore();

  if (normalRider) {
    drawBlackRider(ctx, [56 * k, -90 * k], [96 * k, -32 * k], [150 * k, -96 * k], 0.3, pose, helmetIndex, wheelAngle, r);
  } else {
    drawCornRider(ctx, [56 * k, -90 * k], [96 * k, -32 * k], [150 * k, -96 * k], 0.3, pose, helmetIndex, wheelAngle, r);
  }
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
  const { ctx, bike, wheelAngle, rearWheelRot, frontWheelRot, pose, helmetIndex, normalRider, suspension } = params;
  const r = bike.wheelRadius;
  const rearComp = suspension ? suspension.rearComp : 0;
  const frontComp = suspension ? suspension.frontComp : 0;

  drawRearWheelForBike(ctx, bike, rearWheelRot);

  ctx.save();
  ctx.translate(0, rearComp * 0.55);
  ctx.rotate(-wheelAngle);

  const fRot = frontWheelRot - wheelAngle;
  if (bike.styleType === 'slate_ebike') {
    drawSlateBikeAndRider(ctx, r, fRot, pose, helmetIndex, wheelAngle, frontComp);
  } else if (bike.styleType === 'corn_ebike') {
    drawCornBikeAndRider(ctx, r, fRot, pose, helmetIndex, normalRider, wheelAngle, frontComp);
  } else if (bike.styleType === 'mtb_300') {
    drawMtbBikeAndRider(ctx, r, fRot, pose, helmetIndex, wheelAngle, frontComp);
  } else if (bike.styleType === 'stark_varg') {
    drawVargBikeAndRider(ctx, r, fRot, bike.colors, pose, helmetIndex, wheelAngle, frontComp);
  } else if (bike.styleType === 'surron') {
    drawSurronBikeAndRider(ctx, r, fRot, pose, helmetIndex, wheelAngle, frontComp);
  } else if (bike.styleType === 'ebox_pit') {
    drawEboxPitBikeAndRider(ctx, r, fRot, pose, helmetIndex, wheelAngle, frontComp);
  } else {
    drawCrfBikeAndRider(ctx, r, fRot, pose, helmetIndex, wheelAngle, frontComp);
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
                : { px: 342 - SLATE_REF.rearX, py: 340 - SLATE_REF.rearY, k: bike.wheelRadius / SLATE_REF.tireR };
  const px = ref.px * ref.k;
  const py = ref.py * ref.k;
  return {
    x: px * Math.cos(angle) + py * Math.sin(angle),
    y: -px * Math.sin(angle) + py * Math.cos(angle),
  };
}
