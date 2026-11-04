// 地圖、作物、角色、日夜濾鏡。
// 等角（2.5D）投影：遊戲邏輯仍用方格座標，只有畫的時候換算成菱形格。
// 方格的 +x 往畫面右下、+y 往畫面左下，x + y 越大越靠近鏡頭，物件依這個值由後往前畫。
import {
  ACTION_LUNGE_PX, ACTION_LUNGE_SECONDS, AMBIENCE, COLORS, CROP_DOT_MAX, CROP_DOT_MIN,
  GROUND_CACHE_SCALE, ISO, POP_RISE_PX, POP_SECONDS, SPIRIT_BOB_PX, SPIRIT_BOB_SPEED, UI,
  VIEW_HEIGHT, VIEW_WIDTH
} from '../config.js';
import { CROPS } from '../data/crops.js';
import { RECIPES } from '../data/recipes.js';
import { ELEMENT_COLORS, REGIONS } from '../data/regions.js';
import { SPIRITS } from '../data/spirits.js';
import { patchesAt } from '../systems/blessing.js';
import { cropProgress, tileKey } from '../systems/farming.js';
import { gatherPointAt, isGatherable } from '../systems/gather.js';
import { FACING, exitAt, facingTile, isExitOpen, spiritAt, tileDefAt } from '../systems/player.js';
import { hasNews } from '../systems/quests.js';
import { saturationOf } from '../systems/restore.js';
import { isSpiritPresent, nightAlpha } from '../systems/time.js';
import { drawLight, drawMotes, drawVignetteLayer } from './ambience.js';
import { circle, glow, line, noise, polygon, text } from './shapes.js';

const HW = ISO.tileWidth / 2;
const HH = ISO.tileHeight / 2;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// 方格座標 → 地圖畫布座標（整數座標是格子中心）。左上角留 topPad 給後排高的樹。
function project(region, x, y) {
  return { x: (x - y) * HW + region.map.length * HW, y: (x + y) * HH + ISO.topPad + HH };
}

function cameraFor(region, focus) {
  const { width, height } = mapSize(region);
  return {
    x: clamp(focus.x - VIEW_WIDTH / 2, 0, width - VIEW_WIDTH),
    y: clamp(focus.y - ISO.bodyLift - VIEW_HEIGHT / 2, 0, height - VIEW_HEIGHT)
  };
}

// 畫面上的點 → 地面上那一格（view 是相機跟著的玩家位置）。點到樹冠等高物件時，回傳的是後方地面的格子。
export function screenToTile(state, view, point) {
  const region = REGIONS[state.player.region];
  const camera = cameraFor(region, project(region, view.x, view.y));
  const u = (point.x + camera.x - region.map.length * HW) / HW;
  const v = (point.y + camera.y - ISO.topPad - HH) / HH;
  return { x: Math.round((u + v) / 2), y: Math.round((v - u) / 2) };
}

function mapSize(region) {
  const cols = region.map[0].length;
  const rows = region.map.length;
  return { width: (cols + rows) * HW, height: (cols + rows) * HH + ISO.topPad };
}

// 方格方向 → 畫面上的單位方向。
function screenDirection(dx, dy) {
  const x = (dx - dy) * HW;
  const y = (dx + dy) * HH;
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

function diamondPoints(cx, cy, hw = HW, hh = HH, lift = 0) {
  return [[cx, cy - hh - lift], [cx + hw, cy - lift], [cx, cy + hh - lift], [cx - hw, cy - lift]];
}

function diamond(ctx, cx, cy, color, hw = HW, hh = HH, round = 2) {
  polygon(ctx, diamondPoints(cx, cy, hw, hh), color, round);
}

function strokeDiamond(ctx, cx, cy, color, hw, hh, width = 1.5) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  diamondPoints(cx, cy, hw, hh).forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.stroke();
}

// 地面上的圓（方格裡的圓投影後是 2:1 的橢圓）。
function groundEllipse(ctx, cx, cy, radius, draw) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, HH / HW);
  draw(radius);
  ctx.restore();
}

function sparkle(ctx, x, y, reach, color) {
  polygon(ctx, [
    [x, y - reach], [x + 1, y - 1], [x + reach, y], [x + 1, y + 1],
    [x, y + reach], [x - 1, y + 1], [x - reach, y], [x - 1, y - 1]
  ], color, 0.5);
}

function shadow(ctx, cx, cy, radius, alpha = 0.35) {
  ctx.globalAlpha = alpha;
  groundEllipse(ctx, cx, cy, radius, (r) => circle(ctx, 0, 0, r, COLORS.shadow));
  ctx.globalAlpha = 1;
}

// ---------- 靜態地面 ----------

function eachTile(region, draw) {
  region.map.forEach((row, ty) => {
    for (let tx = 0; tx < row.length; tx++) {
      const { x, y } = project(region, tx, ty);
      draw(tileDefAt(region, tx, ty).kind, tx, ty, x, y);
    }
  });
}

function mapOutline(region) {
  const cols = region.map[0].length;
  const rows = region.map.length;
  return [[-0.5, -0.5], [cols - 0.5, -0.5], [cols - 0.5, rows - 0.5], [-0.5, rows - 0.5]]
    .map(([x, y]) => project(region, x, y))
    .map(({ x, y }) => [x, y - HH]);
}

function drawGroundBlobs(ctx, region, width, height) {
  const colors = COLORS.groundBlobs;
  const count = Math.round(region.map.length * region.map[0].length * AMBIENCE.groundBlobsPerTile);
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = 0.14 + noise(i, 1) * 0.2;
    glow(ctx, noise(i, 2) * width, noise(i, 3) * height, 18 + noise(i, 4) * 56, colors[i % colors.length]);
  }
  ctx.globalAlpha = 1;
}

function drawGrass(ctx, tx, ty, cx, cy) {
  for (let salt = 0; salt < 3; salt++) {
    const x = cx + (noise(tx, ty, salt) - 0.5) * HW * 1.2;
    const y = cy + (noise(ty, tx, salt + 5) - 0.5) * HH * 1.2;
    const lean = noise(tx, ty, salt + 9) * 4 - 2;
    ctx.globalAlpha = 0.45;
    line(ctx, x, y, x + lean, y - 5, COLORS.grass);
    line(ctx, x + 2, y, x + 2 + lean, y - 4, COLORS.grass);
  }
  ctx.globalAlpha = 1;
  if (noise(tx, ty, 21) < 0.06) {
    circle(ctx, cx + (noise(tx, ty, 22) - 0.5) * HW, cy + (noise(tx, ty, 23) - 0.5) * HH, 1.3, COLORS.flower);
  }
}

// 採集點候選格的固定標記：採完或時段外也看得到，玩家才知道這格不能鋤。
function drawGatherGround(ctx, cx, cy) {
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = COLORS.gatherMark;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  groundEllipse(ctx, cx, cy, HW * 0.6, (r) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

// 靜態地面先畫成一張大圖：色塊互相暈開，比每格各畫各的更像水彩。
function buildGround(region) {
  const { width, height } = mapSize(region);
  const canvas = document.createElement('canvas');
  canvas.width = width * GROUND_CACHE_SCALE;
  canvas.height = height * GROUND_CACHE_SCALE;
  const ctx = canvas.getContext('2d');
  ctx.scale(GROUND_CACHE_SCALE, GROUND_CACHE_SCALE);

  ctx.save();
  polygon(ctx, mapOutline(region), COLORS.ground, 6);
  ctx.clip();
  drawGroundBlobs(ctx, region, width, height);
  ctx.restore();

  eachTile(region, (kind, tx, ty, cx, cy) => {
    if (['soil', 'grass', 'spirit', 'tree', 'rock', 'rest'].includes(kind)) drawGrass(ctx, tx, ty, cx, cy);
    if (kind === 'grass') drawGatherGround(ctx, cx, cy);
    else if (kind === 'path' || kind === 'exit') diamond(ctx, cx, cy, COLORS.path, HW + 3, HH + 1.5, 6);
    else if (kind === 'water') diamond(ctx, cx, cy, COLORS.waterEdge, HW + 3, HH + 1.5, 8);
  });
  eachTile(region, (kind, tx, ty, cx, cy) => {
    if (kind === 'path') {
      ctx.globalAlpha = 0.5;
      glow(ctx, cx, cy, 20, COLORS.pathLight);
      ctx.globalAlpha = 1;
      circle(ctx, cx + (noise(tx, ty, 31) - 0.5) * HW, cy + (noise(tx, ty, 32) - 0.5) * HH, 1.5, COLORS.pebble);
    } else if (kind === 'water') {
      diamond(ctx, cx, cy, COLORS.water, HW, HH, 4);
    } else if (kind === 'floor' || kind === 'bed' || kind === 'bench' || kind === 'wall') {
      diamond(ctx, cx, cy, COLORS.floor, HW, HH, 1);
      line(ctx, cx - HW / 2, cy + HH / 2, cx + HW / 2 - 4, cy - HH / 2 + 2, COLORS.floorLine, 0.75);
    }
  });
  return canvas;
}

const groundCache = new Map();

function groundFor(region) {
  if (!groundCache.has(region)) groundCache.set(region, buildGround(region));
  return groundCache.get(region);
}

// ---------- 地面層（在物件之下） ----------

function drawRipples(ctx, tx, ty, cx, cy, seconds) {
  const ripple = Math.sin(seconds * 1.5 + tx + ty * 2) * 3;
  ctx.globalAlpha = 0.7;
  line(ctx, cx - 10 + ripple, cy - 3, cx + 2 + ripple, cy - 3, COLORS.waterLine, 1.2);
  line(ctx, cx - 2 - ripple, cy + 4, cx + 9 - ripple, cy + 4, COLORS.waterLine, 1.2);
  ctx.globalAlpha = 1;
}

function drawSoilState(ctx, tile, cx, cy) {
  diamond(ctx, cx, cy, COLORS.soilEdge, HW - 2, HH - 1, 3);
  diamond(ctx, cx, cy + 1, tile.watered ? COLORS.soilWatered : COLORS.soilTilled, HW - 6, HH - 3, 3);
  if (tile.watered) {
    ctx.globalAlpha = 0.5;
    line(ctx, cx - 9, cy - 1, cx - 1, cy - 1, COLORS.soilSheen, 1.2);
    line(ctx, cx + 1, cy + 4, cx + 8, cy + 4, COLORS.soilSheen, 1.2);
    ctx.globalAlpha = 1;
  }
  // 祝福過的格子右角有一顆金色星芒，收成時多一份。
  if (tile.blessed) sparkle(ctx, cx + HW - 9, cy - 2, 3.5, COLORS.blessed);
  if (tile.purified) {
    ctx.globalAlpha = 0.7;
    strokeDiamond(ctx, cx, cy, COLORS.purified, HW - 2, HH - 1, 1);
    ctx.globalAlpha = 1;
  }
}

// 採集點用金色地面光環和閃爍星芒標示，石頭等地形是青綠色的光，不會混在一起。
function drawGatherPoint(ctx, point, cx, cy, seconds) {
  const pulse = Math.sin(seconds * 2.4 + point.x) * 0.5 + 0.5;
  ctx.globalAlpha = 0.45 + pulse * 0.3;
  groundEllipse(ctx, cx, cy, 16, (r) => glow(ctx, 0, 0, r, COLORS.gatherMark));
  ctx.strokeStyle = COLORS.gatherMark;
  ctx.lineWidth = 1.5;
  groundEllipse(ctx, cx, cy, 12 + pulse * 2, (r) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
  const top = cy - 5;
  if (point.item === 'twig') {
    line(ctx, cx - 8, top + 4, cx + 7, top - 3, COLORS.wood, 2.5);
    line(ctx, cx - 6, top - 4, cx + 8, top + 4, COLORS.treeTrunk, 2.5);
    line(ctx, cx + 1, top, cx + 3, top - 6, COLORS.wood, 1.5);
  } else if (point.item === 'stone') {
    // 一小堆淺色卵石，和地形上單顆的深色大石頭形狀不同。
    circle(ctx, cx - 5, top + 3, 4, COLORS.pebble2);
    circle(ctx, cx + 5, top + 3, 4.5, COLORS.pebble2);
    circle(ctx, cx, top - 1, 4.5, COLORS.pebble1);
    circle(ctx, cx - 1.5, top - 2.5, 1.2, '#ffffff');
  } else if (point.item === 'moondust') {
    // 月塵：一小撮淡紫色的光粉。
    glow(ctx, cx, top, 12, COLORS.moonGlow);
    for (const [dx, dy, r] of [[-4, 2, 1.6], [3, 3, 1.4], [0, -2, 1.9], [5, -3, 1.1], [-3, -4, 1]]) {
      circle(ctx, cx + dx, top + dy, r, COLORS.moonGlow);
    }
    circle(ctx, cx, top - 2, 0.9, '#ffffff');
  } else if (point.item === 'dew') {
    glow(ctx, cx, top, 11, COLORS.dew);
    polygon(ctx, [[cx, top - 7], [cx + 4, top + 1], [cx, top + 5], [cx - 4, top + 1]], COLORS.dew, 2);
    circle(ctx, cx - 1, top + 1, 1.2, '#ffffff');
  } else {
    // 稀有素材（例如光絲）：一團亮光加幾道細絲。
    glow(ctx, cx, top, 14, COLORS.lens);
    for (const lean of [-5, 0, 5]) line(ctx, cx + lean, top + 6, cx + lean * 0.4, top - 6, COLORS.lens, 1.2);
    circle(ctx, cx, top, 2, '#ffffff');
  }
  sparkle(ctx, cx + 10, top - 10, (3 + pulse * 3) * (point.rare ? 1.6 : 1), '#ffffff');
}

// ---------- 立體物件 ----------

// 立方塊：上面是抬高的菱形，左右兩面往下接到地面。
function drawBlock(ctx, cx, cy, height, top, left, right, hw = HW, hh = HH) {
  polygon(ctx, [[cx - hw, cy - height], [cx, cy + hh - height], [cx, cy + hh], [cx - hw, cy]], left, 1);
  polygon(ctx, [[cx, cy + hh - height], [cx + hw, cy - height], [cx + hw, cy], [cx, cy + hh]], right, 1);
  polygon(ctx, diamondPoints(cx, cy, hw, hh, height), top, 1);
}

function drawTree(ctx, tx, ty, cx, cy, seconds) {
  const lean = noise(tx, ty, 2) * 4 - 2;
  const sway = Math.sin(seconds * 0.6 + tx + ty) * 0.8;
  const top = cy - 30;
  shadow(ctx, cx, cy, 15);
  polygon(ctx, [[cx - 4, cy + 1], [cx + 4, cy + 1], [cx + 1, cy - 18], [cx - 1, cy - 18]], COLORS.treeTrunk, 1);
  circle(ctx, cx + lean + sway, top, 17, COLORS.treeDark);
  circle(ctx, cx - 3 + lean + sway, top - 4, 13, COLORS.treeMid);
  circle(ctx, cx - 6 + lean + sway, top - 9, 6, COLORS.treeLight);
}

// 石頭會微微浮在地面上，影子留在原地。
function drawRock(ctx, tx, ty, cx, cy, seconds) {
  const lift = 9 + Math.sin(seconds * 0.9 + tx * 2 + ty) * 2;
  const y = cy - lift;
  shadow(ctx, cx, cy, 10, 0.4);
  ctx.globalAlpha = 0.4;
  glow(ctx, cx, y, 20, COLORS.rockGlow);
  ctx.globalAlpha = 1;
  polygon(ctx, [
    [cx - 8, y + 9], [cx - 11, y - 1], [cx - 4, y - 10], [cx + 6, y - 8], [cx + 11, y + 2], [cx + 6, y + 10]
  ], COLORS.rock, 4);
  polygon(ctx, [[cx - 5, y], [cx - 2, y - 7], [cx + 5, y - 4], [cx + 2, y + 3]], COLORS.rockFacet, 1);
}

function drawBed(ctx, region, tx, ty, cx, cy) {
  drawBlock(ctx, cx, cy, 7, COLORS.bed, COLORS.cloakDark, COLORS.wall, HW - 5, HH - 2.5);
  if (tileDefAt(region, tx, ty - 1).kind !== 'bed') {
    polygon(ctx, diamondPoints(cx + 4, cy - 2, 9, 4.5, 9), COLORS.pillow, 2);
  }
}

function drawBench(ctx, cx, cy) {
  drawBlock(ctx, cx, cy, 12, COLORS.wood, COLORS.floorLine, COLORS.treeTrunk, HW - 6, HH - 3);
  line(ctx, cx - 9, cy - 14, cx - 1, cy - 11, COLORS.metal, 2);
  circle(ctx, cx + 6, cy - 14, 3, COLORS.lens);
}

// 各區的休息處：鋪在地上的一張葉墊和小枕頭。
function drawRest(ctx, cx, cy) {
  drawBlock(ctx, cx, cy, 4, COLORS.treeLight, COLORS.treeMid, COLORS.treeDark, HW - 6, HH - 3);
  polygon(ctx, diamondPoints(cx + 5, cy - 1, 8, 4, 6), COLORS.pillow, 2);
}

// 出口：打開時地上有一圈指向外面的光；還沒打開時是一道目標區域顏色的光牆。
function drawExit(ctx, state, region, tx, ty, cx, cy, seconds) {
  const exit = exitAt(state.player.region, tx, ty);
  if (!exit) return;
  const color = REGIONS[exit.to].color;
  const pulse = Math.sin(seconds * 2 + tx) * 0.5 + 0.5;
  if (isExitOpen(state, exit)) {
    ctx.globalAlpha = 0.35 + pulse * 0.3;
    groundEllipse(ctx, cx, cy, HW * 0.8, (r) => glow(ctx, 0, 0, r, color));
    ctx.globalAlpha = 1;
    sparkle(ctx, cx, cy - 6 - pulse * 3, 4, '#ffffff');
    return;
  }
  ctx.globalAlpha = 0.25 + pulse * 0.15;
  drawBlock(ctx, cx, cy, 34, color, color, color, HW - 4, HH - 2);
  ctx.globalAlpha = 1;
}

function drawObject(ctx, kind, region, tx, ty, cx, cy, seconds) {
  if (kind === 'wall') drawBlock(ctx, cx, cy, ISO.wallHeight, COLORS.wallTop, COLORS.wall, COLORS.wallSide);
  else if (kind === 'bed') drawBed(ctx, region, tx, ty, cx, cy);
  else if (kind === 'bench') drawBench(ctx, cx, cy);
  else if (kind === 'rest') drawRest(ctx, cx, cy);
  else if (kind === 'tree') drawTree(ctx, tx, ty, cx, cy, seconds);
  else if (kind === 'rock') drawRock(ctx, tx, ty, cx, cy, seconds);
}

const TALL_KINDS = new Set(['wall', 'bed', 'bench', 'rest', 'tree', 'rock']);
const LOW_KINDS = new Set(['bed', 'bench', 'rest']);

function drawCrop(ctx, tile, cx, cy) {
  const crop = CROPS[tile.crop];
  const progress = cropProgress(tile);
  const radius = CROP_DOT_MIN + (CROP_DOT_MAX - CROP_DOT_MIN) * progress;
  const top = cy - 4 - progress * 8;
  if (tile.growth > 0) line(ctx, cx, cy + 1, cx, top, COLORS.stem, 2);
  circle(ctx, cx, top - radius * 0.6, radius, crop.color);
  circle(ctx, cx - radius * 0.3, top - radius * 0.9, radius * 0.35, COLORS.playerLight);
  if (tile.state === 'ready') {
    const light = ELEMENT_COLORS[crop.element];
    const peak = top - radius * 1.6 - 3;
    glow(ctx, cx, peak, 12, light);
    circle(ctx, cx, peak, 2.5, '#ffffff');
  }
}

function drawDevice(ctx, device, cx, cy, seconds) {
  const light = ELEMENT_COLORS[RECIPES[device.type].element];
  shadow(ctx, cx, cy, 8);
  ctx.globalAlpha = 0.6 + Math.sin(seconds * 1.5) * 0.15;
  glow(ctx, cx, cy - 16, 20, light);
  ctx.globalAlpha = 1;
  line(ctx, cx, cy, cx, cy - 10, COLORS.wood, 3);
  circle(ctx, cx, cy - 16, 8, COLORS.metal);
  circle(ctx, cx, cy - 16, 6, COLORS.lens);
  circle(ctx, cx - 2, cy - 18, 1.5, '#ffffff');
}

function drawPlayer(ctx, player, cx, cy, lungeSeconds) {
  const facing = FACING[player.facing];
  const dir = screenDirection(facing.x, facing.y);
  const lunge = Math.sin(Math.PI * lungeSeconds / ACTION_LUNGE_SECONDS) * ACTION_LUNGE_PX;
  const px = cx + dir.x * lunge;
  const py = cy - ISO.bodyLift + dir.y * lunge;
  const side = { x: -dir.y, y: dir.x };
  const along = (forward, across) => [
    px + dir.x * forward + side.x * across,
    py + dir.y * forward + side.y * across
  ];

  shadow(ctx, cx, cy, 10, 0.4);
  ctx.globalAlpha = 0.5;
  glow(ctx, px, py, 22, COLORS.titleGlow);
  ctx.globalAlpha = 1;
  // 斗篷尖端指向面向，靠近尖端的金邊讓方向更好辨認。
  polygon(ctx, [along(0, 10), along(0, -10), along(16, 0)], COLORS.cloak, 3);
  polygon(ctx, [along(8, 5.5), along(8, -5.5), along(11, -3.5), along(11, 3.5)], COLORS.trim, 1);
  circle(ctx, px, py, 8.5, COLORS.player);
  circle(ctx, px - 2.5, py - 3, 3.5, COLORS.playerLight);
}

// 精靈畫在夜晚濾鏡之上，入夜後依然明亮。只在夜晚出現的精靈白天只剩淡淡的影子。
// at 是另外指定的位置（結局時大家聚在家門前），沒有時用資料裡的位置。
function drawSpirit(ctx, state, region, spiritId, seconds, at = null) {
  const { color, name } = SPIRITS[spiritId];
  const { x, y } = at ?? SPIRITS[spiritId];
  const ground = project(region, x, y);
  const bob = Math.sin(seconds * SPIRIT_BOB_SPEED + x) * SPIRIT_BOB_PX;
  const cx = ground.x;
  const cy = ground.y - 22 + bob;
  if (!at && !isSpiritPresent(spiritId, state.minutes)) {
    ctx.globalAlpha = 0.22;
    circle(ctx, cx, cy, 8, color);
    ctx.globalAlpha = 0.5;
    text(ctx, `${name}（夜晚）`, cx, ground.y + 12, { size: 8, color: COLORS.textDim, font: UI.font, align: 'center' });
    ctx.globalAlpha = 1;
    return;
  }
  shadow(ctx, cx, ground.y, 8, 0.3);
  ctx.globalAlpha = 0.8;
  glow(ctx, cx, cy, 28, color);
  ctx.globalAlpha = 1;
  circle(ctx, cx, cy, 9, color);
  circle(ctx, cx - 3, cy - 3, 3, COLORS.playerLight);
  if (!at && hasNews(state, spiritId)) {
    const top = cy - 19;
    glow(ctx, cx, top, 9, COLORS.lens);
    polygon(ctx, [[cx, top - 4], [cx + 3, top], [cx, top + 4], [cx - 3, top]], COLORS.selected, 0.5);
  }
  ctx.shadowColor = COLORS.nameShadow;
  ctx.shadowBlur = 3;
  text(ctx, name, cx, ground.y + 12, { size: 9, color, font: UI.font, align: 'center', weight: 'bold' });
  ctx.shadowBlur = 0;
}

// 動作成功或沒有效果時，在目標格畫一圈擴散的光暈，有耗體力就飄出數字。
function drawPops(ctx, region, pops) {
  for (const pop of pops) {
    const progress = 1 - pop.seconds / POP_SECONDS;
    const { x: cx, y: cy } = project(region, pop.x, pop.y);
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = pop.color;
    ctx.lineWidth = 2;
    groundEllipse(ctx, cx, cy, 10 + progress * 12, (r) => {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    if (pop.label) {
      text(ctx, pop.label, cx, cy - 16 - progress * POP_RISE_PX, {
        size: 10, color: pop.color, font: UI.font, align: 'center', weight: 'bold'
      });
    }
  }
  ctx.globalAlpha = 1;
}

// 光斑用加亮混色疊在畫面上，再依區域畫出範圍：陽光是虛線圈，漣水澤是往外擴散的漣漪，苔根丘是發光的地脈。
function strokeGroundCircle(ctx, x, y, radius) {
  groundEllipse(ctx, x, y, radius, (r) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  });
}

function drawPatchOutline(ctx, style, x, y, radius, index, seconds) {
  if (style === 'ripple') {
    for (const offset of [0, 0.5]) {
      const wave = (seconds * 0.35 + offset + index * 0.2) % 1;
      ctx.globalAlpha *= 1 - wave * 0.6;
      strokeGroundCircle(ctx, x, y, radius * (0.35 + wave * 0.65));
    }
    return;
  }
  if (style === 'vein') {
    ctx.beginPath();
    for (let branch = 0; branch < 5; branch++) {
      const angle = (branch / 5) * Math.PI * 2 + index;
      ctx.moveTo(x, y);
      for (let step = 1; step <= 4; step++) {
        const bend = angle + Math.sin(branch * 7 + step * 3 + index) * 0.5;
        const reach = radius * step / 4;
        ctx.lineTo(x + Math.cos(bend) * reach, y + Math.sin(bend) * reach * HH / HW);
      }
    }
    ctx.stroke();
    return;
  }
  if (style === 'star') {
    // 星光：圈裡幾顆一閃一閃的星芒。
    ctx.setLineDash([1, 5]);
    strokeGroundCircle(ctx, x, y, radius);
    ctx.setLineDash([]);
    const alpha = ctx.globalAlpha;
    for (let star = 0; star < 6; star++) {
      const angle = star * 2.4 + index;
      const reach = radius * (0.25 + noise(index, star) * 0.65);
      ctx.globalAlpha = alpha * (0.5 + Math.sin(seconds * 3 + star * 1.7) * 0.5);
      sparkle(ctx, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach * HH / HW, 3, '#ffffff');
    }
    return;
  }
  ctx.setLineDash([4, 4]);
  strokeGroundCircle(ctx, x, y, radius);
  ctx.setLineDash([]);
}

function drawPatches(ctx, state, region, seconds) {
  const patches = patchesAt(state.player.region, state.minutes);
  if (patches.length === 0) return;
  const { color, style } = region.blessing;
  ctx.globalCompositeOperation = 'lighter';
  for (const patch of patches) {
    const { x, y } = project(region, patch.x, patch.y);
    ctx.globalAlpha = 0.4 * patch.strength;
    groundEllipse(ctx, x, y, patch.radius * HW * Math.SQRT2 * 1.3, (r) => glow(ctx, 0, 0, r, color));
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  patches.forEach((patch, index) => {
    const { x, y } = project(region, patch.x, patch.y);
    ctx.globalAlpha = 0.5 * patch.strength;
    drawPatchOutline(ctx, style, x, y, patch.radius * HW * Math.SQRT2, index, seconds);
  });
  ctx.globalAlpha = 1;
}

// 夜晚濾鏡之上的光：月光作物和月光燈保持發光，成熟的星燈果照亮周圍的地面。
// 白天也畫一點點，但入夜後才明顯。
function drawNightLights(ctx, region, tiles, devices, alpha) {
  const strength = 0.25 + alpha / 0.45 * 0.75;
  ctx.globalCompositeOperation = 'lighter';
  for (const [key, tile] of Object.entries(tiles)) {
    if (!tile.crop || CROPS[tile.crop].element !== 'moon') continue;
    const [tx, ty] = key.split(',').map(Number);
    const { x, y } = project(region, tx, ty);
    const progress = cropProgress(tile);
    if (CROPS[tile.crop].glow && tile.state === 'ready') {
      ctx.globalAlpha = 0.55 * strength;
      groundEllipse(ctx, x, y, HW * 2.6, (r) => glow(ctx, 0, 0, r, COLORS.starlampGlow));
      ctx.globalAlpha = 0.8 * strength;
      glow(ctx, x, y - 16, 16, COLORS.starlampGlow);
    } else {
      ctx.globalAlpha = (0.2 + progress * 0.3) * strength;
      glow(ctx, x, y - 8 - progress * 8, 8 + progress * 6, COLORS.moonGlow);
    }
  }
  for (const device of devices) {
    if (RECIPES[device.type].element !== 'moon') continue;
    const { x, y } = project(region, device.x, device.y);
    ctx.globalAlpha = 0.5 * strength;
    groundEllipse(ctx, x, y, HW * 1.8, (r) => glow(ctx, 0, 0, r, COLORS.moonGlow));
    glow(ctx, x, y - 16, 14, COLORS.moonGlow);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

// 用灰色以 saturation 混色疊上去，等於把底下的飽和度拉低，介面和發光物件畫在後面所以不受影響。
function drawDesaturation(ctx, saturation) {
  if (saturation >= 1) return;
  ctx.globalCompositeOperation = 'saturation';
  ctx.globalAlpha = 1 - saturation;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

// 擋在角色前面的高物件變半透明，角色走到樹後或牆後仍看得到。
function occludes(object, player) {
  return object.depth > player.depth
    && Math.abs(object.x - player.x) < HW * 1.3
    && object.y > player.y && object.y - player.y < 60;
}

// view 是內插後的玩家位置，相機和角色都用它，邏輯步數不均時畫面才不會抖。
// pointer 是滑鼠指著的格子 { x, y, reachable }，沒有時為 null。
// gathering 是 { 精靈 id: { x, y } }，結局時把所有精靈畫在這些位置，不畫目標框。
export function drawWorld(ctx, state, seconds, view, fx, pointer = null, gathering = null) {
  const { player } = state;
  const region = REGIONS[player.region];
  const { tiles, devices, gather, restore } = state.regions[player.region];
  const { width: mapWidth, height: mapHeight } = mapSize(region);

  const focus = project(region, view.x, view.y);
  const { x: cameraX, y: cameraY } = cameraFor(region, focus);
  const visible = ({ x, y }) =>
    x > cameraX - HW * 2 && x < cameraX + VIEW_WIDTH + HW * 2 && y > cameraY - HH * 2 && y < cameraY + VIEW_HEIGHT + 80;

  ctx.fillStyle = COLORS.vignette;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.drawImage(
    groundFor(region),
    cameraX * GROUND_CACHE_SCALE, cameraY * GROUND_CACHE_SCALE,
    VIEW_WIDTH * GROUND_CACHE_SCALE, VIEW_HEIGHT * GROUND_CACHE_SCALE,
    0, 0, VIEW_WIDTH, VIEW_HEIGHT
  );

  ctx.save();
  ctx.translate(-cameraX, -cameraY);

  // 地面層：水波、土地、採集點、目標框。
  const objects = [];
  region.map.forEach((row, ty) => {
    for (let tx = 0; tx < row.length; tx++) {
      const center = project(region, tx, ty);
      if (!visible(center)) continue;
      const kind = tileDefAt(region, tx, ty).kind;
      if (kind === 'water') drawRipples(ctx, tx, ty, center.x, center.y, seconds);
      if (kind === 'exit') drawExit(ctx, state, region, tx, ty, center.x, center.y, seconds);
      const tile = tiles[tileKey(tx, ty)];
      if (tile) drawSoilState(ctx, tile, center.x, center.y);
      if (TALL_KINDS.has(kind)) objects.push({ depth: tx + ty, ...center, draw: () => drawObject(ctx, kind, region, tx, ty, center.x, center.y, seconds), tall: !LOW_KINDS.has(kind) });
      if (tile?.crop) objects.push({ depth: tx + ty, ...center, draw: () => drawCrop(ctx, tile, center.x, center.y) });
    }
  });
  for (const point of gather) {
    if (!isGatherable(point, state.minutes)) continue;
    const center = project(region, point.x, point.y);
    if (visible(center)) drawGatherPoint(ctx, point, center.x, center.y, seconds);
  }
  for (const device of devices) {
    const center = project(region, device.x, device.y);
    objects.push({ depth: device.x + device.y, ...center, draw: () => drawDevice(ctx, device, center.x, center.y, seconds) });
  }

  const target = facingTile(player);
  const targetDef = tileDefAt(region, target.x, target.y);
  if (!gathering && (targetDef.soil || targetDef.bed || targetDef.bench || targetDef.note
    || spiritAt(player.region, target.x, target.y)
    || gatherPointAt(state, player.region, target.x, target.y))) {
    const center = project(region, target.x, target.y);
    strokeDiamond(ctx, center.x, center.y, COLORS.target, HW - 3, HH - 1.5, 1.5);
  }
  // 滑鼠指著的格子：點得到是金框，太遠是暗的虛線框。
  if (pointer) {
    const center = project(region, pointer.x, pointer.y);
    if (!pointer.reachable) ctx.setLineDash([3, 3]);
    strokeDiamond(ctx, center.x, center.y, pointer.reachable ? COLORS.selected : COLORS.lineSoft, HW - 1, HH - 0.5, 1.25);
    ctx.setLineDash([]);
  }

  // 物件層：由後往前畫，角色依目前位置插在中間。
  const me = { depth: view.x + view.y, ...focus };
  objects.push({ ...me, draw: () => drawPlayer(ctx, player, focus.x, focus.y, fx.lunge) });
  objects.sort((a, b) => a.depth - b.depth || a.x - b.x);
  for (const object of objects) {
    if (object.tall && occludes(object, me)) ctx.globalAlpha = 0.45;
    object.draw();
    ctx.globalAlpha = 1;
  }

  drawPops(ctx, region, fx.pops);
  ctx.restore();

  drawLight(ctx, seconds, cameraX);
  drawVignetteLayer(ctx);
  drawDesaturation(ctx, saturationOf(restore));
  if (region.tint) {
    ctx.globalAlpha = region.tint.alpha;
    ctx.fillStyle = region.tint.color;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.globalAlpha = 1;
  }

  // 夜裡的星光光斑畫在夜晚濾鏡之上，否則被壓得看不見。
  const nightPatches = Boolean(region.blessing?.night);
  if (!nightPatches) {
    ctx.save();
    ctx.translate(-cameraX, -cameraY);
    drawPatches(ctx, state, region, seconds);
    ctx.restore();
  }

  const alpha = nightAlpha(state.minutes);
  if (alpha > 0) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = COLORS.night;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.globalAlpha = 1;
  }

  ctx.save();
  ctx.translate(-cameraX, -cameraY);
  if (nightPatches) drawPatches(ctx, state, region, seconds);
  drawNightLights(ctx, region, tiles, devices, alpha);
  for (const spiritId of Object.keys(SPIRITS)) {
    if (gathering) {
      if (gathering[spiritId]) drawSpirit(ctx, state, region, spiritId, seconds, gathering[spiritId]);
    } else if (SPIRITS[spiritId].region === player.region) {
      drawSpirit(ctx, state, region, spiritId, seconds);
    }
  }
  ctx.restore();

  // 光點畫在夜晚濾鏡之上，入夜後反而更亮，像螢火蟲。
  const boost = 1 + (AMBIENCE.nightMoteBoost - 1) * (alpha > 0 ? 1 : 0);
  drawMotes(ctx, seconds, cameraX, cameraY, mapWidth, mapHeight, boost);
}
