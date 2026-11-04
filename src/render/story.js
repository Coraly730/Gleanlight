// 序章的畫面與結局的最後一張卡片。全部用幾何圖形和光暈畫。
import { COLORS, CUTSCENE_FADE_SECONDS, UI, VIEW_HEIGHT, VIEW_WIDTH } from '../config.js';
import { ELEMENT_COLORS } from '../data/regions.js';
import { circle, glow, noise, polygon, text } from './shapes.js';
import { wrapLines } from './ui.js';

const CX = VIEW_WIDTH / 2;
const CY = VIEW_HEIGHT / 2 - 30;

function backdrop(ctx, top, bottom) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  sky.addColorStop(0, top);
  sky.addColorStop(1, bottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}

// 遠處的樹影，dim 越大越暗。
function treeline(ctx, dim) {
  ctx.globalAlpha = dim;
  ctx.filter = 'blur(3px)';
  for (let i = 0; i < 18; i++) {
    const x = noise(i, 3) * VIEW_WIDTH;
    const height = 60 + noise(i, 4) * 90;
    const base = 250;
    circle(ctx, x, base - height, 18 + noise(i, 5) * 22, COLORS.treeDark);
    polygon(ctx, [[x - 4, base], [x + 4, base], [x + 2, base - height], [x - 2, base - height]], COLORS.shadow, 1);
  }
  ctx.filter = 'none';
  ctx.globalAlpha = 1;
}

function lightSeed(ctx, x, y, radius, seconds, alpha = 1) {
  ctx.globalAlpha = alpha * 0.7;
  glow(ctx, x, y, radius * 4, COLORS.titleGlow);
  ctx.globalAlpha = alpha;
  circle(ctx, x, y, radius, '#ffffff');
  ctx.globalAlpha = 1;
}

function fourLights(ctx, seconds, spread, alpha) {
  const elements = ['sun', 'water', 'earth', 'moon'];
  elements.forEach((element, index) => {
    const angle = seconds * 0.6 + index * Math.PI / 2;
    const x = CX + Math.cos(angle) * spread;
    const y = CY + Math.sin(angle) * spread * 0.45;
    ctx.globalAlpha = alpha;
    glow(ctx, x, y, 16, ELEMENT_COLORS[element]);
    circle(ctx, x, y, 3, ELEMENT_COLORS[element]);
  });
  ctx.globalAlpha = 1;
}

function grayTide(ctx, seconds, reach) {
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < 40; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = CX + side * (VIEW_WIDTH / 2 - reach * noise(i, 1) * VIEW_WIDTH * 0.45) + Math.sin(seconds + i) * 6;
    const y = noise(i, 2) * VIEW_HEIGHT * 0.8;
    glow(ctx, x, y, 30 + noise(i, 3) * 40, COLORS.tide);
  }
  ctx.globalAlpha = 1;
}

const ARTS = {
  light: (ctx, seconds) => {
    backdrop(ctx, '#0b1f1c', '#163a31');
    treeline(ctx, 0.6);
    fourLights(ctx, seconds, 60, 0.9);
    lightSeed(ctx, CX, CY, 6, seconds);
  },
  tide: (ctx, seconds) => {
    backdrop(ctx, '#0b1716', '#1a2a27');
    treeline(ctx, 0.5);
    lightSeed(ctx, CX, CY, 5, seconds, 0.8);
    grayTide(ctx, seconds, 0.6 + Math.sin(seconds * 0.5) * 0.1);
  },
  leave: (ctx, seconds) => {
    backdrop(ctx, '#091413', '#121f1d');
    treeline(ctx, 0.35);
    const walk = (seconds * 8) % 160;
    const x = CX - 40 + walk;
    // 守林人：斗篷和手上的光，往畫面右邊走遠。
    polygon(ctx, [[x - 7, CY + 30], [x + 7, CY + 30], [x, CY + 6]], COLORS.cloak, 3);
    circle(ctx, x, CY + 6, 6, COLORS.player);
    lightSeed(ctx, x + 9, CY + 16, 3, seconds);
    ctx.globalAlpha = 0.5;
    for (let i = 1; i < 6; i++) glow(ctx, x - i * 26, CY + 30, 22, COLORS.tide);
    ctx.globalAlpha = 1;
  },
  seed: (ctx, seconds) => {
    backdrop(ctx, '#070f0e', '#0f1b19');
    const fall = Math.min(1, (seconds % 6) / 3);
    lightSeed(ctx, CX, 40 + fall * (CY + 40 - 40), 3, seconds);
    if (fall >= 1) {
      polygon(ctx, [[CX, CY + 40], [CX - 6, CY + 32], [CX - 1, CY + 36]], COLORS.stem, 1);
      polygon(ctx, [[CX, CY + 40], [CX + 7, CY + 30], [CX + 1, CY + 36]], COLORS.stem, 1);
    }
  },
  wake: (ctx, seconds) => {
    backdrop(ctx, '#0d2a27', '#2c6b4f');
    treeline(ctx, 0.7);
    ctx.globalAlpha = 0.6;
    glow(ctx, CX, CY + 20, 120, COLORS.titleGlow);
    ctx.globalAlpha = 1;
    const bob = Math.sin(seconds * 1.4) * 2;
    polygon(ctx, [[CX - 10, CY + 44], [CX + 10, CY + 44], [CX, CY + 14 + bob]], COLORS.cloak, 3);
    circle(ctx, CX, CY + 12 + bob, 8, COLORS.player);
    circle(ctx, CX - 2, CY + 9 + bob, 3, COLORS.playerLight);
  }
};

// cutscene：{ pages, page, seconds }，seconds 是這一頁顯示了多久。
export function drawPrologue(ctx, cutscene, seconds) {
  const page = cutscene.pages[cutscene.page];
  ARTS[page.art](ctx, seconds);
  const fade = Math.min(1, cutscene.seconds / CUTSCENE_FADE_SECONDS);
  ctx.globalAlpha = fade;
  wrapLines(ctx, page.text, 460, 13).forEach((row, index, rows) => {
    text(ctx, row, CX, 270 + (index - (rows.length - 1) / 2) * 22, {
      size: 13, color: COLORS.title, font: UI.titleFont, align: 'center'
    });
  });
  ctx.globalAlpha = 1;
  text(ctx, `空白鍵：下一頁　Esc：跳過（${cutscene.page + 1}/${cutscene.pages.length}）`, VIEW_WIDTH - 16, VIEW_HEIGHT - 14, {
    size: 8, color: COLORS.textDim, font: UI.font, align: 'right'
  });
}

// 結局最後的卡片：標題、感謝、這一輪的紀錄。
export function drawEndingCard(ctx, card, lines, cutscene) {
  ctx.globalAlpha = Math.min(1, cutscene.seconds / CUTSCENE_FADE_SECONDS) * 0.85;
  ctx.fillStyle = COLORS.screen;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.globalAlpha = Math.min(1, cutscene.seconds / CUTSCENE_FADE_SECONDS);
  ctx.shadowColor = COLORS.titleGlow;
  ctx.shadowBlur = 16;
  text(ctx, card.title, CX, 110, { size: 40, color: COLORS.title, font: UI.titleFont, align: 'center', weight: 'bold' });
  ctx.shadowBlur = 0;
  text(ctx, card.subtitle, CX, 150, { size: 14, color: COLORS.selected, font: UI.titleFont, align: 'center' });
  lines.forEach((row, index) => {
    text(ctx, row, CX, 190 + index * 18, { size: 10, color: COLORS.text, font: UI.font, align: 'center' });
  });
  if (cutscene.ready) {
    ctx.globalAlpha *= 0.65 + Math.sin(cutscene.seconds * 2.5) * 0.35;
    text(ctx, card.note, CX, 300, { size: 10, color: COLORS.textDim, font: UI.font, align: 'center' });
  }
  ctx.globalAlpha = 1;
}
