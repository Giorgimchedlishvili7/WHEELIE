import { MAPS, PHYSICS } from './config';
import { TAU } from './physics';
import type { GameMode, StuntState } from './types';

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
  mapIndex: number,
  speed: number,
  mode: GameMode,
): void {
  const theme = MAPS[mapIndex] || MAPS[0];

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
