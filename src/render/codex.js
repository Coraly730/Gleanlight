// 圖鑑畫面：上方分頁、左邊清單、右邊說明。
import { COLORS, UI, VIEW_WIDTH } from '../config.js';
import { CODEX_TABS } from '../systems/codex.js';
import { circle, roundedRect } from './shapes.js';
import { drawScroll } from './scroll.js';
import { diamond, inside, label, sheet, strokeRounded, wrapLines } from './ui.js';

function tabRect(index) {
  const { x, y, width, padding } = UI.sheet;
  const tabWidth = (width - padding * 2) / CODEX_TABS.length;
  return { x: x + padding + index * tabWidth, y: y + padding + 20, width: tabWidth - 4, height: UI.codex.tabHeight };
}

// 左邊清單的範圍（不含拉桿）。
export function codexListView() {
  const { x, y, padding } = UI.sheet;
  const { tabHeight, listWidth, rowHeight, visibleRows } = UI.codex;
  return { x: x + padding, y: y + padding + 26 + tabHeight, width: listWidth - UI.scroll.barGap - UI.scroll.barWidth - 2, height: rowHeight * visibleRows };
}

export const codexContentHeight = (count) => count * UI.codex.rowHeight;

function rowRect(index, offset) {
  const view = codexListView();
  return { x: view.x, y: view.y + index * UI.codex.rowHeight - offset, width: view.width, height: UI.codex.rowHeight - 2 };
}

export function codexTabAt(point) {
  return CODEX_TABS.findIndex((_, index) => inside(point, tabRect(index)));
}

// 回傳點到的項目編號，offset 是清單往上捲了多少；沒點到時回傳 -1。
export function codexRowAt(point, offset, count) {
  const view = codexListView();
  if (!inside(point, view)) return -1;
  const index = Math.floor((point.y - view.y + offset) / UI.codex.rowHeight);
  return index < count ? index : -1;
}

function entryIcon(ctx, entry, cx, cy, size) {
  if (!entry.known) {
    circle(ctx, cx, cy, size, COLORS.locked);
    label(ctx, '?', cx, cy + 0.5, size * 1.2, COLORS.textDim, 'center', 'bold');
    return;
  }
  circle(ctx, cx, cy, size, entry.color);
  circle(ctx, cx - size * 0.3, cy - size * 0.3, size * 0.35, COLORS.playerLight);
  if (entry.piece) diamond(ctx, cx + size, cy - size, size * 0.45, COLORS.selected);
}

export function drawCodex(ctx, state, codex) {
  const { x, y, width, height, padding } = UI.sheet;
  const { listWidth } = UI.codex;
  sheet(ctx, '圖鑑');
  label(ctx, 'Esc／C 關閉', x + width - padding, y + padding + 2, 9, COLORS.textDim, 'right');

  CODEX_TABS.forEach((tab, index) => {
    const rect = tabRect(index);
    const entries = tab.entries(state);
    const known = entries.filter((entry) => entry.known).length;
    const active = index === codex.tab;
    roundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 5, active ? COLORS.panelLight : 'rgba(0,0,0,0)');
    if (active) strokeRounded(ctx, rect.x, rect.y, rect.width, rect.height, 5, COLORS.selected, 1);
    label(ctx, `${tab.name} ${known}/${entries.length}`, rect.x + rect.width / 2, rect.y + rect.height / 2, 9,
      active ? COLORS.selected : COLORS.text, 'center', active ? 'bold' : 'normal');
  });

  const entries = CODEX_TABS[codex.tab].entries(state);
  const view = codexListView();
  drawScroll(ctx, codex.scroll, view, codexContentHeight(entries.length), (_, offset) => {
    entries.forEach((entry, index) => {
      const rect = rowRect(index, offset);
      if (rect.y + rect.height < view.y || rect.y > view.y + view.height) return;
      const active = index === codex.cursor;
      roundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 4, COLORS.panelLight);
      if (active) strokeRounded(ctx, rect.x, rect.y, rect.width, rect.height, 4, COLORS.selected, 1);
      entryIcon(ctx, entry, rect.x + 10, rect.y + rect.height / 2, 4.5);
      label(ctx, entry.name, rect.x + 22, rect.y + rect.height / 2, 9, entry.known ? COLORS.text : COLORS.textDim);
    });
  });

  const entry = entries[codex.cursor];
  if (!entry) return;
  const detailX = x + padding + listWidth + 16;
  const detailWidth = x + width - padding - detailX;
  const top = view.y;
  roundedRect(ctx, detailX, top, detailWidth, view.height - 2, 6, COLORS.panelLight);
  entryIcon(ctx, entry, detailX + 22, top + 22, 10);
  label(ctx, entry.name, detailX + 40, top + 22, 14, entry.known ? COLORS.title : COLORS.textDim, 'left', 'bold');
  let lineY = top + 50;
  for (const text of entry.lines) {
    for (const row of wrapLines(ctx, text, detailWidth - 24, 10)) {
      label(ctx, row, detailX + 12, lineY, 10, entry.known ? COLORS.text : COLORS.textDim);
      lineY += 16;
    }
    lineY += 4;
  }
  label(ctx, '←→ 分頁　↑↓ 選擇　清單可以拖曳或用滾輪捲動　點外面關閉', VIEW_WIDTH / 2, y + height - padding + 4, 8, COLORS.textDim, 'center');
}
