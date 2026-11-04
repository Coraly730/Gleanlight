// 啟動、遊戲迴圈、場景切換。
import {
  ACHIEVEMENT_CHECK_STEPS, ACTION_LUNGE_SECONDS, AUTOSAVE_SECONDS, COLORS, CONTROLS_DEFAULT, CONTROLS_KEY,
  ENDING_CARD_MIN_SECONDS, FIXED_STEP, HOTBAR_SIZE, KEYS_DEFAULT, KEYS_KEY, BACKGROUND_TICK_SECONDS,
  CATCH_UP_SECONDS, MAX_BACKLOG_SECONDS, POP_SECONDS, REGION_BANNER_SECONDS, SAVE_SLOTS, SLEEP_FADE_SECONDS,
  STEP_SOUND_TILES, TRAVEL_FADE_SECONDS, SLEEP_HOLD_SECONDS, UI, VIEW_HEIGHT, VIEW_WIDTH
} from './config.js';
import { cycleVolume, getVolume, initAudio, playSfx, setMood } from './audio.js';
import {
  anyPressed, clearHeld, endTick, getClicks, getHover, getReleases, getWheel, initInput, isHeld, isMouseHeld, wasPressed
} from './input.js';
import { createScroll, revealRange, updateScroll } from './render/scroll.js';
import {
  RECIPE_STEP, bagCellAt, bagRect, benchContentHeight, benchView, dialogPage, inside, menuBounds,
  saveButtonAt, sheetRect, drawAchievement, drawBag, drawBench, drawDialog, drawHud, drawPauseMenu,
  drawRegionBanner, drawSaves, drawStartScreen, drawTravelFade,
  drawToast, drawTooltip, hotbarSlotAt, isOverHud, menuItemAt, recipeAt, saveRowAt, trackerHeaderAt
} from './render/ui.js';
import { codexContentHeight, codexListView, codexRowAt, codexTabAt, drawCodex } from './render/codex.js';
import { drawEndingCard, drawPrologue } from './render/story.js';
import { drawWorld, screenToTile } from './render/world.js';
import { isDialogOpen, openExportDialog, openImportDialog } from './saveDialog.js';
import {
  autoSave, createState, decodeSaveCode, exportSaveCode, latestSave, listSaves, loadSlot, saveToSlot
} from './state.js';
import { REGIONS } from './data/regions.js';
import { ENDING, PROLOGUE, TUTORIAL_DONE } from './data/story.js';
import { RECIPES } from './data/recipes.js';
import { SPIRITS } from './data/spirits.js';
import { unlockAffinityRecipes } from './systems/affinity.js';
import { craft, hasMaterials, isCompleted, knownRecipes } from './systems/crafting.js';
import { tileKey } from './systems/farming.js';
import { isDevice, isSeed, ownedItems, syncBag } from './systems/items.js';
import {
  faceToward, facingTile, interact, movePlayer, openExitUnder, withinReach
} from './systems/player.js';
import { unlockRegions } from './systems/restore.js';
import { checkAchievements } from './systems/achievements.js';
import { CODEX_TABS } from './systems/codex.js';
import { allRestored, endingPages, pieceCount, piecesFound } from './systems/ending.js';
import { discoverItems } from './systems/stats.js';
import { advanceClock, isNight, sleep } from './systems/time.js';
import { advanceTutorial, skipTutorial, tutorialStep } from './systems/tutorial.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  scene: 'start',
  state: null,
  hud: { slot: 0 },
  ui: {
    trackerOpen: true,
    controls: readPreference(CONTROLS_KEY, ['map', 'screen'], CONTROLS_DEFAULT),
    keys: readPreference(KEYS_KEY, ['split', 'splitWasd', 'shared'], KEYS_DEFAULT)
  },
  drag: null,
  knownItems: new Set(),
  toast: null,
  sleeping: null,
  travel: null,
  banner: null,
  menu: null,
  saves: null,
  dialog: null,
  bench: null,
  bagOpen: false,
  autosaveSeconds: 0,
  start: { phase: 'press', items: [], cursor: 0, notice: '' },
  previous: { x: 0, y: 0 },
  fx: { lunge: 0, pops: [] },
  lastActedTile: null,
  mouseActing: false,
  codex: null,
  cutscene: null, // 序章或結局：{ kind, pages, page, seconds, card?, ready? }
  achievements: { queue: [], popup: null, steps: 0 },
  stepDistance: 0
};

// 操作方向和按鍵配置是玩家個人的偏好，存在這個瀏覽器裡，不跟著存檔走。
function readPreference(key, allowed, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return allowed.includes(saved) ? saved : fallback;
  } catch {
    return fallback;
  }
}

function writePreference(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 存不了只影響下次開啟時的預設值。
  }
}

const CONTROLS_LABEL = { map: '操作方向：地圖', screen: '操作方向：畫面' };
const KEYS_LABEL = { split: '方向鍵走・WASD 轉向', splitWasd: 'WASD 走・方向鍵轉向', shared: 'WASD 與方向鍵都移動' };
const KEYS_ORDER = ['split', 'splitWasd', 'shared'];
const KEYS_TOAST = {
  split: '方向鍵移動，WASD 只轉面向',
  splitWasd: 'WASD 移動，方向鍵只轉面向',
  shared: 'WASD 和方向鍵都能移動'
};

function toggleControls(item) {
  game.ui.controls = game.ui.controls === 'map' ? 'screen' : 'map';
  item.label = CONTROLS_LABEL[game.ui.controls];
  writePreference(CONTROLS_KEY, game.ui.controls);
  showToast(game.ui.controls === 'map' ? '沿地圖格線：上 → 右上、右 → 右下、下 → 左下、左 → 左上' : '對應畫面上下左右');
}

function toggleKeys(item) {
  game.ui.keys = KEYS_ORDER[(KEYS_ORDER.indexOf(game.ui.keys) + 1) % KEYS_ORDER.length];
  item.label = KEYS_LABEL[game.ui.keys];
  writePreference(KEYS_KEY, game.ui.keys);
  showToast(KEYS_TOAST[game.ui.keys]);
}

// 方便在瀏覽器 console 測試。
window.gleanlight = game;

let viewScale = 1;

// 整數倍優先；視窗比 640×360 還小時才用小數倍。
// canvas 依實際像素開大，圖形用向量重畫，中文才不會糊掉。
function resize() {
  const fit = Math.min(window.innerWidth / VIEW_WIDTH, window.innerHeight / VIEW_HEIGHT);
  const scale = fit >= 1 ? Math.floor(fit) : fit;
  const ratio = window.devicePixelRatio || 1;
  viewScale = scale * ratio;
  canvas.style.width = `${VIEW_WIDTH * scale}px`;
  canvas.style.height = `${VIEW_HEIGHT * scale}px`;
  canvas.width = Math.round(VIEW_WIDTH * viewScale);
  canvas.height = Math.round(VIEW_HEIGHT * viewScale);
}

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW_WIDTH,
    y: (event.clientY - rect.top) / rect.height * VIEW_HEIGHT
  };
}

function showToast(message) {
  game.toast = { message, seconds: UI.toastSeconds };
}

// 捲動清單這一步需要的滑鼠狀態。
function scrollInput() {
  return {
    press: getClicks()[0] ?? null,
    release: getReleases()[0] ?? null,
    hover: getHover(),
    held: isMouseHeld(),
    wheel: getWheel()
  };
}

// 這一步在面板外面按了一下：工作台、圖鑑、存檔、說明都用這個關閉。
const pressedOutside = (rect) => getClicks().some((click) => !inside(click, rect));

function enterPlay(state) {
  game.state = state;
  game.hud = { slot: 0 };
  game.knownItems = new Set(ownedItems(state.inventory));
  game.drag = null;
  game.previous = { x: state.player.x, y: state.player.y };
  game.menu = null;
  game.saves = null;
  game.dialog = null;
  game.bench = null;
  game.bagOpen = false;
  game.sleeping = null;
  game.travel = null;
  game.banner = null;
  game.codex = null;
  game.cutscene = null;
  game.achievements = { queue: [], popup: null, steps: 0 };
  game.autosaveSeconds = 0;
  game.scene = 'play';
}

function openImport() {
  openImportDialog((code) => {
    const state = decodeSaveCode(code);
    if (!state) return '這段存檔碼無法讀取，請確認有完整貼上，且版本相符。';
    if (!autoSave(state)) return '無法存檔，這個瀏覽器可能封鎖了本機儲存。';
    enterPlay(state);
    showToast(`已匯入存檔：第 ${state.day} 天`);
    return null;
  });
}

function openExport() {
  openExportDialog(exportSaveCode(game.state));
}

function startNewGame() {
  const state = createState();
  // 開局就存一次，馬上離開也有存檔可以回來。新遊戲不會動到手動存檔。
  if (!autoSave(state)) showToast('無法存檔，這個瀏覽器可能封鎖了本機儲存');
  enterPlay(state);
  game.cutscene = { kind: 'prologue', pages: PROLOGUE, page: 0, seconds: 0 };
}

// ---------- 序章與結局 ----------

function endPrologue() {
  game.cutscene = null;
  game.banner = { regionId: game.state.player.region, seconds: REGION_BANNER_SECONDS };
}

// 四區全部復甦後的第一個早上：大家聚在家門前。集齊身世拼圖時多一段對話。
function startEnding() {
  const { state } = game;
  const { region, ...spot } = ENDING.stand;
  state.player.region = region;
  Object.assign(state.player, spot);
  game.previous = { x: spot.x, y: spot.y };
  const full = piecesFound(state) >= pieceCount();
  game.cutscene = { kind: 'ending', pages: endingPages(full), page: 0, seconds: 0, card: false, ready: false };
  playSfx('unlock');
}

function finishEnding() {
  const { state } = game;
  state.endingSeen = true;
  game.cutscene = null;
  autoSave(state);
  showToast('結局之後也可以繼續照顧森林');
}

function nextPagePressed() {
  return wasPressed('Space', 'Enter', 'KeyE') || getClicks().length > 0;
}

function updateCutscene() {
  const cutscene = game.cutscene;
  cutscene.seconds += FIXED_STEP;
  if (cutscene.kind === 'prologue') {
    if (wasPressed('Escape')) {
      endPrologue();
    } else if (nextPagePressed()) {
      cutscene.page += 1;
      cutscene.seconds = 0;
      if (cutscene.page >= cutscene.pages.length) endPrologue();
      else playSfx('page');
    }
    return;
  }
  if (cutscene.card) {
    if (cutscene.seconds >= ENDING_CARD_MIN_SECONDS) cutscene.ready = true;
    if (cutscene.ready && nextPagePressed()) finishEnding();
    return;
  }
  if (!nextPagePressed()) return;
  cutscene.page += 1;
  if (cutscene.page < cutscene.pages.length) {
    const page = cutscene.pages[cutscene.page];
    if (page.voice) playSfx('talk', { voice: page.voice });
    return;
  }
  cutscene.card = true;
  cutscene.seconds = 0;
  playSfx('achieve');
}

function endingCardLines() {
  const { state } = game;
  const restored = Object.keys(REGIONS).length;
  return [
    `在森林裡的第 ${state.day} 天，${restored} 個區域全部復甦`,
    `收成 ${state.stats.harvests} 次・身世拼圖 ${piecesFound(state)}/${pieceCount()} 塊`
  ];
}

// ---------- 圖鑑 ----------

function openCodex() {
  game.codex = { tab: 0, cursor: 0, scroll: createScroll() };
}

function updateCodex() {
  const { codex, state } = game;
  if (wasPressed('Escape', 'KeyC', 'Tab') || pressedOutside(sheetRect())) {
    game.codex = null;
    return;
  }
  const tabCount = CODEX_TABS.length;
  let tab = codex.tab;
  if (wasPressed('ArrowLeft', 'KeyA')) tab = (tab + tabCount - 1) % tabCount;
  if (wasPressed('ArrowRight', 'KeyD')) tab = (tab + 1) % tabCount;
  const clicks = getClicks();
  const clickedTab = clicks.map(codexTabAt).find((index) => index >= 0);
  if (clickedTab !== undefined) tab = clickedTab;
  if (tab !== codex.tab) {
    Object.assign(codex, { tab, cursor: 0, scroll: createScroll() });
    playSfx('select');
    return;
  }
  const entries = CODEX_TABS[codex.tab].entries(state);
  const view = codexListView();
  const contentHeight = codexContentHeight(entries.length);
  const tap = updateScroll(codex.scroll, view, contentHeight, scrollInput());
  const before = codex.cursor;
  if (wasPressed('ArrowUp', 'KeyW')) codex.cursor = (codex.cursor + entries.length - 1) % entries.length;
  if (wasPressed('ArrowDown', 'KeyS')) codex.cursor = (codex.cursor + 1) % entries.length;
  if (codex.cursor !== before) {
    revealRange(codex.scroll, view, contentHeight, codex.cursor * UI.codex.rowHeight, UI.codex.rowHeight);
  }
  const clickedRow = tap ? codexRowAt(tap, codex.scroll.offset, entries.length) : -1;
  const reread = clickedRow >= 0 && clickedRow === codex.cursor;
  if (clickedRow >= 0) codex.cursor = clickedRow;
  if (codex.cursor !== before) playSfx('select');
  // 聽過的小故事和結局可以重看：選好後按空白鍵，或再點一次。
  const entry = entries[codex.cursor];
  if (entry?.pages && (reread || wasPressed('Space', 'Enter', 'KeyE'))) openDialog({ pages: entry.pages, after: null });
}

function openDialog(dialog) {
  game.dialog = { ...dialog, page: 0 };
  const page = dialogPage(game.dialog);
  if (page.voice) playSfx('talk', { voice: page.voice });
}

function openMainMenu() {
  const start = game.start;
  const latest = latestSave();
  const importItem = { label: '匯入存檔碼', action: openImport };
  start.phase = 'menu';
  start.cursor = 0;
  start.notice = '';
  if (latest) {
    start.items = [
      { label: '繼續遊戲', action: () => enterPlay(loadSlot(latest.kind, latest.index)) },
      { label: '讀取存檔', action: () => openSaves('load') },
      { label: '新遊戲', action: startNewGame },
      importItem
    ];
  } else {
    start.items = [{ label: '新遊戲', action: startNewGame }, importItem];
  }
}

let lastHover = null;

function updateMenu(menu) {
  const count = menu.items.length;
  // 滑鼠有移動才更新游標，停在選項上時鍵盤仍然能選。
  const hover = getHover();
  if (hover && hover !== lastHover) {
    const hovered = menuItemAt(hover, menu);
    if (hovered >= 0) menu.cursor = hovered;
  }
  lastHover = hover;
  if (wasPressed('ArrowUp', 'KeyW')) menu.cursor = (menu.cursor + count - 1) % count;
  if (wasPressed('ArrowDown', 'KeyS')) menu.cursor = (menu.cursor + 1) % count;

  const clicked = getClicks().map((click) => menuItemAt(click, menu)).find((index) => index >= 0);
  const chosen = clicked ?? (wasPressed('Space', 'Enter', 'KeyE') ? menu.cursor : undefined);
  if (chosen === undefined) return;
  playSfx('select');
  menu.items[chosen].action();
}

// ---------- 存檔畫面 ----------

// 遊戲中打開的存檔畫面底下有匯出、匯入存檔碼的按鈕；開始畫面的沒有（匯入在開始選單裡）。
function openSaves(mode) {
  game.saves = { mode, column: 0, row: 0, armed: false, list: listSaves(), buttons: game.scene === 'play' };
}

const SAVE_BUTTON_ACTIONS = [() => openExport(), () => openImport()];

// 存到有資料的格子、讀取存檔都要按兩次確定；存到空格直接存。
// 鍵盤：格子下面多一列按鈕（row 等於 SAVE_SLOTS），左右切換。
function updateSaves() {
  const { saves } = game;
  if (wasPressed('Escape') || pressedOutside(sheetRect())) {
    game.saves = null;
    return;
  }
  const rows = SAVE_SLOTS + (saves.buttons ? 1 : 0);
  const before = `${saves.column},${saves.row}`;
  if (wasPressed('ArrowUp', 'KeyW')) saves.row = (saves.row + rows - 1) % rows;
  if (wasPressed('ArrowDown', 'KeyS')) saves.row = (saves.row + 1) % rows;
  const onButtons = saves.row === SAVE_SLOTS;
  if ((saves.mode === 'load' || onButtons) && wasPressed('ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD')) saves.column = 1 - saves.column;
  // 存檔模式不能存到自動存檔那一欄，從按鈕列回到格子時拉回手動那一欄。
  if (!onButtons && saves.mode === 'save') saves.column = 0;
  const button = saves.buttons ? getClicks().map(saveButtonAt).find((index) => index >= 0) : undefined;
  if (button !== undefined) Object.assign(saves, { row: SAVE_SLOTS, column: button });
  const clicked = getClicks().map(saveRowAt).find((spot) => spot && (saves.mode === 'load' || spot.column === 0));
  if (clicked) Object.assign(saves, { column: clicked.column, row: clicked.row });
  if (`${saves.column},${saves.row}` !== before) saves.armed = false;
  if (!clicked && button === undefined && !wasPressed('Space', 'Enter', 'KeyE')) return;
  if (saves.row === SAVE_SLOTS) {
    SAVE_BUTTON_ACTIONS[saves.column]();
    return;
  }

  const kind = saves.column === 0 ? 'manual' : 'auto';
  const entry = saves.list[kind][saves.row];
  if (saves.mode === 'save') {
    if (entry && !saves.armed) {
      saves.armed = true;
      return;
    }
    const ok = saveToSlot(game.state, 'manual', saves.row);
    showToast(ok ? `已存到手動存檔 ${saves.row + 1}` : '存檔失敗，這個瀏覽器可能封鎖了本機儲存');
    saves.list = listSaves();
    saves.armed = false;
    return;
  }
  if (!entry?.usable) {
    showToast(entry ? '這個存檔的版本不符，無法讀取' : '這一格是空的');
    return;
  }
  if (!saves.armed) {
    saves.armed = true;
    return;
  }
  enterPlay(loadSlot(kind, saves.row));
  showToast(`已讀取：第 ${game.state.day} 天`);
}

function updateStart() {
  if (game.saves) {
    updateSaves();
    return;
  }
  if (game.start.phase === 'press') {
    if (anyPressed()) {
      // 瀏覽器要在玩家第一次按鍵後才允許播放聲音。
      initAudio();
      openMainMenu();
    }
    return;
  }
  updateMenu(game.start);
}

function closePauseMenu() {
  game.menu = null;
}

function showHelp(help) {
  game.menu.help = help;
}

// 子選單：Esc 或「返回」回到上一層。
function openSubmenu(title, items) {
  const parent = game.menu;
  game.menu = {
    top: UI.pauseMenuTop,
    cursor: 0,
    help: null,
    title,
    note: 'Esc 返回',
    parent,
    items: [...items, { label: '返回', action: () => { game.menu = parent; } }]
  };
}

const volumeLabel = (kind) => `${kind === 'music' ? '音樂' : '音效'}音量：${Math.round(getVolume(kind) * 100)}%`;

function openSettings() {
  const controlsItem = { label: CONTROLS_LABEL[game.ui.controls], action: () => toggleControls(controlsItem) };
  const keysItem = { label: KEYS_LABEL[game.ui.keys], action: () => toggleKeys(keysItem) };
  const volumeItem = (kind) => {
    const item = { label: volumeLabel(kind), action: () => {
      cycleVolume(kind);
      item.label = volumeLabel(kind);
      if (kind === 'sfx') playSfx('harvest');
    } };
    return item;
  };
  openSubmenu('設定', [controlsItem, keysItem, volumeItem('music'), volumeItem('sfx')]);
}

function openHelpMenu() {
  openSubmenu('說明', [
    { label: '操作說明', action: () => showHelp('controls') },
    { label: '森林的規則', action: () => showHelp('world') },
    { label: '存檔說明', action: () => showHelp('save') }
  ]);
}

function openPauseMenu() {
  const items = [
    { label: '繼續遊戲', action: closePauseMenu },
    { label: '存檔', action: () => openSaves('save') },
    { label: '讀取存檔', action: () => openSaves('load') },
    { label: '圖鑑與成就', action: () => { closePauseMenu(); openCodex(); } },
    { label: '設定', action: openSettings },
    { label: '說明', action: openHelpMenu },
    { label: '返回主畫面', action: returnToTitle }
  ];
  if (tutorialStep(game.state)) {
    items.push({ label: '跳過教學', action: () => {
      skipTutorial(game.state);
      closePauseMenu();
      showToast('已跳過教學');
    } });
  }
  game.menu = { top: UI.pauseMenuTop, cursor: 0, help: null, items };
}

// 回到開始畫面前先自動存檔，今天到目前為止的進度不會消失。
function returnToTitle() {
  const saved = autoSave(game.state);
  game.menu = null;
  game.scene = 'start';
  openMainMenu();
  game.start.notice = saved ? '已自動存檔' : '自動存檔失敗，這個瀏覽器可能封鎖了本機儲存';
}

function beginSleep(message) {
  game.sleeping = { seconds: 0, settled: false, message, ending: false };
  playSfx('sleep');
}

function updateSleep() {
  const sleeping = game.sleeping;
  sleeping.seconds += FIXED_STEP;
  if (!sleeping.settled && sleeping.seconds >= SLEEP_FADE_SECONDS) {
    sleeping.settled = true;
    const saved = sleep(game.state);
    game.autosaveSeconds = 0;
    showToast(saved ? (sleeping.message ?? '已自動存檔') : '存檔失敗，這個瀏覽器可能封鎖了本機儲存');
    sleeping.ending = allRestored(game.state) && !game.state.endingSeen;
  }
  if (sleeping.seconds >= SLEEP_FADE_SECONDS * 2 + SLEEP_HOLD_SECONDS) {
    game.sleeping = null;
    if (sleeping.ending) startEnding();
  }
}

// 背包跟著物品數量更新；新拿到的種子和裝置自動放進快捷列的空格，玩家拿出快捷列的東西不會再被放回來。
function placeNewItems() {
  const { state } = game;
  syncBag(state);
  for (const id of ownedItems(state.inventory)) {
    if (game.knownItems.has(id)) continue;
    game.knownItems.add(id);
    const empty = state.hotbar.indexOf(null);
    if ((isSeed(id) || isDevice(id)) && !state.hotbar.includes(id) && empty >= 0) state.hotbar[empty] = id;
  }
}

// 復甦度和好感度變化帶來的解鎖，在發生的那一步就提示。
function announceUnlocks() {
  for (const regionId of unlockRegions(game.state)) {
    showToast(`通往${REGIONS[regionId].name}的路打開了`);
    playSfx('unlock');
  }
  for (const { spiritId, recipe } of unlockAffinityRecipes(game.state)) {
    showToast(`${SPIRITS[spiritId].name}教你新的配方：${RECIPES[recipe].name}`);
    playSfx('unlock');
  }
  const tutorial = advanceTutorial(game.state);
  if (tutorial === 'done') {
    showToast(TUTORIAL_DONE);
    playSfx('unlock');
  } else if (tutorial === 'step') {
    playSfx('page');
  }
}

// 成就每隔幾步檢查一次，達成時排隊一張一張跳出來。
const ACHIEVEMENT_POPUP_SECONDS = 3;

function updateAchievements() {
  const tracker = game.achievements;
  discoverItems(game.state);
  tracker.steps += 1;
  if (tracker.steps >= ACHIEVEMENT_CHECK_STEPS) {
    tracker.steps = 0;
    tracker.queue.push(...checkAchievements(game.state));
  }
  if (tracker.popup) {
    tracker.popup.seconds -= FIXED_STEP;
    if (tracker.popup.seconds <= 0) tracker.popup = null;
  }
  // 序章和結局播放時先排著，播完才跳出來，不會蓋住畫面上的字。
  if (!tracker.popup && tracker.queue.length > 0 && !game.cutscene) {
    tracker.popup = { achievement: tracker.queue.shift(), seconds: ACHIEVEMENT_POPUP_SECONDS, total: ACHIEVEMENT_POPUP_SECONDS };
    playSfx('achieve');
  }
}

// 走上打開的出口：畫面淡出、換到目標區域、淡入，再在畫面中央顯示區名和復甦度。
function beginTravel(exit) {
  game.travel = { exit, seconds: 0, moved: false };
  playSfx('travel');
}

function updateTravel() {
  const { travel, state } = game;
  travel.seconds += FIXED_STEP;
  if (!travel.moved && travel.seconds >= TRAVEL_FADE_SECONDS) {
    travel.moved = true;
    state.player.region = travel.exit.to;
    Object.assign(state.player, travel.exit.arrive);
    game.previous = { x: state.player.x, y: state.player.y };
    game.fx.pops = [];
    game.banner = { regionId: travel.exit.to, seconds: REGION_BANNER_SECONDS };
  }
  if (travel.seconds >= TRAVEL_FADE_SECONDS * 2) game.travel = null;
}

function toggleTracker() {
  game.ui.trackerOpen = !game.ui.trackerOpen;
}

function updateHotbar() {
  const { hud } = game;
  for (let index = 0; index < HOTBAR_SIZE; index++) {
    if (wasPressed(`Digit${index + 1}`)) hud.slot = index;
  }
  for (const click of getClicks()) {
    const slot = hotbarSlotAt(click);
    if (slot >= 0) hud.slot = slot;
    else if (trackerHeaderAt(click)) toggleTracker();
  }
  if (wasPressed('KeyJ')) toggleTracker();
}

function addPop(tile, label, color) {
  game.fx.pops.push({ ...tile, label, color, seconds: POP_SECONDS });
}

function updateFx() {
  const { fx } = game;
  fx.lunge = Math.max(0, fx.lunge - FIXED_STEP);
  for (const pop of fx.pops) pop.seconds -= FIXED_STEP;
  fx.pops = fx.pops.filter((pop) => pop.seconds > 0);
}

function act(repeat, target = facingTile(game.state.player)) {
  const { player } = game.state;
  const energyBefore = player.energy;
  const result = interact(game.state, game.hud.slot, repeat, target);
  if (result?.sleep) {
    beginSleep();
    return;
  }
  if (result?.bench) {
    game.bench = { cursor: 0, scroll: createScroll(), armed: false };
    return;
  }
  if (result?.dialog) {
    openDialog(result.dialog);
    return;
  }
  if (result?.done) {
    const spent = energyBefore - player.energy;
    game.lastActedTile = tileKey(target.x, target.y);
    game.fx.lunge = ACTION_LUNGE_SECONDS;
    addPop(target, spent > 0 ? `-${spent}` : '', COLORS.popDone);
    if (result.sound) playSfx(result.sound);
  } else if (!repeat) {
    addPop(target, '', COLORS.popBlocked);
    playSfx('blocked');
  }
  if (result?.message && (result.done || !repeat)) showToast(result.message);
}

// 按一下作用在面前那格；按住時，每走到新的一格就再作用一次。
function updateAction() {
  if (wasPressed('Space', 'KeyE')) {
    game.lastActedTile = null;
    act(false);
  } else if (isHeld('Space', 'KeyE')) {
    const target = facingTile(game.state.player);
    if (tileKey(target.x, target.y) !== game.lastActedTile) act(true);
  }
}

// 滑鼠指著的地面格子，給畫面畫框和點擊用；滑鼠在介面上或畫面被其他視窗蓋住時回傳 null。
function mousePointer(view) {
  const hover = getHover();
  const covered = game.dialog || game.bench || game.bagOpen || game.menu || game.saves || game.sleeping || game.travel
    || game.codex || game.cutscene;
  if (!hover || covered || isOverHud(hover, game.state, game.ui.trackerOpen)) return null;
  const tile = screenToTile(game.state, view, hover);
  return { ...tile, reachable: withinReach(game.state.player, tile) };
}

// 點地上的格子：在可及範圍內就轉向那格並動作；從那一下開始按住拖過其他格子會連續作業。
function updateMouse() {
  // 畫布外黑邊的點擊只用來關閉選單，不會點到地面。
  const onScreen = (point) => point.x >= 0 && point.x < VIEW_WIDTH && point.y >= 0 && point.y < VIEW_HEIGHT;
  const click = getClicks().find((point) => onScreen(point) && !isOverHud(point, game.state, game.ui.trackerOpen));
  if (click) {
    const tile = screenToTile(game.state, game.state.player, click);
    if (!withinReach(game.state.player, tile)) {
      showToast('太遠了，走近一點');
      return;
    }
    game.mouseActing = true;
    game.lastActedTile = null;
    faceToward(game.state.player, tile);
    act(false, tile);
    return;
  }
  if (!isMouseHeld()) game.mouseActing = false;
  if (!game.mouseActing) return;
  const pointer = mousePointer(game.state.player);
  if (!pointer?.reachable || tileKey(pointer.x, pointer.y) === game.lastActedTile) return;
  faceToward(game.state.player, pointer);
  act(true, pointer);
}

// 翻到最後一頁才發訊息，獎勵不會被對話框蓋住。
function updateDialog() {
  const { dialog } = game;
  if (!wasPressed('Space', 'KeyE', 'Enter') && getClicks().length === 0) return;
  dialog.page += 1;
  if (dialog.page < dialog.pages.length) {
    const page = dialogPage(dialog);
    if (page.voice) playSfx('talk', { voice: page.voice });
    return;
  }
  game.dialog = null;
  if (dialog.after) showToast(dialog.after);
}

function updateBench() {
  const { bench, state } = game;
  const recipes = knownRecipes(state);
  if (wasPressed('Escape') || pressedOutside(sheetRect())) {
    game.bench = null;
    return;
  }
  if (recipes.length === 0) return;
  const count = recipes.length;
  const view = benchView();
  const contentHeight = benchContentHeight(count);
  // 點一下（放開時沒拖動）才算選配方，拖動清單捲動時不會誤做東西。
  const tap = updateScroll(bench.scroll, view, contentHeight, scrollInput());
  const previous = bench.cursor;
  if (wasPressed('ArrowUp', 'KeyW')) bench.cursor = (bench.cursor + count - 1) % count;
  if (wasPressed('ArrowDown', 'KeyS')) bench.cursor = (bench.cursor + 1) % count;
  if (bench.cursor !== previous) revealRange(bench.scroll, view, contentHeight, bench.cursor * RECIPE_STEP, UI.sheet.recipeHeight);
  const clicked = tap ? recipeAt(tap, count, bench.scroll.offset) : -1;
  if (clicked >= 0) bench.cursor = clicked;
  if (bench.cursor !== previous) bench.armed = false;
  if (clicked < 0 && !wasPressed('Space', 'Enter', 'KeyE')) return;

  // 製作會用掉素材，第一次按只是選定，同一項再按一次才真的做。
  const recipe = recipes[bench.cursor];
  if (isCompleted(state, recipe)) {
    showToast('已經做過了');
  } else if (!hasMaterials(state, recipe)) {
    showToast('材料不夠');
  } else if (!bench.armed) {
    bench.armed = true;
  } else {
    craft(state, recipe);
    bench.armed = false;
    showToast(`做好了${recipe.name}`);
    playSfx('craft');
  }
}

// ---------- 背包 ----------

// 放下手上的物品：
// 落在背包格：背包裡來的就和那格交換；從快捷列來的就移出快捷列。
// 落在快捷列：背包來的設成那格的捷徑（原本在別格就互換），快捷列來的兩格交換，放回原格等於選取。
// 其他地方放下則取消，物品留在原處。
function dropCarried(point) {
  const { drag, state } = game;
  const { hotbar, bag } = state;
  const slot = hotbarSlotAt(point);
  const cell = bagCellAt(point);
  if (slot >= 0) {
    if (drag.from.type === 'hotbar') {
      if (drag.from.index === slot) game.hud.slot = slot;
      else [hotbar[slot], hotbar[drag.from.index]] = [hotbar[drag.from.index], hotbar[slot]];
    } else {
      const old = hotbar.indexOf(drag.id);
      if (old >= 0) hotbar[old] = hotbar[slot];
      hotbar[slot] = drag.id;
    }
  } else if (cell >= 0) {
    if (drag.from.type === 'bag') [bag[cell], bag[drag.from.index]] = [bag[drag.from.index], bag[cell]];
    else hotbar[drag.from.index] = null;
  }
}

function pickUp(point) {
  const { state } = game;
  const cell = bagCellAt(point);
  if (cell >= 0) {
    if (state.bag[cell]) game.drag = { id: state.bag[cell], from: { type: 'bag', index: cell }, origin: point };
    return;
  }
  const slot = hotbarSlotAt(point);
  if (slot < 0) return;
  if (state.hotbar[slot]) game.drag = { id: state.hotbar[slot], from: { type: 'hotbar', index: slot }, origin: point };
  else game.hud.slot = slot;
}

// 按下時拿起，放開時若移動超過門檻就當成拖曳放下；沒移動就把物品留在手上，等下一次點擊放下。
function updateBag() {
  if (wasPressed('Tab', 'Escape')) {
    game.bagOpen = false;
    game.drag = null;
    return;
  }
  const press = getClicks()[0];
  // 手上沒拿東西時，點背包和快捷列以外的地方就關閉背包。
  if (press && !game.drag && !inside(press, bagRect()) && hotbarSlotAt(press) < 0) {
    game.bagOpen = false;
    return;
  }
  if (press) {
    if (game.drag) {
      dropCarried(press);
      game.drag = null;
    } else {
      pickUp(press);
    }
  }
  const release = getReleases()[0];
  if (release && game.drag?.origin) {
    const { origin } = game.drag;
    if (Math.hypot(release.x - origin.x, release.y - origin.y) > UI.bag.dragThreshold) {
      dropCarried(release);
      game.drag = null;
    } else {
      game.drag.origin = null;
    }
  }
}

function updatePauseMenu() {
  const { menu } = game;
  if (menu.help) {
    if (wasPressed('Escape', 'Space', 'Enter', 'KeyE') || getClicks().length > 0) menu.help = null;
    return;
  }
  // 點選項以外的地方等於 Esc：子選單回上一層，主選單關閉。
  if (wasPressed('Escape') || pressedOutside(menuBounds(menu))) {
    if (menu.parent) game.menu = menu.parent;
    else closePauseMenu();
  } else {
    updateMenu(menu);
  }
}

function updateAutosave() {
  game.autosaveSeconds += FIXED_STEP;
  if (game.autosaveSeconds < AUTOSAVE_SECONDS) return;
  game.autosaveSeconds = 0;
  showToast(autoSave(game.state) ? '已自動存檔' : '自動存檔失敗，這個瀏覽器可能封鎖了本機儲存');
}

const ARROW_KEYS = { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'] };
const WASD_KEYS = { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'] };
const BOTH_KEYS = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight']
};
// 各按鍵配置的 [移動鍵, 轉向鍵]。
const KEY_ROLES = {
  split: [ARROW_KEYS, WASD_KEYS],
  splitWasd: [WASD_KEYS, ARROW_KEYS],
  shared: [BOTH_KEYS, null]
};

// 把按鍵換成方格方向。地圖方向：按鍵直接是方格方向，在等角畫面上看起來是斜的；
// 畫面方向：畫面上的上下左右是地圖的斜向，換算成方格方向。
function readDirection(keys) {
  const x = Number(isHeld(...keys.right)) - Number(isHeld(...keys.left));
  const y = Number(isHeld(...keys.down)) - Number(isHeld(...keys.up));
  if (game.ui.controls === 'map') return { x, y };
  return { x: Math.sign(x + y), y: Math.sign(y - x) };
}

function updatePlay() {
  const { player } = game.state;
  game.previous = { x: player.x, y: player.y };
  updateFx();
  placeNewItems();
  announceUnlocks();
  updateAchievements();
  if (game.toast) {
    game.toast.seconds -= FIXED_STEP;
    if (game.toast.seconds <= 0) game.toast = null;
  }
  if (game.cutscene) {
    updateCutscene();
    return;
  }
  if (game.banner) {
    game.banner.seconds -= FIXED_STEP;
    if (game.banner.seconds <= 0) game.banner = null;
  }
  if (game.sleeping) {
    updateSleep();
    return;
  }
  if (game.travel) {
    updateTravel();
    return;
  }
  updateAutosave();
  // 這些畫面開著時時鐘暫停，看委託和讀對話不會被時間追著跑。
  if (game.dialog) {
    updateDialog();
    return;
  }
  if (game.bench) {
    updateBench();
    return;
  }
  if (game.codex) {
    updateCodex();
    return;
  }
  if (game.bagOpen) {
    updateBag();
    return;
  }
  if (game.saves) {
    updateSaves();
    return;
  }
  if (game.menu) {
    updatePauseMenu();
    return;
  }
  if (wasPressed('Escape')) {
    openPauseMenu();
    return;
  }
  if (wasPressed('Tab')) {
    game.bagOpen = true;
    return;
  }
  if (wasPressed('KeyC')) {
    openCodex();
    return;
  }

  const [moveKeys, aimKeys] = KEY_ROLES[game.ui.keys];
  const move = readDirection(moveKeys);
  const aim = aimKeys ? readDirection(aimKeys) : { x: 0, y: 0 };
  movePlayer(game.state, move.x, move.y, FIXED_STEP, aim.x, aim.y);
  game.stepDistance += Math.hypot(player.x - game.previous.x, player.y - game.previous.y);
  if (game.stepDistance >= STEP_SOUND_TILES) {
    game.stepDistance = 0;
    playSfx('step');
  }
  const exit = openExitUnder(game.state);
  if (exit) {
    beginTravel(exit);
    return;
  }
  updateHotbar();
  updateAction();
  updateMouse();

  if (!game.sleeping && advanceClock(game.state, FIXED_STEP)) beginSleep('太晚了，守林人在附近的休息處睡著了');
}

function update() {
  // 對話框開著時遊戲暫停，打字不會變成遊戲操作。
  if (isDialogOpen()) {
    endTick();
    return;
  }
  if (game.scene === 'start') updateStart();
  else updatePlay();
  endTick();
  setMood(currentMood());
}

// 背景音樂：開始畫面和白天是 day，晚上和序章是 night。
function currentMood() {
  if (game.scene === 'start') return 'day';
  if (game.cutscene?.kind === 'prologue') return 'night';
  return isNight(game.state.minutes) ? 'night' : 'day';
}

function draw(seconds, blend) {
  ctx.setTransform(viewScale, 0, 0, viewScale, 0, 0);
  if (game.scene === 'start') {
    drawStartScreen(ctx, game.start, seconds);
    if (game.saves) drawSaves(ctx, game.saves);
    drawToast(ctx, game.toast);
    return;
  }
  const { player } = game.state;
  const { cutscene } = game;
  if (cutscene?.kind === 'prologue') {
    drawPrologue(ctx, cutscene, seconds);
    return;
  }
  const view = {
    x: game.previous.x + (player.x - game.previous.x) * blend,
    y: game.previous.y + (player.y - game.previous.y) * blend
  };
  if (cutscene?.kind === 'ending') {
    drawWorld(ctx, game.state, seconds, view, game.fx, null, ENDING.gather);
    if (cutscene.card) drawEndingCard(ctx, ENDING.card, endingCardLines(), cutscene);
    else drawDialog(ctx, cutscene);
    return;
  }
  drawWorld(ctx, game.state, seconds, view, game.fx, mousePointer(view));
  drawHud(ctx, game);
  if (game.banner) drawRegionBanner(ctx, game.state, game.banner);
  if (game.travel) drawTravelFade(ctx, game.travel);
  if (game.dialog) drawDialog(ctx, game.dialog);
  if (game.bench) drawBench(ctx, game.state, game.bench);
  if (game.bagOpen) drawBag(ctx, game, getHover());
  if (game.codex) drawCodex(ctx, game.state, game.codex);
  if (game.codex && game.dialog) drawDialog(ctx, game.dialog);
  // 存檔畫面從選單打開，蓋在上面時不畫選單，文字才不會透出來。
  if (game.saves) drawSaves(ctx, game.saves);
  else if (game.menu) drawPauseMenu(ctx, game.menu);
  drawToast(ctx, game.toast);
  drawAchievement(ctx, game.achievements.popup);
  drawTooltip(ctx, game, getHover());
}

let lastTime = null;
let accumulator = 0;
const MAX_STEPS_PER_PUMP = Math.round(CATCH_UP_SECONDS / FIXED_STEP);

// 依實際經過的時間推進邏輯步。畫面和背景計時器都呼叫這裡，分頁切到背景時遊戲照樣進行。
function pump(seconds) {
  if (lastTime !== null) accumulator = Math.min(accumulator + seconds - lastTime, MAX_BACKLOG_SECONDS);
  lastTime = seconds;
  for (let steps = 0; accumulator >= FIXED_STEP && steps < MAX_STEPS_PER_PUMP; steps++) {
    update();
    accumulator -= FIXED_STEP;
  }
}

function frame(now) {
  const seconds = now / 1000;
  pump(seconds);
  // 畫面落在兩個邏輯步之間，依剩餘時間內插，每幀步數不一時移動才平順。
  draw(seconds, Math.min(1, accumulator / FIXED_STEP));
  requestAnimationFrame(frame);
}

setInterval(() => {
  if (document.hidden) pump(performance.now() / 1000);
}, BACKGROUND_TICK_SECONDS * 1000);
// 切走時放開所有按鍵，角色不會在背景一直走。
document.addEventListener('visibilitychange', clearHeld);

window.addEventListener('resize', resize);
window.addEventListener('beforeunload', (event) => {
  if (game.scene === 'play') event.preventDefault();
});

resize();
initInput(canvas, toLogical);
requestAnimationFrame(frame);
