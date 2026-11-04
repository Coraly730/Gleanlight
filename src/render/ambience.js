// 光影氛圍：光束、暗角、飄浮光點，以及開始畫面的森林背景。
// 柔和的大面積圖層先畫到離屏 canvas，每幀只貼圖。
import { AMBIENCE, COLORS, TITLE_FIGURE, TITLE_STONES, VIEW_HEIGHT, VIEW_WIDTH } from '../config.js';
import { circle, glow, noise, polygon } from './shapes.js';

const LAYER_SCALE = 2;
const SHAFT_OVERSCAN = 1.1;

function makeLayer(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = VIEW_WIDTH * LAYER_SCALE;
  canvas.height = VIEW_HEIGHT * LAYER_SCALE;
  const ctx = canvas.getContext('2d');
  ctx.scale(LAYER_SCALE, LAYER_SCALE);
  draw(ctx);
  return canvas;
}

function drawShafts(ctx) {
  ctx.filter = `blur(${AMBIENCE.shaftBlur}px)`;
  for (let i = 0; i < AMBIENCE.shaftCount; i++) {
    const x = 40 + i * (VIEW_WIDTH / AMBIENCE.shaftCount) + noise(i, 1) * 50;
    const width = 26 + noise(i, 2) * 64;
    const slant = 70 + noise(i, 3) * 40;
    const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
    gradient.addColorStop(0, `${COLORS.shaft}88`);
    gradient.addColorStop(1, `${COLORS.shaft}00`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(x + slant, 0);
    ctx.lineTo(x + slant + width, 0);
    ctx.lineTo(x + width * 1.5, VIEW_HEIGHT);
    ctx.lineTo(x - width * 0.5, VIEW_HEIGHT);
    ctx.closePath();
    ctx.fill();
  }
  ctx.filter = 'none';
}

function drawVignette(ctx) {
  const cx = VIEW_WIDTH / 2;
  const cy = VIEW_HEIGHT / 2;
  const gradient = ctx.createRadialGradient(cx, cy, VIEW_HEIGHT * 0.42, cx, cy, VIEW_WIDTH * 0.62);
  gradient.addColorStop(0, `${COLORS.vignette}00`);
  gradient.addColorStop(1, COLORS.vignette);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}

function drawBackdrop(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  sky.addColorStop(0, COLORS.backdropTop);
  sky.addColorStop(0.55, COLORS.backdropMid);
  sky.addColorStop(1, COLORS.backdropBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  ctx.globalAlpha = 0.55;
  glow(ctx, 330, 190, 210, COLORS.titleGlow);
  ctx.globalAlpha = 1;

  // 遠景到近景的樹幹，越近越暗、越粗；中央留空給光。
  ctx.filter = 'blur(3px)';
  for (let i = 0; i < 22; i++) {
    const near = i % 3 === 0;
    const x = noise(i, 4) * VIEW_WIDTH;
    if (x > 210 && x < 430) continue;
    const width = near ? 30 + noise(i, 5) * 26 : 9 + noise(i, 5) * 12;
    ctx.globalAlpha = near ? 0.9 : 0.45;
    polygon(ctx, [
      [x - width * 0.4, -10], [x + width * 0.4, -10],
      [x + width * 0.9, VIEW_HEIGHT], [x - width * 0.9, VIEW_HEIGHT]
    ], near ? COLORS.shadow : COLORS.treeDark, 4);
  }
  ctx.filter = 'none';

  // 樹冠和草地的水彩色塊：上方暗綠成片，下方亮綠帶一點黃。
  for (let i = 0; i < 220; i++) {
    const top = i % 2 === 0;
    const x = noise(i, 6) * VIEW_WIDTH;
    const y = top ? noise(i, 7) * 120 - 10 : VIEW_HEIGHT - noise(i, 7) * 110;
    const colors = top ? COLORS.canopyBlobs : COLORS.meadowBlobs;
    ctx.globalAlpha = 0.3;
    glow(ctx, x, y, 16 + noise(i, 8) * 50, colors[i % colors.length]);
  }
  ctx.globalAlpha = 1;

  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.3;
  drawShafts(ctx);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function makeMoteSprite() {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  glow(ctx, size / 2, size / 2, size / 2, COLORS.mote);
  circle(ctx, size / 2, size / 2, 2.5, '#ffffff');
  return canvas;
}

let shaftLayer = null;
let vignetteLayer = null;
let backdropLayer = null;
let moteSprite = null;

export function drawLight(ctx, seconds, cameraX) {
  shaftLayer ??= makeLayer(drawShafts);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = AMBIENCE.shaftAlpha * (0.8 + Math.sin(seconds * 0.35) * 0.2);
  ctx.drawImage(
    shaftLayer, -cameraX * AMBIENCE.shaftParallax, 0,
    VIEW_WIDTH * SHAFT_OVERSCAN, VIEW_HEIGHT
  );
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

export function drawVignetteLayer(ctx) {
  vignetteLayer ??= makeLayer(drawVignette);
  ctx.globalAlpha = AMBIENCE.vignetteAlpha;
  ctx.drawImage(vignetteLayer, 0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.globalAlpha = 1;
}

// 光點固定在地圖座標上，隨鏡頭一起捲動：從地面升起、飄一小段後淡出，再從原處重生。
// areaWidth、areaHeight 是光點分布的範圍，數量依面積換算，密度才會一致。
export function drawMotes(ctx, seconds, cameraX, cameraY, areaWidth, areaHeight, boost = 1) {
  moteSprite ??= makeMoteSprite();
  const { moteDensity, moteRise, moteDrift, moteMinLife, moteMaxLife, moteMinSize, moteMaxSize } = AMBIENCE;
  const count = Math.round(moteDensity * areaWidth * areaHeight / (VIEW_WIDTH * VIEW_HEIGHT));
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i++) {
    const life = moteMinLife + (moteMaxLife - moteMinLife) * noise(i, 11);
    const age = (seconds / life + noise(i, 12)) % 1;
    const size = moteMinSize + (moteMaxSize - moteMinSize) * noise(i, 14);
    const sway = Math.sin(seconds * 0.6 + i) * moteDrift * age;
    const x = noise(i, 9) * areaWidth + sway - cameraX;
    const groundY = noise(i, 10) * areaHeight - cameraY;
    const y = groundY - age * moteRise;
    if (x < -size || x > VIEW_WIDTH + size || groundY < -size || y > VIEW_HEIGHT + size) continue;
    const fade = Math.sin(Math.PI * age);
    ctx.globalAlpha = Math.min(1, fade * 0.75 * boost);
    ctx.drawImage(moteSprite, x - size / 2, y - size / 2, size, size);
    // 地面上淡淡的倒影，讓光點看起來是在場景裡，而不是貼在畫面上。
    ctx.globalAlpha = Math.min(1, fade * 0.16 * boost);
    ctx.drawImage(moteSprite, x - size, groundY - size * 0.5, size * 2, size);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function drawStone(ctx, x, y, size, index, seconds) {
  const bob = Math.sin(seconds * 0.8 + index * 1.7) * 3;
  const top = y + bob;
  ctx.globalAlpha = 0.7;
  glow(ctx, x, top, size * 1.6, COLORS.rockGlow);
  ctx.globalAlpha = 1;
  polygon(ctx, [
    [x - size * 0.45, top - size * 0.5], [x + size * 0.2, top - size * 0.95],
    [x + size * 0.55, top - size * 0.2], [x + size * 0.3, top + size * 0.8],
    [x - size * 0.3, top + size * 0.6]
  ], COLORS.rock, 3);
  polygon(ctx, [
    [x - size * 0.25, top - size * 0.4], [x + size * 0.15, top - size * 0.7],
    [x + size * 0.3, top - size * 0.1], [x - size * 0.05, top + size * 0.1]
  ], COLORS.rockFacet, 1);
}

function fillPath(ctx, fill, draw) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  draw();
  ctx.fill();
}

// 斗篷下緣的弧形金邊，y 是兩端的高度，sag 是中央下垂量。
function drawTrimBand(ctx, cx, y, halfWidth, sag, thickness) {
  fillPath(ctx, COLORS.trim, () => {
    ctx.moveTo(cx - halfWidth, y);
    ctx.quadraticCurveTo(cx, y + sag, cx + halfWidth, y);
    ctx.lineTo(cx + halfWidth, y + thickness);
    ctx.quadraticCurveTo(cx, y + sag + thickness, cx - halfWidth, y + thickness);
    ctx.closePath();
  });
}

// 背對鏡頭的守林人：飄向左方的披風、金邊斗篷、發光的薄荷色頭髮。
function drawWardenFigure(ctx, seconds) {
  const { x: cx, y: cy } = TITLE_FIGURE;
  const sway = Math.sin(seconds * 0.7) * 5;

  const cape = ctx.createLinearGradient(cx - 120, 0, cx, 0);
  cape.addColorStop(0, `${COLORS.cloakDark}00`);
  cape.addColorStop(1, COLORS.cloakDark);
  fillPath(ctx, cape, () => {
    ctx.moveTo(cx - 8, cy - 4);
    ctx.bezierCurveTo(cx - 44, cy + 2, cx - 84, cy + 22 + sway, cx - 128, cy + 24 + sway);
    ctx.bezierCurveTo(cx - 92, cy + 42 + sway, cx - 58, cy + 74, cx + 6, cy + 74);
    ctx.closePath();
  });

  const cloak = ctx.createLinearGradient(0, cy - 10, 0, cy + 84);
  cloak.addColorStop(0, COLORS.cloakLight);
  cloak.addColorStop(1, COLORS.cloakDark);
  fillPath(ctx, cloak, () => {
    ctx.moveTo(cx - 9, cy - 12);
    ctx.bezierCurveTo(cx - 22, cy + 14, cx - 34, cy + 50, cx - 37, cy + 78);
    ctx.quadraticCurveTo(cx, cy + 92, cx + 37, cy + 78);
    ctx.bezierCurveTo(cx + 34, cy + 50, cx + 22, cy + 14, cx + 9, cy - 12);
    ctx.closePath();
  });
  drawTrimBand(ctx, cx, cy + 66, 36, 13, 5);
  drawTrimBand(ctx, cx, cy + 10, 19, 7, 3);

  ctx.globalAlpha = 0.75;
  glow(ctx, cx, cy - 22, 46, COLORS.titleGlow);
  ctx.globalAlpha = 1;
  fillPath(ctx, COLORS.player, () => {
    ctx.moveTo(cx - 12, cy - 20);
    ctx.quadraticCurveTo(cx - 32, cy - 12 + sway * 0.4, cx - 42, cy - 16 + sway * 0.6);
    ctx.quadraticCurveTo(cx - 30, cy - 2, cx - 6, cy - 6);
    ctx.closePath();
  });
  circle(ctx, cx, cy - 22, 15, COLORS.player);
  ctx.globalAlpha = 0.8;
  circle(ctx, cx + 4, cy - 27, 8, COLORS.playerLight);
  ctx.globalAlpha = 1;
}

export function drawForestBackdrop(ctx, seconds) {
  backdropLayer ??= makeLayer(drawBackdrop);
  ctx.drawImage(backdropLayer, 0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  TITLE_STONES.forEach(([x, y, size], index) => drawStone(ctx, x, y, size, index, seconds));
  drawWardenFigure(ctx, seconds);
  drawMotes(ctx, seconds, 0, 0, VIEW_WIDTH, VIEW_HEIGHT, 1.4);
  drawVignetteLayer(ctx);
}
