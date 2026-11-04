// 時間、體力、復甦度、委託面板、快捷列、提示訊息、對話框、背包、工作台、選單、開始畫面。
import {
  AFFINITY_MAX, BAG_SIZE, COLORS, ENERGY_MAX, HOTBAR_SIZE, REGION_BANNER_SECONDS, RESTORE_MAX, SAVE_SLOTS,
  SLEEP_FADE_SECONDS, SLEEP_HOLD_SECONDS, TRAVEL_FADE_SECONDS, UI, VIEW_HEIGHT, VIEW_WIDTH
} from '../config.js';
import { HELP } from '../data/help.js';
import { REGIONS } from '../data/regions.js';
import { SPIRITS } from '../data/spirits.js';
import { hasMaterials, isCompleted, knownRecipes } from '../systems/crafting.js';
import { isDevice, isSeed, isTool, itemColor, itemDescription, itemName } from '../systems/items.js';
import {
  activeQuest, activeWish, isQuestWaiting, isWishRevealed, questProgress, wishProgress
} from '../systems/quests.js';
import { formatClock, isNight, isSpiritPresent } from '../systems/time.js';
import { tutorialStep } from '../systems/tutorial.js';
import { TUTORIAL } from '../data/story.js';
import { drawForestBackdrop } from './ambience.js';
import { drawScroll } from './scroll.js';
import { circle, line, polygon, roundedRect, text } from './shapes.js';

export const label = (ctx, content, x, y, size, color = COLORS.text, align = 'left', weight = 'normal') =>
  text(ctx, content, x, y, { size, color, align, weight, font: UI.font });

export function strokeRounded(ctx, x, y, width, height, radius, color, lineWidth = 0.75) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.stroke();
}

export function diamond(ctx, x, y, size, color) {
  polygon(ctx, [[x, y - size], [x + size, y], [x, y + size], [x - size, y]], color, 0.5);
}

// 半透明底加一圈細白線。
export function panel(ctx, x, y, width, height, radius = UI.panelRadius) {
  roundedRect(ctx, x, y, width, height, radius, COLORS.panel);
  strokeRounded(ctx, x + 1.5, y + 1.5, width - 3, height - 3, radius - 1, COLORS.lineSoft);
}

export const inside = (point, rect) =>
  point.x >= rect.x && point.x < rect.x + rect.width && point.y >= rect.y && point.y < rect.y + rect.height;

// ---------- 物品圖示 ----------

function drawToolIcon(ctx, id, cx, cy) {
  if (id === 'hoe') {
    polygon(ctx, [[cx - 7, cy + 8], [cx - 5, cy + 9], [cx + 5, cy - 5], [cx + 3, cy - 6]], COLORS.wood, 1);
    polygon(ctx, [[cx, cy - 8], [cx + 8, cy - 7], [cx + 8, cy - 1]], COLORS.metal, 2);
  } else {
    roundedRect(ctx, cx - 7, cy - 4, 11, 11, 3, COLORS.metal);
    polygon(ctx, [[cx + 3, cy], [cx + 3, cy + 3], [cx + 10, cy - 4], [cx + 9, cy - 6]], COLORS.metal, 1);
  }
}

// 種子畫成一小撮，作物是大圓點，裝置是鏡片，素材是小圓點；數量 0 的變淡。
export function drawItemIcon(ctx, id, cx, cy, state) {
  if (isTool(id)) {
    drawToolIcon(ctx, id, cx, cy);
    label(ctx, `Lv${state.tools[id]}`, cx + 13, cy + 10, 7, COLORS.textDim, 'right');
    return;
  }
  const count = state.inventory[id] ?? 0;
  const color = itemColor(id);
  ctx.globalAlpha = count > 0 ? 1 : 0.35;
  if (isSeed(id)) {
    circle(ctx, cx - 3.5, cy + 2, 2.6, color);
    circle(ctx, cx + 3.5, cy + 2, 2.6, color);
    circle(ctx, cx, cy - 2.5, 2.6, color);
  } else if (isDevice(id)) {
    circle(ctx, cx, cy - 1, 7, COLORS.metal);
    circle(ctx, cx, cy - 1, 5, color);
    roundedRect(ctx, cx - 1.5, cy + 5, 3, 5, 1, COLORS.wood);
  } else {
    circle(ctx, cx, cy, 6, color);
    circle(ctx, cx - 2, cy - 2, 2, COLORS.playerLight);
  }
  ctx.globalAlpha = 1;
  label(ctx, String(count), cx + 13, cy + 10, 8, count > 0 ? COLORS.text : COLORS.textDim, 'right');
}

function heldName(state, id) {
  if (!id) return '空手';
  return isTool(id) ? `${itemName(id)} Lv${state.tools[id]}` : itemName(id);
}

// ---------- 上方資訊 ----------

const sideX = () => VIEW_WIDTH - UI.margin - UI.side.width;

function drawClock(ctx, state) {
  const { width, height } = UI.clock;
  const x = UI.margin;
  const y = UI.margin;
  panel(ctx, x, y, width, height);
  const night = isNight(state.minutes);
  circle(ctx, x + 12, y + height / 2, 5, night ? COLORS.textDim : COLORS.selected);
  if (night) circle(ctx, x + 14, y + height / 2 - 1, 4, COLORS.panel);
  label(ctx, `第 ${state.day} 天`, x + 22, y + height / 2, 10);
  label(ctx, formatClock(state.minutes), x + width - 7, y + height / 2, 10, COLORS.text, 'right');
}

function drawEnergy(ctx, player) {
  const { width } = UI.side;
  const { height, inset } = UI.energyBar;
  const x = sideX();
  const y = UI.margin;
  panel(ctx, x, y, width, height);
  label(ctx, '體力', x + inset + 1, y + height / 2, 10);
  const barX = x + 30;
  const barWidth = width - 30 - inset;
  const barHeight = 8;
  const barY = y + (height - barHeight) / 2;
  roundedRect(ctx, barX, barY, barWidth, barHeight, 4, COLORS.panelLight);
  const ratio = player.energy / ENERGY_MAX;
  if (ratio > 0) {
    const fill = ratio < 0.25 ? COLORS.energyLow : COLORS.energy;
    roundedRect(ctx, barX, barY, Math.max(barHeight, barWidth * ratio), barHeight, 4, fill);
  }
  label(ctx, String(player.energy), barX + barWidth - 3, y + height / 2, 8, COLORS.text, 'right');
}

const restoreTop = () => UI.margin + UI.energyBar.height + 3;

function drawRestore(ctx, state) {
  const { width } = UI.side;
  const { height } = UI.restore;
  const x = sideX();
  const y = restoreTop();
  const regionId = state.player.region;
  const { restore } = state.regions[regionId];
  panel(ctx, x, y, width, height);
  label(ctx, REGIONS[regionId].name, x + 7, y + height / 2, 8);
  label(ctx, `復甦 ${restore}%`, x + width - 7, y + height / 2, 8, COLORS.selected, 'right');
  roundedRect(ctx, x + 7, y + height - 4, (width - 14) * restore / RESTORE_MAX, 1.5, 1, COLORS.selected);
}

const trackerTop = () => restoreTop() + UI.restore.height + 3;

// 滑鼠在時鐘、右上面板或快捷列上時，點擊不算點地面。
export function isOverHud(point, state, trackerOpen) {
  const clock = { x: UI.margin, y: UI.margin, width: UI.clock.width, height: UI.clock.height };
  const lines = trackerOpen ? trackerLines(state) : [];
  const side = { x: sideX(), y: 0, width: UI.side.width + UI.margin, height: trackerTop() + trackerHeight(lines) };
  return inside(point, clock) || inside(point, side) || hotbarSlotAt(point) >= 0;
}

export function trackerHeaderAt(point) {
  return inside(point, { x: sideX(), y: trackerTop(), width: UI.side.width, height: UI.tracker.header });
}

function needLine(row) {
  const met = row.have >= row.need;
  return { text: `${met ? '◆' : '◇'} ${row.label} ${row.have}/${row.need}`, color: met ? COLORS.selected : COLORS.text };
}

// 目前區域每位精靈的好感度、委託進度、今日願望。
function trackerLines(state) {
  const lines = [];
  for (const spiritId of Object.keys(SPIRITS)) {
    const data = SPIRITS[spiritId];
    if (data.region !== state.player.region) continue;
    const spirit = state.spirits[spiritId];
    lines.push({ text: data.name, color: data.color, bold: true, affinity: spirit.affinity });
    if (!isSpiritPresent(spiritId, state.minutes)) {
      lines.push({ text: '白天不在，18:00 以後才會出現', color: COLORS.textDim });
    }
    const quest = activeQuest(state, spiritId);
    if (quest) {
      lines.push({ text: `委託・${quest.title}`, color: COLORS.textDim });
      lines.push(...questProgress(state, quest).map(needLine));
    } else {
      const note = isQuestWaiting(state, spiritId) ? '明天早上會有新委託' : '委託全部完成了';
      lines.push({ text: note, color: COLORS.textDim });
    }
    const wish = activeWish(state, spiritId);
    if (wish && !isWishRevealed(state, spiritId)) {
      lines.push({ text: `◇ 願望：找${data.name}聊聊`, color: COLORS.textDim });
    } else if (wish) {
      const row = wishProgress(state, wish);
      lines.push({ ...needLine(row), text: needLine(row).text.replace(/^(.) /, '$1 願望：') });
    } else if (spirit.wish !== null) {
      lines.push({ text: '◆ 今天的願望實現了', color: COLORS.selected });
    }
  }
  return lines;
}

function trackerHeight(lines) {
  const { header, lineHeight, padding } = UI.tracker;
  return header + (lines.length > 0 ? lines.length * lineHeight + padding : 0);
}

function drawTracker(ctx, state, open) {
  const { width } = UI.side;
  const { header, lineHeight } = UI.tracker;
  const x = sideX();
  const top = trackerTop();
  const lines = open ? trackerLines(state) : [];
  const height = trackerHeight(lines);
  panel(ctx, x, top, width, height);
  label(ctx, '委託與好感度', x + 7, top + header / 2, 8, COLORS.text, 'left', 'bold');
  label(ctx, open ? '收合 J' : '展開 J', x + width - 7, top + header / 2, 7, COLORS.textDim, 'right');
  lines.forEach((row, index) => {
    const y = top + header + lineHeight * (index + 0.5);
    label(ctx, row.text, x + 8, y, 8, row.color, 'left', row.bold ? 'bold' : 'normal');
    if (row.affinity === undefined) return;
    label(ctx, `好感 ${row.affinity}/${AFFINITY_MAX}`, x + width - 8, y, 7, COLORS.textDim, 'right');
    roundedRect(ctx, x + 8, y + 5, width - 16, 1.5, 1, COLORS.panelLight);
    roundedRect(ctx, x + 8, y + 5, (width - 16) * row.affinity / AFFINITY_MAX, 1.5, 1, row.color);
  });
}

// ---------- 快捷列 ----------

function hotbarSlotRect(index) {
  const { slotSize, gap } = UI.hotbar;
  const total = HOTBAR_SIZE * slotSize + (HOTBAR_SIZE - 1) * gap;
  return {
    x: (VIEW_WIDTH - total) / 2 + index * (slotSize + gap),
    y: VIEW_HEIGHT - slotSize - UI.margin,
    width: slotSize,
    height: slotSize
  };
}

export function hotbarSlotAt(point) {
  for (let index = 0; index < HOTBAR_SIZE; index++) {
    if (inside(point, hotbarSlotRect(index))) return index;
  }
  return -1;
}

function drawHotbar(ctx, state, hud, drag) {
  for (let index = 0; index < HOTBAR_SIZE; index++) {
    const { x, y, width: size } = hotbarSlotRect(index);
    panel(ctx, x, y, size, size, 5);
    if (index === hud.slot) strokeRounded(ctx, x - 1, y - 1, size + 2, size + 2, 6, COLORS.selected, 1.5);
    label(ctx, String(index + 1), x + 4, y + 7, 7, COLORS.textDim);
    const id = state.hotbar[index];
    if (!id) continue;
    if (drag?.from.type === 'hotbar' && drag.from.index === index) ctx.globalAlpha = 0.3;
    drawItemIcon(ctx, id, x + size / 2, y + size / 2, state);
    ctx.globalAlpha = 1;
  }
  const { y } = hotbarSlotRect(0);
  label(ctx, heldName(state, state.hotbar[hud.slot]), VIEW_WIDTH / 2, y - 10, 9, COLORS.text, 'center');
}

export function drawToast(ctx, toast) {
  if (!toast) return;
  ctx.globalAlpha = Math.min(1, toast.seconds / UI.toastFadeSeconds);
  ctx.font = `10px ${UI.font}`;
  const width = ctx.measureText(toast.message).width + 20;
  const y = VIEW_HEIGHT - 76;
  panel(ctx, (VIEW_WIDTH - width) / 2, y - 10, width, 20);
  label(ctx, toast.message, VIEW_WIDTH / 2, y, 10, COLORS.text, 'center');
  ctx.globalAlpha = 1;
}

function drawSleepFade(ctx, state, transition) {
  const { seconds } = transition;
  const fade = SLEEP_FADE_SECONDS;
  const total = fade * 2 + SLEEP_HOLD_SECONDS;
  const alpha = Math.min(1, seconds / fade, (total - seconds) / fade);
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.fillStyle = COLORS.screen;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  if (transition.settled) {
    label(ctx, `第 ${state.day} 天`, VIEW_WIDTH / 2, VIEW_HEIGHT / 2, 18, COLORS.title, 'center');
  }
  ctx.globalAlpha = 1;
}

export function drawTravelFade(ctx, travel) {
  const fade = TRAVEL_FADE_SECONDS;
  ctx.globalAlpha = Math.max(0, Math.min(1, travel.seconds / fade, (fade * 2 - travel.seconds) / fade));
  ctx.fillStyle = COLORS.screen;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.globalAlpha = 1;
}

// 進入新區域時，畫面中央淡入區名和復甦度，REGION_BANNER_SECONDS 後消失。
export function drawRegionBanner(ctx, state, banner) {
  const fade = 0.4;
  const shown = REGION_BANNER_SECONDS - banner.seconds;
  ctx.globalAlpha = Math.max(0, Math.min(1, shown / fade, banner.seconds / fade));
  const region = REGIONS[banner.regionId];
  ctx.shadowColor = COLORS.nameShadow;
  ctx.shadowBlur = 8;
  text(ctx, region.name, VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 40, {
    size: 26, color: COLORS.title, font: UI.titleFont, align: 'center', weight: 'bold'
  });
  ctx.shadowBlur = 0;
  label(ctx, `復甦度 ${state.regions[banner.regionId].restore}%`, VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 12, 11, region.color, 'center');
  ctx.globalAlpha = 1;
}

// 教學：畫面上方中央，顯示目前的步驟。
function drawTutorial(ctx, state) {
  const step = tutorialStep(state);
  if (!step) return;
  const { width, padding, size, lineHeight } = UI.tutorial;
  const lines = wrapLines(ctx, step.text, width - padding * 2, size);
  const height = padding * 2 + 12 + lines.length * lineHeight;
  const x = (VIEW_WIDTH - width) / 2;
  const y = UI.margin;
  panel(ctx, x, y, width, height);
  label(ctx, `教學 ${state.tutorial + 1}/${TUTORIAL.length}`, x + padding, y + padding + 5, 9, COLORS.selected, 'left', 'bold');
  label(ctx, 'Esc 選單可跳過', x + width - padding, y + padding + 5, 7, COLORS.textDim, 'right');
  lines.forEach((row, index) => {
    label(ctx, row, x + padding, y + padding + 12 + lineHeight * (index + 0.5), size);
  });
}

// 成就達成：畫面上方中央滑出一張小卡片。
export function drawAchievement(ctx, popup) {
  if (!popup) return;
  const { achievement, seconds, total } = popup;
  const shown = total - seconds;
  ctx.globalAlpha = Math.max(0, Math.min(1, shown / 0.3, seconds / 0.4));
  const width = 200;
  const x = (VIEW_WIDTH - width) / 2;
  const y = 52;
  roundedRect(ctx, x, y, width, 34, UI.panelRadius, COLORS.screen);
  strokeRounded(ctx, x + 1, y + 1, width - 2, 32, UI.panelRadius - 1, COLORS.selected, 1);
  diamond(ctx, x + 16, y + 17, 5, COLORS.selected);
  label(ctx, '成就達成', x + 28, y + 11, 8, COLORS.selected, 'left', 'bold');
  label(ctx, achievement.name, x + 28, y + 24, 11, COLORS.text, 'left', 'bold');
  ctx.globalAlpha = 1;
}

export function drawHud(ctx, game) {
  const { state, hud, sleeping } = game;
  drawTutorial(ctx, state);
  drawClock(ctx, state);
  drawEnergy(ctx, state.player);
  drawRestore(ctx, state);
  drawTracker(ctx, state, game.ui.trackerOpen);
  drawHotbar(ctx, state, hud, null);
  if (sleeping) drawSleepFade(ctx, state, sleeping);
}

// 中文沒有空白可以斷行，逐字量寬度。
export function wrapLines(ctx, content, width, size) {
  ctx.font = `${size}px ${UI.font}`;
  const lines = [];
  let current = '';
  for (const char of content) {
    if (ctx.measureText(current + char).width > width) {
      lines.push(current);
      current = '';
    }
    current += char;
  }
  lines.push(current);
  return lines;
}

// 對話頁是字串（說話的是 dialog.speaker），或 { speaker, color, text }；speaker 為 null 是旁白。
export function dialogPage(dialog) {
  const page = dialog.pages[dialog.page];
  if (typeof page === 'string') return { speaker: dialog.speaker, color: dialog.color, voice: dialog.voice, text: page };
  return page;
}

export function drawDialog(ctx, dialog) {
  const { height, padding, size, lineHeight } = UI.dialog;
  const x = UI.margin;
  const y = VIEW_HEIGHT - height - UI.margin;
  const width = VIEW_WIDTH - UI.margin * 2;
  const page = dialogPage(dialog);
  panel(ctx, x, y, width, height, 8);
  if (page.speaker) {
    circle(ctx, x + padding + 4, y + padding + 5, 4, page.color);
    label(ctx, page.speaker, x + padding + 14, y + padding + 5, 12, page.color, 'left', 'bold');
  }
  const top = page.speaker ? 28 : 14;
  wrapLines(ctx, page.text, width - padding * 2, size).forEach((row, index) => {
    label(ctx, row, x + padding, y + padding + top + index * lineHeight, size, page.speaker ? COLORS.text : COLORS.textDim);
  });
  const more = dialog.page < dialog.pages.length - 1 ? '空白鍵：下一頁' : '空白鍵：結束';
  label(ctx, more, x + width - padding, y + height - 11, 8, COLORS.textDim, 'right');
}

export function sheet(ctx, title) {
  const { x, y, width, height, padding } = UI.sheet;
  ctx.fillStyle = COLORS.dim;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  panel(ctx, x, y, width, height, 8);
  label(ctx, title, x + padding, y + padding + 2, 14, COLORS.title, 'left', 'bold');
}

// ---------- 背包 ----------

const bagRows = () => BAG_SIZE / UI.bag.cols;

export function bagRect() {
  const { cols, cell, gap, top, padding, header, footer } = UI.bag;
  const width = cols * cell + (cols - 1) * gap + padding * 2;
  const height = header + footer + bagRows() * cell + (bagRows() - 1) * gap + padding * 2;
  return { x: (VIEW_WIDTH - width) / 2, y: top, width, height };
}

function bagCellRect(index) {
  const { cols, cell, gap, padding, header } = UI.bag;
  const bag = bagRect();
  return {
    x: bag.x + padding + (index % cols) * (cell + gap),
    y: bag.y + padding + header + Math.floor(index / cols) * (cell + gap),
    width: cell,
    height: cell
  };
}

// 回傳滑鼠所在的背包格編號，不在格子上時回傳 -1。
export function bagCellAt(point) {
  for (let index = 0; index < BAG_SIZE; index++) {
    if (inside(point, bagCellRect(index))) return index;
  }
  return -1;
}

export function bagItemAt(state, point) {
  const index = bagCellAt(point);
  return index >= 0 ? state.bag[index] : null;
}

// 快捷列畫在背包遮罩上面，物品才放得過去。拿在手上的物品跟著滑鼠。
export function drawBag(ctx, game, hover) {
  const { state, hud, drag } = game;
  const { padding, footer } = UI.bag;
  const bag = bagRect();
  ctx.fillStyle = COLORS.dim;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  panel(ctx, bag.x, bag.y, bag.width, bag.height, 8);
  label(ctx, '背包', bag.x + padding, bag.y + padding + 4, 13, COLORS.title, 'left', 'bold');
  label(ctx, 'Tab 關閉', bag.x + bag.width - padding, bag.y + padding + 4, 8, COLORS.textDim, 'right');
  label(ctx, '點一下拿起、再點一下放下，也可以拖曳；放到快捷列設為捷徑，從快捷列拿回背包就移出',
    bag.x + bag.width / 2, bag.y + bag.height - padding - footer / 2 + 4, 8, COLORS.textDim, 'center');

  const hoveredCell = hover && !drag ? bagCellAt(hover) : -1;
  for (let index = 0; index < BAG_SIZE; index++) {
    const cell = bagCellRect(index);
    const id = state.bag[index];
    roundedRect(ctx, cell.x, cell.y, cell.width, cell.height, 5, COLORS.panelLight);
    if (drag && hover && inside(hover, cell)) strokeRounded(ctx, cell.x, cell.y, cell.width, cell.height, 5, COLORS.selected, 1);
    if (id && index === hoveredCell) strokeRounded(ctx, cell.x, cell.y, cell.width, cell.height, 5, COLORS.line, 1);
    if (id && state.hotbar.includes(id)) diamond(ctx, cell.x + 5, cell.y + 5, 2, COLORS.selected);
    if (!id) continue;
    if (drag?.from.type === 'bag' && drag.from.index === index) ctx.globalAlpha = 0.3;
    drawItemIcon(ctx, id, cell.x + cell.width / 2, cell.y + cell.height / 2, state);
    ctx.globalAlpha = 1;
  }
  drawHotbar(ctx, state, hud, drag);
  if (drag && hover) {
    ctx.globalAlpha = 0.9;
    drawItemIcon(ctx, drag.id, hover.x, hover.y, state);
    ctx.globalAlpha = 1;
  }
}

// ---------- 工作台 ----------

// 選單類畫面（工作台、圖鑑、存檔、說明）共用的面板範圍，點在外面就關閉。
export const sheetRect = () => ({ x: UI.sheet.x, y: UI.sheet.y, width: UI.sheet.width, height: UI.sheet.height });

const RECIPE_GAP = 4;
export const RECIPE_STEP = UI.sheet.recipeHeight + RECIPE_GAP;

// 工作台的配方清單範圍（不含右邊的拉桿）。
export function benchView() {
  const { x, y, width, height, padding } = UI.sheet;
  const top = y + padding + 24;
  return { x: x + padding, y: top, width: width - padding * 2 - UI.scroll.barGap - UI.scroll.barWidth - 2, height: y + height - padding - top };
}

export const benchContentHeight = (count) => Math.max(0, count * RECIPE_STEP - RECIPE_GAP);

// 回傳點到的配方編號，offset 是清單往上捲了多少；沒點到時回傳 -1。
export function recipeAt(point, count, offset) {
  const view = benchView();
  if (!inside(point, view)) return -1;
  const local = point.y - view.y + offset;
  const index = Math.floor(local / RECIPE_STEP);
  return index < count && local - index * RECIPE_STEP < UI.sheet.recipeHeight ? index : -1;
}

function recipeRect(index, offset) {
  const view = benchView();
  return { x: view.x, y: view.y + index * RECIPE_STEP - offset, width: view.width, height: UI.sheet.recipeHeight };
}

function drawRecipe(ctx, state, recipe, index, offset, active, armed) {
  const { x, y, width, height } = recipeRect(index, offset);
  const done = isCompleted(state, recipe);
  const ready = !done && hasMaterials(state, recipe);
  roundedRect(ctx, x, y, width, height, 5, COLORS.panelLight);
  if (active) strokeRounded(ctx, x, y, width, height, 5, COLORS.selected, 1.25);
  label(ctx, recipe.name, x + 10, y + 9, 10, active ? COLORS.selected : COLORS.text, 'left', 'bold');
  label(ctx, recipe.note, x + 100, y + 9, 8, COLORS.textDim);
  const materials = Object.entries(recipe.materials).map(([id, qty]) =>
    `${itemName(id)} ${state.inventory[id] ?? 0}/${qty}`
  ).join('、');
  label(ctx, materials, x + 10, y + 20, 9, ready ? COLORS.text : COLORS.textDim);
  const waiting = ready ? '可以製作' : '材料不足';
  const status = armed ? '再按一次確定' : done ? '已完成' : waiting;
  label(ctx, status, x + width - 10, y + height / 2, 9, ready ? COLORS.selected : COLORS.textDim, 'right', armed ? 'bold' : 'normal');
}

export function drawBench(ctx, state, bench) {
  const { x, y, width, height, padding } = UI.sheet;
  sheet(ctx, '工作台');
  label(ctx, 'Esc 關閉', x + width - padding, y + padding + 2, 9, COLORS.textDim, 'right');
  const recipes = knownRecipes(state);
  if (recipes.length === 0) {
    label(ctx, '還不知道任何配方，完成精靈的委託就會學到。', VIEW_WIDTH / 2, y + height / 2, 11, COLORS.textDim, 'center');
  }
  drawScroll(ctx, bench.scroll, benchView(), benchContentHeight(recipes.length), (_, offset) => {
    recipes.forEach((recipe, index) => {
      const active = index === bench.cursor;
      drawRecipe(ctx, state, recipe, index, offset, active, active && bench.armed);
    });
  });
}

// ---------- 懸停說明 ----------

function tooltipAt(game, hover) {
  const { state } = game;
  if (game.bagOpen) {
    const id = bagItemAt(state, hover);
    if (id) return { name: heldName(state, id), desc: itemDescription(id, state) };
  }
  const slot = hotbarSlotAt(hover);
  if (slot < 0) return null;
  const id = state.hotbar[slot];
  if (!id) return { name: '空格', desc: '按 Tab 打開背包，把物品拖到這一格。' };
  return { name: heldName(state, id), desc: itemDescription(id, state) };
}

// 滑鼠停在背包物品或快捷列上時顯示說明。對話框、工作台和選單會蓋住快捷列，開著時不顯示；拖曳時也不顯示。
export function drawTooltip(ctx, game, hover) {
  if (!hover || game.drag || game.dialog || game.bench || game.menu || game.saves || game.sleeping || game.codex || game.cutscene) return;
  const tip = tooltipAt(game, hover);
  if (!tip) return;
  const { width, padding, nameSize, size, lineHeight, offset } = UI.tooltip;
  const lines = wrapLines(ctx, tip.desc, width - padding * 2, size);
  const height = padding * 2 + nameSize + 4 + lines.length * lineHeight;
  const x = Math.min(hover.x + offset, VIEW_WIDTH - width - UI.margin);
  const y = Math.max(UI.margin, Math.min(hover.y + offset, VIEW_HEIGHT - height - UI.margin) - (hover.y > VIEW_HEIGHT / 2 ? height / 2 : 0));
  roundedRect(ctx, x, y, width, height, UI.panelRadius, COLORS.screen);
  strokeRounded(ctx, x + 1, y + 1, width - 2, height - 2, UI.panelRadius - 1, COLORS.line);
  label(ctx, tip.name, x + padding, y + padding + nameSize / 2, nameSize, COLORS.selected, 'left', 'bold');
  lines.forEach((row, index) => {
    label(ctx, row, x + padding, y + padding + nameSize + 4 + lineHeight * (index + 0.5), size);
  });
}

// ---------- 存檔畫面 ----------

function saveRowRect(column, row) {
  const { x, y, width, padding } = UI.sheet;
  const { rowHeight, gap, columnGap } = UI.saves;
  const columnWidth = (width - padding * 2 - columnGap) / 2;
  return {
    x: x + padding + column * (columnWidth + columnGap),
    y: y + padding + 40 + row * (rowHeight + gap),
    width: columnWidth,
    height: rowHeight
  };
}

// 回傳 { column, row }，0 欄是手動存檔、1 欄是自動存檔；不在任何一格上時回傳 null。
export function saveRowAt(point) {
  for (let column = 0; column < 2; column++) {
    for (let row = 0; row < SAVE_SLOTS; row++) {
      if (inside(point, saveRowRect(column, row))) return { column, row };
    }
  }
  return null;
}

function formatSavedAt(time) {
  const date = new Date(time);
  const pad = (value) => String(value).padStart(2, '0');
  return `${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function drawSaveRow(ctx, saves, column, row) {
  const { x, y, width, height } = saveRowRect(column, row);
  const entry = saves.list[column === 0 ? 'manual' : 'auto'][row];
  const active = saves.column === column && saves.row === row;
  const locked = saves.mode === 'save' && column === 1;
  ctx.globalAlpha = locked ? 0.45 : 1;
  roundedRect(ctx, x, y, width, height, 5, COLORS.panelLight);
  if (active) strokeRounded(ctx, x, y, width, height, 5, COLORS.selected, 1.25);
  label(ctx, String(row + 1), x + 10, y + height / 2, 11, active ? COLORS.selected : COLORS.textDim, 'left', 'bold');
  if (!entry) {
    label(ctx, '（空）', x + 26, y + height / 2, 10, COLORS.textDim);
  } else if (!entry.usable) {
    label(ctx, '版本不符，無法讀取', x + 26, y + height / 2, 10, COLORS.textDim);
  } else {
    label(ctx, `第 ${entry.day} 天　${formatClock(entry.minutes)}`, x + 26, y + 12, 11, COLORS.text, 'left', 'bold');
    label(ctx, `${REGIONS[entry.region].name}　復甦 ${entry.restore}%`, x + 26, y + 27, 9, COLORS.textDim);
    label(ctx, formatSavedAt(entry.savedAt), x + width - 8, y + 12, 8, COLORS.textDim, 'right');
  }
  if (active && saves.armed) {
    label(ctx, saves.mode === 'save' ? '再按一次覆蓋' : '再按一次讀取', x + width - 8, y + 27, 9, COLORS.selected, 'right', 'bold');
  }
  ctx.globalAlpha = 1;
}

// 存檔畫面底下的按鈕（遊戲中才有）：匯出、匯入存檔碼。
export const SAVE_BUTTONS = ['匯出存檔碼', '匯入存檔碼'];

export function saveButtonRect(index) {
  const { x, y, width, height, padding } = UI.sheet;
  const buttonWidth = 120;
  const gap = 12;
  const total = buttonWidth * SAVE_BUTTONS.length + gap * (SAVE_BUTTONS.length - 1);
  return { x: x + (width - total) / 2 + index * (buttonWidth + gap), y: y + height - padding - 20, width: buttonWidth, height: 20 };
}

export function saveButtonAt(point) {
  return SAVE_BUTTONS.findIndex((_, index) => inside(point, saveButtonRect(index)));
}

export function drawSaves(ctx, saves) {
  const { x, y, width, padding } = UI.sheet;
  sheet(ctx, saves.mode === 'save' ? '存檔' : '讀取存檔');
  label(ctx, 'Esc 返回', x + width - padding, y + padding + 2, 9, COLORS.textDim, 'right');
  const note = saves.mode === 'save' ? '選一格手動存檔，隨時都能存' : '自動存檔每 3 分鐘和睡覺時寫入最舊的一格';
  label(ctx, note, x + width / 2, y + padding + 2, 9, COLORS.textDim, 'center');
  ['手動存檔', '自動存檔'].forEach((title, column) => {
    const rect = saveRowRect(column, 0);
    label(ctx, title, rect.x, rect.y - 10, 10, COLORS.selected, 'left', 'bold');
  });
  for (let column = 0; column < 2; column++) {
    for (let row = 0; row < SAVE_SLOTS; row++) drawSaveRow(ctx, saves, column, row);
  }
  if (!saves.buttons) return;
  SAVE_BUTTONS.forEach((text, index) => {
    const rect = saveButtonRect(index);
    const active = saves.row === SAVE_SLOTS && saves.column === index;
    roundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 5, COLORS.panelLight);
    if (active) strokeRounded(ctx, rect.x, rect.y, rect.width, rect.height, 5, COLORS.selected, 1.25);
    label(ctx, text, rect.x + rect.width / 2, rect.y + rect.height / 2, 10, active ? COLORS.selected : COLORS.text, 'center');
  });
}

function menuItemRect(index, menu) {
  const { itemWidth, itemHeight, gap } = UI.menu;
  return {
    x: (VIEW_WIDTH - itemWidth) / 2,
    y: (menu.top ?? UI.menu.top) + index * (itemHeight + gap),
    width: itemWidth,
    height: itemHeight
  };
}

// 選單項目合起來的範圍再往外留一點邊，點在外面就關閉選單。
export function menuBounds(menu) {
  const first = menuItemRect(0, menu);
  const last = menuItemRect(menu.items.length - 1, menu);
  const margin = 12;
  return {
    x: first.x - margin,
    y: first.y - margin,
    width: first.width + margin * 2,
    height: last.y + last.height - first.y + margin * 2
  };
}

export function menuItemAt({ x, y }, menu) {
  for (let index = 0; index < menu.items.length; index++) {
    const item = menuItemRect(index, menu);
    if (x >= item.x && x < item.x + item.width && y >= item.y && y < item.y + item.height) return index;
  }
  return -1;
}

function drawEightPointStar(ctx, x, y, radius, color) {
  const points = [];
  for (let i = 0; i < 16; i++) {
    const angle = Math.PI * i / 8 - Math.PI / 2;
    const reach = i % 2 === 0 ? radius : radius * 0.45;
    points.push([x + Math.cos(angle) * reach, y + Math.sin(angle) * reach]);
  }
  polygon(ctx, points, color, 0.5);
}

// 沿著一條邊交錯排列的圓圈與菱形。
function drawFrameEdge(ctx, fromX, fromY, toX, toY) {
  const { patternStep } = UI.frame;
  const length = Math.hypot(toX - fromX, toY - fromY);
  const count = Math.floor(length / patternStep);
  for (let i = 0; i <= count; i++) {
    const t = (i + (length / patternStep - count) / 2) * patternStep / length;
    const x = fromX + (toX - fromX) * t;
    const y = fromY + (toY - fromY) * t;
    if (i % 2 === 0) {
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      diamond(ctx, x, y, 2.2, COLORS.line);
    }
  }
}

function drawMedallion(ctx, x, y) {
  roundedRect(ctx, x - 15, y - 15, 30, 30, 15, COLORS.screen);
  for (const radius of [14, 10.5]) strokeRounded(ctx, x - radius, y - radius, radius * 2, radius * 2, radius, COLORS.line);
  drawEightPointStar(ctx, x, y, 7, COLORS.selected);
}

function drawOrnateFrame(ctx) {
  const { inset, band, cornerSize } = UI.frame;
  const right = VIEW_WIDTH - inset;
  const bottom = VIEW_HEIGHT - inset;
  const middle = inset + band / 2;
  const innerRight = VIEW_WIDTH - middle;
  const innerBottom = VIEW_HEIGHT - middle;

  strokeRounded(ctx, inset, inset, right - inset, bottom - inset, 3, COLORS.line, 1);
  strokeRounded(ctx, inset + band, inset + band, right - inset - band * 2, bottom - inset - band * 2, 3, COLORS.line);

  drawFrameEdge(ctx, inset + cornerSize, middle, right - cornerSize, middle);
  drawFrameEdge(ctx, inset + cornerSize, innerBottom, right - cornerSize, innerBottom);
  drawFrameEdge(ctx, middle, inset + cornerSize, middle, bottom - cornerSize);
  drawFrameEdge(ctx, innerRight, inset + cornerSize, innerRight, bottom - cornerSize);

  for (const x of [inset, right - cornerSize]) {
    for (const y of [inset, bottom - cornerSize]) {
      roundedRect(ctx, x, y, cornerSize, cornerSize, 3, COLORS.screen);
      strokeRounded(ctx, x, y, cornerSize, cornerSize, 3, COLORS.line);
      drawEightPointStar(ctx, x + cornerSize / 2, y + cornerSize / 2, 9, COLORS.line);
    }
  }
  drawMedallion(ctx, VIEW_WIDTH / 2, innerBottom);
}

// 標題四角的細線括號。
function drawTitleBrackets(ctx, left, top, right, bottom) {
  const arm = 22;
  const corners = [[left, top, 1, 1], [right, top, -1, 1], [left, bottom, 1, -1], [right, bottom, -1, -1]];
  for (const [x, y, dirX, dirY] of corners) {
    line(ctx, x, y, x + arm * dirX, y, COLORS.line, 0.75);
    line(ctx, x, y, x, y + arm * dirY, COLORS.line, 0.75);
    diamond(ctx, x + 4 * dirX, y + 4 * dirY, 1.8, COLORS.line);
  }
}

function drawTitle(ctx) {
  const cx = VIEW_WIDTH / 2;
  ctx.shadowColor = COLORS.titleGlow;
  ctx.shadowBlur = 18;
  text(ctx, '拾光森林', cx, 92, {
    size: 50, color: COLORS.title, font: UI.titleFont, align: 'center', weight: 'bold'
  });
  ctx.shadowBlur = 6;
  ctx.letterSpacing = '4px';
  text(ctx, '最後的守林人', cx, 132, { size: 13, color: COLORS.title, font: UI.titleFont, align: 'center' });
  ctx.letterSpacing = '0px';
  ctx.shadowBlur = 0;
  drawTitleBrackets(ctx, 180, 50, VIEW_WIDTH - 180, 150);
}

export function drawStartScreen(ctx, start, seconds) {
  drawForestBackdrop(ctx, seconds);
  drawTitle(ctx);
  drawOrnateFrame(ctx);

  if (start.phase === 'press') {
    ctx.globalAlpha = 0.65 + Math.sin(seconds * 2.5) * 0.35;
    label(ctx, '— 按任意鍵開始 —', VIEW_WIDTH / 2, 320, 12, COLORS.text, 'center');
    ctx.globalAlpha = 1;
    return;
  }

  if (start.notice) label(ctx, start.notice, VIEW_WIDTH / 2, 166, 10, COLORS.text, 'center');
  drawMenuItems(ctx, start);
}

function drawMenuItems(ctx, menu) {
  menu.items.forEach((item, index) => {
    const { x, y, width, height } = menuItemRect(index, menu);
    const active = index === menu.cursor;
    panel(ctx, x, y, width, height);
    if (active) {
      strokeRounded(ctx, x, y, width, height, UI.panelRadius, COLORS.selected, 1.25);
      diamond(ctx, x + 12, y + height / 2, 2.5, COLORS.selected);
      diamond(ctx, x + width - 12, y + height / 2, 2.5, COLORS.selected);
    }
    label(ctx, item.label, x + width / 2, y + height / 2, 11, active ? COLORS.selected : COLORS.text, 'center');
  });
}

function drawHelp(ctx, help) {
  const { x, y, width, height, padding } = UI.sheet;
  sheet(ctx, help.title);
  help.lines.forEach((row, index) => {
    label(ctx, row, x + padding, y + padding + 36 + index * 22, 11);
  });
  label(ctx, 'Esc／空白鍵 返回', x + width - padding, y + height - padding, 9, COLORS.textDim, 'right');
}

export function drawPauseMenu(ctx, menu) {
  if (menu.help) {
    drawHelp(ctx, HELP[menu.help]);
    return;
  }
  ctx.fillStyle = COLORS.dim;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  label(ctx, menu.title ?? '選單', VIEW_WIDTH / 2, 52, 18, COLORS.title, 'center', 'bold');
  label(ctx, menu.note ?? '每 3 分鐘和睡覺時自動存檔', VIEW_WIDTH / 2, 73, 10, COLORS.textDim, 'center');
  drawMenuItems(ctx, menu);
}
