import { MAPS, PHYSICS } from './config';
import { TAU } from './physics';
import type { GameMode, MapTheme, StuntState } from './types';

interface Leaf {
  x: number;
  y: number;
  s: number;
  v: number;
  ph: number;
  c: string;
}

const LEAVES: Leaf[] = Array.from({ length: 26 }, (_, i) => ({
  x: Math.random(),
  y: Math.random(),
  s: 3 + Math.random() * 4,
  v: 18 + Math.random() * 30,
  ph: Math.random() * 6.28,
  c: ['#f59e0b', '#ea580c', '#b45309', '#dc2626'][i % 4],
}));

const SNOWFLAKES = Array.from({ length: 44 }, (_, i) => ({
  x: ((i * 73) % 100) / 100,
  y: ((i * 41) % 100) / 100,
  r: 1.8 + (i % 4) * 0.9,
  v: 26 + (i % 5) * 11,
  ph: i * 0.65,
}));

function drawSnowflakes(ctx: CanvasRenderingContext2D, w: number, h: number, roadY: number, speed: number, mode: GameMode): void {
  const t = performance.now() / 1000;
  const sp = mode === 'PLAYING' ? Math.min(1, speed / 1200) : 0.15;
  ctx.save();
  for (const f of SNOWFLAKES) {
    const fx = ((f.x * w - t * (16 + sp * 280) + Math.sin(t * 1.4 + f.ph) * 14) % (w + 40) + w + 40) % (w + 40) - 20;
    const fy = (f.y * h + t * f.v) % Math.max(h, roadY + 60);
    ctx.fillStyle = fy > roadY ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(fx, fy, f.r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawDecoratedHouse(
  ctx: CanvasRenderingContext2D,
  hx: number,
  groundY: number,
  variant: number,
  timeSec: number,
): void {
  const wallPalettes = [
    { wall: '#8f2424', shade: '#6f1a1a', door: '#14532d', trim: '#f8fafc', roof: '#334155' },
    { wall: '#365359', shade: '#243a3f', door: '#7c2d12', trim: '#fef3c7', roof: '#1e293b' },
    { wall: '#9a5b32', shade: '#784423', door: '#991b1b', trim: '#f8fafc', roof: '#27272a' },
  ];
  const pal = wallPalettes[variant % 3];
  const hw = variant % 3 === 1 ? 194 : 176;
  const hh = variant % 3 === 1 ? 112 : 102;
  const x0 = hx;
  const yTop = groundY - hh;
  const peakY = yTop - 64;
  const cx = x0 + hw / 2;

  ctx.save();

  // Chimney & curling smoke puffs behind roof
  const chimX = x0 + hw - 44;
  const chimTop = peakY + 14;
  ctx.fillStyle = '#7f1d1d';
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2.5;
  ctx.fillRect(chimX, chimTop, 22, 42);
  ctx.strokeRect(chimX, chimTop, 22, 42);
  // Snow cap on chimney
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.roundRect(chimX - 3, chimTop - 5, 28, 9, 4);
  ctx.fill();
  ctx.stroke();

  for (let s = 0; s < 3; s++) {
    const p = ((timeSec * 0.45 + s * 0.33 + variant * 0.2) % 1);
    const sx = chimX + 11 - p * 26 + Math.sin(timeSec * 2 + s * 2) * 5;
    const sy = chimTop - 12 - p * 38;
    ctx.fillStyle = `rgba(241, 245, 249, ${(1 - p) * 0.55})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 6 + p * 8, 0, TAU);
    ctx.fill();
  }

  // Main house body
  ctx.fillStyle = pal.wall;
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 3;
  ctx.fillRect(x0, yTop, hw, hh);
  ctx.strokeRect(x0, yTop, hw, hh);

  // Side timber trim & subtle clapboard shading
  ctx.fillStyle = pal.shade;
  ctx.fillRect(x0, yTop, 10, hh);
  ctx.fillRect(x0 + hw - 10, yTop, 10, hh);

  // Front Door
  const dw = 34;
  const dh = 56;
  const dx = cx - dw / 2;
  const dy = groundY - dh;
  ctx.fillStyle = pal.door;
  ctx.fillRect(dx, dy, dw, dh);
  ctx.strokeRect(dx, dy, dw, dh);

  // Festive Wreath + Red Ribbon on door
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, dy + 22, 9, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(cx, dy + 14, 3.2, 0, TAU);
  ctx.fill();

  // Warm Glowing Windows (Left & Right)
  const winOffsets = [x0 + 20, x0 + hw - 52];
  for (const wx of winOffsets) {
    const wy = yTop + 34;
    const ww = 32;
    const wh = 34;

    const glow = ctx.createRadialGradient(wx + ww / 2, wy + wh / 2, 4, wx + ww / 2, wy + wh / 2, 34);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
    glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(wx - 16, wy - 16, ww + 32, wh + 32);

    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2.5;
    ctx.fillRect(wx, wy, ww, wh);
    ctx.strokeRect(wx, wy, ww, wh);

    // Window mullions
    ctx.beginPath();
    ctx.moveTo(wx + ww / 2, wy);
    ctx.lineTo(wx + ww / 2, wy + wh);
    ctx.moveTo(wx, wy + wh / 2);
    ctx.lineTo(wx + ww, wy + wh / 2);
    ctx.stroke();

    // Snow sill
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(wx - 3, wy + wh - 2, ww + 6, 7, 3);
    ctx.fill();
    ctx.stroke();
  }

  // Steep Roof
  ctx.fillStyle = pal.roof;
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0 - 14, yTop + 4);
  ctx.lineTo(cx, peakY);
  ctx.lineTo(x0 + hw + 14, yTop + 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Thick Snow Blanket covering roof
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x0 - 16, yTop + 6);
  ctx.lineTo(cx, peakY - 4);
  ctx.lineTo(x0 + hw + 16, yTop + 6);
  ctx.quadraticCurveTo(x0 + hw - 16, yTop + 15, x0 + hw - 42, yTop + 6);
  ctx.lineTo(cx, peakY + 13);
  ctx.lineTo(x0 + 42, yTop + 6);
  ctx.quadraticCurveTo(x0 + 16, yTop + 15, x0 - 16, yTop + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Attic Window glow near gable peak
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(cx, peakY + 34, 11, 0, TAU);
  ctx.fill();
  ctx.stroke();

  // Twinkling Holiday String Lights draped under eave & gable
  const lightCols = ['#ef4444', '#facc15', '#22c55e', '#38bdf8'];
  const eavePts = 11;
  for (let i = 0; i < eavePts; i++) {
    const frac = i / (eavePts - 1);
    const lx = x0 - 10 + frac * (hw + 20);
    const sag = Math.sin(frac * Math.PI * 3) * 3.5;
    const ly = yTop + 7 + Math.abs(sag);
    const pulse = 0.72 + 0.28 * Math.sin(timeSec * 4.5 + i * 1.1 + variant);
    ctx.fillStyle = lightCols[(i + variant) % lightCols.length];
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.arc(lx, ly, 3.6, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Snowdrift piled against base of house
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0 - 12, groundY + 4);
  ctx.quadraticCurveTo(x0 + 25, groundY - 12, x0 + 62, groundY - 4);
  ctx.quadraticCurveTo(x0 + hw - 36, groundY - 14, x0 + hw + 12, groundY + 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawDecoratedPine(ctx: CanvasRenderingContext2D, tx: number, groundY: number, variant: number, timeSec: number): void {
  ctx.save();
  // Trunk
  ctx.fillStyle = '#3b2f2f';
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2.5;
  ctx.fillRect(tx - 8, groundY - 26, 16, 30);
  ctx.strokeRect(tx - 8, groundY - 26, 16, 30);

  // 3-tier snowy evergreen pine
  const tiers = [
    { yBase: groundY - 22, w: 48, h: 48 },
    { yBase: groundY - 54, w: 38, h: 44 },
    { yBase: groundY - 82, w: 28, h: 38 },
  ];
  for (let ti = 0; ti < tiers.length; ti++) {
    const tr = tiers[ti];
    ctx.fillStyle = '#14532d';
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(tx - tr.w, tr.yBase);
    ctx.lineTo(tx, tr.yBase - tr.h);
    ctx.lineTo(tx + tr.w, tr.yBase);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Snow tip shelf
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(tx - tr.w * 0.56, tr.yBase - tr.h * 0.45);
    ctx.lineTo(tx, tr.yBase - tr.h - 2);
    ctx.lineTo(tx + tr.w * 0.56, tr.yBase - tr.h * 0.45);
    ctx.quadraticCurveTo(tx, tr.yBase - tr.h * 0.34, tx - tr.w * 0.56, tr.yBase - tr.h * 0.45);
    ctx.fill();
  }

  // Ornaments + Golden Star
  const ornCols = ['#ef4444', '#facc15', '#38bdf8', '#f472b6'];
  const ornPts = [
    [tx - 20, groundY - 34],
    [tx + 18, groundY - 38],
    [tx - 11, groundY - 64],
    [tx + 12, groundY - 66],
    [tx - 5, groundY - 90],
  ];
  ornPts.forEach(([ox, oy], idx) => {
    ctx.fillStyle = ornCols[(idx + variant) % ornCols.length];
    ctx.globalAlpha = 0.78 + 0.22 * Math.sin(timeSec * 3.5 + idx + variant);
    ctx.beginPath();
    ctx.arc(ox, oy, 3.8, 0, TAU);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(tx, groundY - 122, 5.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawSnowVillageScenery(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  roadY: number,
  worldX: number,
  theme: MapTheme,
  speed: number,
  mode: GameMode,
): void {
  const t = performance.now() / 1000;

  // Crisp winter sky
  const skyGrad = ctx.createLinearGradient(0, 0, 0, roadY);
  skyGrad.addColorStop(0, theme.sky[0]);
  skyGrad.addColorStop(0.65, theme.sky[1]);
  skyGrad.addColorStop(1, theme.sky[2]);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, roadY);

  // Soft distant snowy mountain ridge
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(-20, roadY);
  for (let mx = -20; mx <= w + 40; mx += 36) {
    const wx = mx + worldX * 0.14;
    const ridgeH = 125 + Math.sin(wx * 0.004) * 32 + Math.cos(wx * 0.009) * 20;
    ctx.lineTo(mx, roadY - ridgeH);
  }
  ctx.lineTo(w + 40, roadY);
  ctx.closePath();
  ctx.fill();

  // Snow-blanketed back ground meadow behind houses
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, roadY - 110, w, 72);

  // Decorated houses + evergreen pines scrolling past
  const lotSpacing = 410;
  const lotOffset = -(worldX * 0.65) % lotSpacing;
  const startIdx = Math.floor((worldX * 0.65) / lotSpacing) - 1;
  for (let slot = -1; slot * lotSpacing < w + lotSpacing; slot++) {
    const lx = lotOffset + slot * lotSpacing;
    const houseIdx = Math.abs(startIdx + slot);
    drawDecoratedPine(ctx, lx - 62, roadY - 54, houseIdx, t);
    drawDecoratedHouse(ctx, lx + 28, roadY - 54, houseIdx, t);
  }

  // Rolling snowdrifts covering the ground behind & at the fence
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.5;
  const driftSpacing = 120;
  const driftOffset = -(worldX * 0.85) % driftSpacing;
  ctx.beginPath();
  ctx.moveTo(-20, roadY - 38);
  for (let bx = driftOffset - driftSpacing; bx < w + driftSpacing * 2; bx += driftSpacing) {
    ctx.quadraticCurveTo(bx + driftSpacing * 0.25, roadY - 70, bx + driftSpacing * 0.5, roadY - 56);
    ctx.quadraticCurveTo(bx + driftSpacing * 0.75, roadY - 46, bx + driftSpacing, roadY - 62);
  }
  ctx.lineTo(w + 20, roadY - 38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wooden fence with snow piled along top rail & posts
  const postSpacing = 74;
  const postOffset = -(worldX * 0.85) % postSpacing;
  ctx.fillStyle = theme.fence;
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2.5;
  ctx.fillRect(0, roadY - 82, w, 9);
  ctx.strokeRect(0, roadY - 82, w, 9);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, roadY - 85, w, 4);
  ctx.fillStyle = theme.fence;
  ctx.fillRect(0, roadY - 60, w, 9);
  ctx.strokeRect(0, roadY - 60, w, 9);
  for (let px = postOffset - postSpacing; px < w + postSpacing; px += postSpacing) {
    ctx.fillStyle = theme.fence;
    ctx.fillRect(px, roadY - 94, 14, 48);
    ctx.strokeRect(px, roadY - 94, 14, 48);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(px - 2, roadY - 98, 18, 7, 3);
    ctx.fill();
    ctx.strokeRect(px - 2, roadY - 98, 18, 7);
  }

  // Deep snow covering the ground shoulder / curb
  const curbGrad = ctx.createLinearGradient(0, roadY - 44, 0, roadY + 12);
  curbGrad.addColorStop(0, '#ffffff');
  curbGrad.addColorStop(0.7, '#e2e8f0');
  curbGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = curbGrad;
  ctx.fillRect(0, roadY - 44, w, 44);

  // Winter road with snow packed along top and bottom margins
  ctx.fillStyle = theme.road;
  ctx.fillRect(0, roadY, w, h - roadY);

  // Snow patches & packed snow on road surface edge
  const snowPatchSpan = 160;
  const snowPatchOffset = -(worldX * 1.0) % snowPatchSpan;
  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.moveTo(-20, roadY);
  for (let sx = snowPatchOffset - snowPatchSpan; sx < w + snowPatchSpan * 2; sx += snowPatchSpan) {
    ctx.quadraticCurveTo(sx + snowPatchSpan * 0.25, roadY + 14, sx + snowPatchSpan * 0.5, roadY + 6);
    ctx.quadraticCurveTo(sx + snowPatchSpan * 0.75, roadY + 16, sx + snowPatchSpan, roadY + 4);
  }
  ctx.lineTo(w + 20, roadY);
  ctx.closePath();
  ctx.fill();

  // Snow bank covering lower foreground below the road lane
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(-20, h + 10);
  for (let sx = snowPatchOffset - snowPatchSpan; sx < w + snowPatchSpan * 2; sx += snowPatchSpan) {
    ctx.quadraticCurveTo(sx + snowPatchSpan * 0.35, h - 38, sx + snowPatchSpan * 0.7, h - 22);
    ctx.quadraticCurveTo(sx + snowPatchSpan * 0.9, h - 32, sx + snowPatchSpan, h - 24);
  }
  ctx.lineTo(w + 20, h + 10);
  ctx.closePath();
  ctx.fill();

  // Yellow road markings over riding lane
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, roadY + 26, w, 5);
  ctx.fillRect(0, roadY + 38, w, 5);

  // Falling snowflakes + speed streaks
  drawSnowflakes(ctx, w, h, roadY, speed, mode);

  const sp = mode === 'PLAYING' ? Math.min(1, speed / 1200) : 0.15;
  if (sp > 0.3) {
    ctx.save();
    ctx.strokeStyle = `rgba(255,255,255,${0.14 + sp * 0.25})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const len = 50 + (i % 5) * 28;
      const sx = ((i * 211 - t * (500 + sp * 1100)) % (w + 200) + w + 200) % (w + 200) - 100;
      const sy = roadY + 52 + ((i * 37) % 140);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + len, sy);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  roadY: number,
  wheelbase: number,
  wheelAngle: number,
  airHeight: number,
): void {
  const heightFade = Math.max(0.15, 1 - airHeight / 260);
  const spread = wheelbase * (0.58 - Math.min(0.28, Math.abs(wheelAngle) * 0.14));
  ctx.save();
  ctx.globalAlpha = 0.34 * heightFade;
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.ellipse(x + wheelbase * 0.45, roadY + 3, spread, 8 * heightFade, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawScenery(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  roadY: number,
  worldX: number,
  themeOrIndex: MapTheme | number,
  speed: number,
  mode: GameMode,
): void {
  const theme = typeof themeOrIndex === 'number' ? MAPS[themeOrIndex] || MAPS[0] : themeOrIndex;
  if (theme.snowVillage) {
    drawSnowVillageScenery(ctx, w, h, roadY, worldX, theme, speed, mode);
    return;
  }

  const skyGrad = ctx.createLinearGradient(0, 0, 0, roadY);
  skyGrad.addColorStop(0, theme.sky[0]);
  skyGrad.addColorStop(0.65, theme.sky[1]);
  skyGrad.addColorStop(1, theme.sky[2]);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, roadY);

  const treeSpacing = 215;
  const treeOffset = -(worldX * 0.55) % treeSpacing;
  for (let tx = treeOffset - treeSpacing; tx < w + treeSpacing; tx += treeSpacing) {
    ctx.fillStyle = theme.foliage;
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(tx + 40, roadY - 135, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = theme.trunk;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(tx + 40, roadY - 52);
    ctx.lineTo(tx + 40, roadY - 155);
    ctx.moveTo(tx + 40, roadY - 122);
    ctx.lineTo(tx + 10, roadY - 150);
    ctx.moveTo(tx + 40, roadY - 132);
    ctx.lineTo(tx + 70, roadY - 158);
    ctx.stroke();
  }

  const bushSpacing = 120;
  const bushOffset = -(worldX * 0.85) % bushSpacing;
  ctx.fillStyle = theme.bush;
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-20, roadY - 42);
  for (let bx = bushOffset - bushSpacing; bx < w + bushSpacing * 2; bx += bushSpacing) {
    ctx.quadraticCurveTo(bx + bushSpacing * 0.25, roadY - 78, bx + bushSpacing * 0.5, roadY - 60);
    ctx.quadraticCurveTo(bx + bushSpacing * 0.75, roadY - 44, bx + bushSpacing, roadY - 66);
  }
  ctx.lineTo(w + 20, roadY - 42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const postSpacing = 74;
  const postOffset = -(worldX * 0.85) % postSpacing;
  ctx.fillStyle = theme.fence;
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2.5;
  ctx.fillRect(0, roadY - 82, w, 9);
  ctx.strokeRect(0, roadY - 82, w, 9);
  ctx.fillRect(0, roadY - 60, w, 9);
  ctx.strokeRect(0, roadY - 60, w, 9);

  for (let px = postOffset - postSpacing; px < w + postSpacing; px += postSpacing) {
    ctx.fillStyle = theme.fence;
    ctx.fillRect(px, roadY - 94, 14, 48);
    ctx.strokeRect(px, roadY - 94, 14, 48);
  }

  ctx.fillStyle = theme.curb;
  ctx.fillRect(0, roadY - 42, w, 42);
  ctx.fillStyle = theme.road;
  ctx.fillRect(0, roadY, w, h - roadY);

  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, roadY + 26, w, 5);
  ctx.fillRect(0, roadY + 38, w, 5);

  const t = performance.now() / 1000;
  const sp = mode === 'PLAYING' ? Math.min(1, speed / 1200) : 0.15;
  if (theme.name === 'SNOW') {
    drawSnowflakes(ctx, w, h, roadY, speed, mode);
  } else {
    LEAVES.forEach((l) => {
      const lx = ((l.x * w - t * (l.v + sp * 260)) % (w + 40) + w + 40) % (w + 40) - 20;
      const ly = (l.y * roadY + t * l.v * 0.6) % roadY;
      ctx.save();
      ctx.translate(lx, ly + Math.sin(t * 2 + l.ph) * 10);
      ctx.rotate(t * 2 + l.ph);
      ctx.fillStyle = l.c;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(0, 0, l.s, l.s * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  if (sp > 0.3) {
    ctx.save();
    ctx.strokeStyle = `rgba(255,255,255,${0.1 + sp * 0.22})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const len = 50 + (i % 5) * 28;
      const sx = ((i * 211 - t * (500 + sp * 1100)) % (w + 200) + w + 200) % (w + 200) - 100;
      const sy = roadY + 52 + ((i * 37) % 140);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + len, sy);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawStuntScenery(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  roadY: number,
  worldX: number,
  anchorX: number,
  stunt: StuntState,
  courseHeightFn: (pts: [number, number][], d: number) => number,
): void {
  const d0 = worldX - stunt.origin;
  const cam = stunt.camH;
  const X0 = -w * 0.9;
  const X1 = w * 1.9;
  const top = -h * 2;
  const bot = h * 3;

  const g = ctx.createLinearGradient(0, -h * 0.6, 0, roadY);
  g.addColorStop(0, '#1e3a8a');
  g.addColorStop(0.55, '#38bdf8');
  g.addColorStop(1, '#fde68a');
  ctx.fillStyle = g;
  ctx.fillRect(X0, top, X1 - X0, bot - top);

  ctx.fillStyle = 'rgba(255,244,200,0.9)';
  ctx.beginPath();
  ctx.arc(w * 0.78, roadY - 330 + cam * 0.05, 52, 0, TAU);
  ctx.fill();

  [
    { k: 0.08, c: '#7ea3c9', b: 230, a: 120 },
    { k: 0.2, c: '#3d7a62', b: 120, a: 80 },
  ].forEach((L) => {
    ctx.fillStyle = L.c;
    ctx.beginPath();
    ctx.moveTo(X0, bot);
    for (let sx = X0; sx <= X1; sx += 30) {
      const wx = sx + worldX * L.k;
      ctx.lineTo(
        sx,
        roadY + cam * L.k - L.b - (Math.sin(wx * 0.004) + Math.sin(wx * 0.0013 + 2) + 1.6) * L.a * 0.5,
      );
    }
    ctx.lineTo(X1, bot);
    ctx.closePath();
    ctx.fill();
  });

  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 6; i++) {
    const cxp = (((i * 420 - worldX * 0.05) % 2600) + 2600) % 2600 - 600;
    const cy = roadY - 420 + (i % 3) * 55 + cam * 0.1;
    ctx.beginPath();
    ctx.ellipse(cxp, cy, 70, 22, 0, 0, TAU);
    ctx.ellipse(cxp + 40, cy - 14, 50, 20, 0, 0, TAU);
    ctx.fill();
  }

  const xs: number[] = [];
  const ys: number[] = [];
  for (let sx = X0; sx <= X1; sx += 6) {
    xs.push(sx);
    ys.push(roadY - (courseHeightFn(stunt.pts, d0 + sx - anchorX) - cam));
  }

  const dg = ctx.createLinearGradient(0, roadY - 350, 0, roadY + 500);
  dg.addColorStop(0, '#9a6232');
  dg.addColorStop(1, '#3b2412');
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.moveTo(X0, bot);
  for (let i = 0; i < xs.length; i++) ctx.lineTo(xs[i], ys[i]);
  ctx.lineTo(X1, bot);
  ctx.closePath();
  ctx.fill();

  ctx.lineCap = 'round';
  ctx.lineWidth = 8;
  [true, false].forEach((ramp) => {
    ctx.strokeStyle = ramp ? '#fbbf24' : '#c79a62';
    ctx.beginPath();
    for (let i = 0; i < xs.length - 1; i++) {
      if ((Math.abs(ys[i] - ys[i + 1]) / 6 > 0.2) === ramp) {
        ctx.moveTo(xs[i], ys[i]);
        ctx.lineTo(xs[i + 1], ys[i + 1]);
      }
    }
    ctx.stroke();
  });

  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  stunt.pads.forEach((p) => {
    const a = anchorX + p[0] - d0;
    if (a > X1 || a + 420 < X0) return;
    for (let k = 0; k < 8; k++) {
      const x = a + 20 + k * 50;
      const y = roadY + cam;
      ctx.beginPath();
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x + 14, y - 14);
      ctx.lineTo(x, y - 22);
      ctx.stroke();
    }
  });

  const P = stunt.pts;
  for (let i = 1; i < P.length; i++) {
    if (P[i][1] === 0 && P[i - 1][1] > 60) {
      const x = anchorX + P[i - 1][0] - d0;
      if (x < X0 || x > X1) continue;
      const y = roadY - (P[i - 1][1] - cam);
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 90);
      ctx.stroke();
      ctx.fillStyle = i % 2 ? '#ef4444' : '#a855f7';
      ctx.beginPath();
      ctx.moveTo(x, y - 90);
      ctx.lineTo(x + 46, y - 76);
      ctx.lineTo(x, y - 62);
      ctx.fill();
    }
  }
}

export function drawBalanceAndTimerFx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mode: GameMode,
  wheelAngle: number,
  stoppieAngle: number,
  wheelieTime: number,
  isStuntMap: boolean,
  stunt: StuntState,
): void {
  const ph = ((performance.now() / 1000) % 120) / 120;
  const night = (1 - Math.cos(ph * Math.PI * 2)) / 2;
  ctx.fillStyle = `rgba(25,20,80,${(night * 0.45).toFixed(3)})`;
  ctx.fillRect(0, 0, w, h);

  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.8);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(20,8,0,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  if (mode === 'PLAYING' && (wheelAngle > 0.12 || stoppieAngle > 0.12)) {
    const isStop = stoppieAngle > wheelAngle;
    const max = isStop ? PHYSICS.stoppieFlipAngle : PHYSICS.loopOutAngle;
    const val = Math.min(max, isStop ? stoppieAngle : wheelAngle);
    const gw = Math.min(240, w - 40);
    const gh = 12;
    const gx = w / 2 - gw / 2;
    const gy = h - 122;
    const px = (a: number) => gx + (a / max) * gw;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.beginPath();
    ctx.roundRect(gx - 4, gy - 4, gw + 8, gh + 8, 10);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(gx, gy, gw, gh, 6);
    ctx.fill();

    const zone = (a: number, b: number, c: string) => {
      ctx.fillStyle = c;
      ctx.fillRect(px(a), gy, px(b) - px(a), gh);
    };
    if (isStop) {
      zone(PHYSICS.stoppieSweetMin, PHYSICS.stoppieSweetMax, '#34d399');
      zone(PHYSICS.stoppieSweetMax, max, '#ef4444');
    } else {
      zone(PHYSICS.sweetSpotMin, PHYSICS.sweetSpotMax, '#34d399');
      zone(PHYSICS.scrapeMin, PHYSICS.scrapeMax, '#fb923c');
      zone(PHYSICS.scrapeMax, max, '#ef4444');
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(px(val) - 3, gy - 6, 6, gh + 12, 3);
    ctx.fill();

    ctx.font = '800 10px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(isStop ? 'STOPPIE BALANCE' : 'WHEELIE BALANCE', w / 2, gy - 9);
    ctx.restore();
  }

  if (isStuntMap && mode === 'PLAYING') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 28px Outfit, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    let t = '';
    if (stunt.air) t = `${stunt.airT.toFixed(1)}s AIR · ${(Math.abs(stunt.rot - stunt.rot0) / TAU).toFixed(1)} FLIPS`;
    else if (stunt.combo > 1) t = `COMBO x${stunt.combo}`;
    if (t) {
      ctx.strokeText(t, w / 2, 128);
      ctx.fillStyle = stunt.air ? '#7dd3fc' : '#f9a8d4';
      ctx.fillText(t, w / 2, 128);
    }
    ctx.restore();
  }

  if (mode === 'PLAYING' && wheelieTime > 0.3) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 30px Outfit, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    const txt = `${wheelieTime.toFixed(1)}s WHEELIE`;
    ctx.strokeText(txt, w / 2, 128);
    ctx.fillStyle = wheelieTime > 6 ? '#f87171' : '#fde68a';
    ctx.fillText(txt, w / 2, 128);
    ctx.restore();
  }
}
