import { ColorRGB } from '../types';

export function makeSprite(rgb: ColorRGB, size: number = 64): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d', { willReadFrequently: true });
  if (!g) return cv;

  const half = size / 2;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.13, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.95)`);
  grad.addColorStop(0.38, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.3)`);
  grad.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);

  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return cv;
}

export function makeStarlightSprite(size: number = 64): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d', { willReadFrequently: true });
  if (!g) return cv;

  const half = size / 2;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.2, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.48, 'rgba(255,255,255,0.5)');
  grad.addColorStop(0.78, 'rgba(225,240,255,0.18)');
  grad.addColorStop(1, 'rgba(200,225,255,0)');

  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return cv;
}

export function makeDiamondStarSprite(size: number = 64): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d', { willReadFrequently: true });
  if (!g) return cv;

  const half = size / 2;
  // Soft glowing circular center
  const grad = g.createRadialGradient(half, half, 0, half, half, half * 0.45);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.92)');
  grad.addColorStop(0.7, 'rgba(235,245,255,0.42)');
  grad.addColorStop(1, 'rgba(200,230,255,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(half, half, half * 0.45, 0, Math.PI * 2);
  g.fill();

  // 4 smooth tapered flare rays
  const drawRay = (angle: number) => {
    g.save();
    g.translate(half, half);
    g.rotate(angle);
    const rayGrad = g.createLinearGradient(0, 0, half * 0.95, 0);
    rayGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
    rayGrad.addColorStop(0.25, 'rgba(255,255,255,0.65)');
    rayGrad.addColorStop(0.7, 'rgba(220,240,255,0.2)');
    rayGrad.addColorStop(1, 'rgba(200,230,255,0)');
    g.fillStyle = rayGrad;
    g.beginPath();
    g.moveTo(0, -half * 0.08);
    g.lineTo(half * 0.95, 0);
    g.lineTo(0, half * 0.08);
    g.closePath();
    g.fill();
    g.restore();
  };

  drawRay(0);
  drawRay(Math.PI * 0.5);
  drawRay(Math.PI);
  drawRay(Math.PI * 1.5);

  return cv;
}

export function makeGoldenDiamondSprite(size: number = 64): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d', { willReadFrequently: true });
  if (!g) return cv;

  const half = size / 2;
  const grad = g.createRadialGradient(half, half, 0, half, half, half * 0.52);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.24, 'rgba(255,244,196,0.96)');
  grad.addColorStop(0.58, 'rgba(255,204,92,0.45)');
  grad.addColorStop(1, 'rgba(245,158,11,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(half, half, half * 0.52, 0, Math.PI * 2);
  g.fill();

  const drawRay = (angle: number, lenMult: number, widthMult: number, alpha: number) => {
    g.save();
    g.translate(half, half);
    g.rotate(angle);
    const len = half * lenMult;
    const rayGrad = g.createLinearGradient(0, 0, len, 0);
    rayGrad.addColorStop(0, `rgba(255,252,235,${alpha})`);
    rayGrad.addColorStop(0.32, `rgba(255,216,120,${alpha * 0.68})`);
    rayGrad.addColorStop(0.75, `rgba(245,175,65,${alpha * 0.2})`);
    rayGrad.addColorStop(1, 'rgba(245,158,11,0)');
    g.fillStyle = rayGrad;
    g.beginPath();
    g.moveTo(0, -half * widthMult);
    g.lineTo(len, 0);
    g.lineTo(0, half * widthMult);
    g.closePath();
    g.fill();
    g.restore();
  };

  // Primary 4-point warm golden star rays
  for (let k = 0; k < 4; k++) {
    drawRay((k * Math.PI) / 2, 0.96, 0.085, 0.96);
  }
  // Delicate secondary 45° micro-glints for luxury jewel sparkle
  for (let k = 0; k < 4; k++) {
    drawRay((k * Math.PI) / 2 + Math.PI / 4, 0.52, 0.05, 0.55);
  }

  return cv;
}

export function makeBokehEmberSprite(rgb: ColorRGB, size: number = 64): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d', { willReadFrequently: true });
  if (!g) return cv;

  const half = size / 2;
  // Dreamy out-of-focus cinematic bokeh orb (soft translucent center + delicate luminous rim!)
  const grad = g.createRadialGradient(half, half, 0, half, half, half * 0.92);
  grad.addColorStop(0, `rgba(255,255,255,0.42)`);
  grad.addColorStop(0.42, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.28)`);
  grad.addColorStop(0.70, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.48)`);
  grad.addColorStop(0.84, `rgba(255,248,220,0.22)`);
  grad.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(half, half, half * 0.92, 0, Math.PI * 2);
  g.fill();

  return cv;
}

export function makeSunburstRaysSprite(size: number = 256): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d', { willReadFrequently: true });
  if (!g) return cv;

  const half = size / 2;
  const rayCount = 12;
  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2;
    const isMajor = i % 2 === 0;
    const len = half * (isMajor ? 0.98 : 0.72);
    const spread = isMajor ? 0.11 : 0.075;
    g.save();
    g.translate(half, half);
    g.rotate(angle);
    const rg = g.createLinearGradient(0, 0, len, 0);
    rg.addColorStop(0, isMajor ? 'rgba(255,252,238,0.48)' : 'rgba(255,236,178,0.32)');
    rg.addColorStop(0.35, isMajor ? 'rgba(255,214,120,0.20)' : 'rgba(255,204,102,0.12)');
    rg.addColorStop(1, 'rgba(255,190,90,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(len, -len * spread);
    g.lineTo(len, len * spread);
    g.closePath();
    g.fill();
    g.restore();
  }

  return cv;
}

export function makeSnowflakeSprite(size: number = 48): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d', { willReadFrequently: true });
  if (!g) return cv;

  const half = size / 2;
  // Plush, full-bodied snowy puff with a solid soft-white center and gentle frosted halo
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.46, 'rgba(248,252,255,0.96)');
  grad.addColorStop(0.72, 'rgba(226,240,255,0.52)');
  grad.addColorStop(0.9, 'rgba(210,232,255,0.12)');
  grad.addColorStop(1, 'rgba(210,232,255,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(half, half, half, 0, Math.PI * 2);
  g.fill();
  return cv;
}

/**
 * Pre-rendered organic, cottony winter snow clump (multiple soft overlapping snowy lobes)
 * so falling snowflakes look genuinely plush, irregular, and full-bodied rather than plain dots.
 */
export function makeFluffySnowClumpSprite(size: number = 56): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d', { willReadFrequently: true });
  if (!g) return cv;

  const half = size / 2;
  const lobes = [
    { dx: 0, dy: 0, r: half * 0.62, a: 0.96 },
    { dx: -half * 0.24, dy: -half * 0.14, r: half * 0.48, a: 0.88 },
    { dx: half * 0.25, dy: -half * 0.12, r: half * 0.44, a: 0.86 },
    { dx: half * 0.14, dy: half * 0.22, r: half * 0.5, a: 0.9 },
    { dx: -half * 0.2, dy: half * 0.18, r: half * 0.42, a: 0.84 },
    { dx: 0.04 * half, dy: -half * 0.26, r: half * 0.36, a: 0.82 },
  ];

  for (const l of lobes) {
    const cx = half + l.dx;
    const cy = half + l.dy;
    const grad = g.createRadialGradient(cx, cy, 0, cx, cy, l.r);
    grad.addColorStop(0, `rgba(255,255,255,${l.a})`);
    grad.addColorStop(0.5, `rgba(242,249,255,${(l.a * 0.82).toFixed(2)})`);
    grad.addColorStop(0.82, `rgba(218,236,255,${(l.a * 0.26).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(210,232,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, l.r, 0, Math.PI * 2);
    g.fill();
  }
  return cv;
}

export function makeCrystalSnowflakeSprite(size: number = 56): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d', { willReadFrequently: true });
  if (!g) return cv;

  const half = size / 2;
  // Frosted fuller inner core glow
  const glow = g.createRadialGradient(half, half, 0, half, half, half * 0.62);
  glow.addColorStop(0, 'rgba(255,255,255,0.98)');
  glow.addColorStop(0.45, 'rgba(235,247,255,0.52)');
  glow.addColorStop(1, 'rgba(220,238,255,0)');
  g.fillStyle = glow;
  g.beginPath();
  g.arc(half, half, half * 0.62, 0, Math.PI * 2);
  g.fill();

  // 6 fuller crystalline branches with frosted side barbs & inner hexagon plate
  g.save();
  g.translate(half, half);
  g.strokeStyle = 'rgba(255,255,255,0.95)';
  g.lineCap = 'round';
  const armLen = half * 0.8;

  // Delicate frosty inner hexagon plate
  g.fillStyle = 'rgba(240,249,255,0.48)';
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const hx = Math.cos(a) * armLen * 0.3;
    const hy = Math.sin(a) * armLen * 0.3;
    if (i === 0) g.moveTo(hx, hy);
    else g.lineTo(hx, hy);
  }
  g.closePath();
  g.fill();

  for (let i = 0; i < 6; i++) {
    g.save();
    g.rotate((i * Math.PI) / 3);
    g.lineWidth = Math.max(1.5, size * 0.048);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -armLen);
    g.stroke();

    // Two pairs of plumper feathered barbs
    g.lineWidth = Math.max(1.1, size * 0.032);
    const drawBarb = (yPos: number, bLen: number) => {
      g.beginPath();
      g.moveTo(0, -yPos);
      g.lineTo(-bLen * 0.72, -yPos - bLen * 0.7);
      g.moveTo(0, -yPos);
      g.lineTo(bLen * 0.72, -yPos - bLen * 0.7);
      g.stroke();
    };
    drawBarb(armLen * 0.42, armLen * 0.32);
    drawBarb(armLen * 0.70, armLen * 0.24);
    g.restore();
  }
  g.restore();

  return cv;
}

export function makeSnowBokehSprite(size: number = 96): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d', { willReadFrequently: true });
  if (!g) return cv;

  const half = size / 2;
  // Soft cinematic optical bokeh disc with gentle edge softness (zero ctx.filter cost!)
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 252, 245, 0.72)');
  grad.addColorStop(0.54, 'rgba(246, 248, 255, 0.56)');
  grad.addColorStop(0.76, 'rgba(255, 240, 210, 0.34)');
  grad.addColorStop(0.92, 'rgba(230, 240, 255, 0.08)');
  grad.addColorStop(1, 'rgba(230, 240, 255, 0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(half, half, half, 0, Math.PI * 2);
  g.fill();
  return cv;
}

export function generateSprites(palette: ColorRGB[]): HTMLCanvasElement[] {
  return palette.map((color) => makeSprite(color));
}
