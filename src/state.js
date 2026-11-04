// 遊戲狀態、存檔與讀檔。狀態必須能序列化成 JSON。
// 存檔有手動、自動各 SAVE_SLOTS 格，整包放在同一個 localStorage key，每格是 { savedAt, state }。
import {
  BAG_SIZE, ENERGY_MAX, DAY_START_MIN, HOTBAR_SIZE, SAVE_KEY, SAVE_SLOTS, SAVE_VERSION,
  START_HOTBAR, START_INVENTORY, START_REGION, START_TOOLS
} from './config.js';
import { REGIONS } from './data/regions.js';
import { SPIRITS } from './data/spirits.js';
import { syncGather } from './systems/gather.js';
import { syncBag } from './systems/items.js';
import { rollWishes } from './systems/quests.js';
import { STAT_KEYS, discoverItems, emptyStats } from './systems/stats.js';

function newSpirit() {
  return {
    affinity: 0, questIndex: 0, questReadyDay: 1, met: false, talkedToday: false, giftedToday: false,
    storiesSeen: [], wish: null, wishDone: false, wishRevealed: false, likesFound: []
  };
}

export function createState() {
  const spawn = REGIONS[START_REGION].spawn;
  const regions = {};
  for (const id of Object.keys(REGIONS)) {
    regions[id] = { restore: 0, unlocked: id === START_REGION, tiles: {}, devices: [], gather: [], purifiedGround: [] };
  }
  const spirits = {};
  for (const id of Object.keys(SPIRITS)) spirits[id] = newSpirit();
  const state = {
    version: SAVE_VERSION,
    day: 1,
    minutes: DAY_START_MIN,
    player: { region: START_REGION, ...spawn, energy: ENERGY_MAX },
    inventory: { ...START_INVENTORY },
    tools: { ...START_TOOLS },
    hotbar: Array.from({ length: HOTBAR_SIZE }, (_, index) => START_HOTBAR[index] ?? null),
    bag: Array(BAG_SIZE).fill(null),
    unlockedRecipes: [],
    craftedCount: 0,
    regions,
    spirits,
    endingSeen: false,
    tutorial: 0, // 教學步驟，完成或跳過後為 null
    stats: emptyStats(),
    discovered: [], // 拿過的物品，圖鑑用
    achievements: []
  };
  for (const id of Object.keys(REGIONS)) syncGather(state, id);
  syncBag(state);
  discoverItems(state);
  rollWishes(state);
  return state;
}

// 內容增加時（例如第 3 週加了兩位精靈和兩區的採集點），舊存檔補上預設值就能繼續玩，不必升存檔版本。
// 第 4 週加的累計數字、圖鑑、成就也一樣；舊存檔不跑教學。
function fillNewContent(state) {
  for (const id of Object.keys(SPIRITS)) {
    state.spirits[id] ??= newSpirit();
    state.spirits[id].likesFound ??= [];
  }
  state.stats ??= emptyStats();
  for (const key of STAT_KEYS) state.stats[key] ??= 0;
  state.discovered ??= [];
  state.achievements ??= [];
  if (state.tutorial === undefined) state.tutorial = null;
  discoverItems(state);
  for (const id of Object.keys(REGIONS)) {
    if (state.regions[id].gather.length === 0) syncGather(state, id);
  }
  return state;
}

function isUsable(state) {
  const { player, regions, spirits } = state ?? {};
  return state?.version === SAVE_VERSION
    && REGIONS[player?.region] !== undefined
    && Number.isFinite(player.x) && Number.isFinite(player.y)
    && Number.isFinite(state.day) && Number.isFinite(state.minutes)
    && typeof state.inventory === 'object'
    && Array.isArray(state.hotbar) && Array.isArray(state.bag)
    && Object.keys(REGIONS).every((id) => regions?.[id]?.tiles && regions[id].gather)
    && typeof spirits === 'object';
}

const emptyStore = () => ({ manual: Array(SAVE_SLOTS).fill(null), auto: Array(SAVE_SLOTS).fill(null) });

function readStore() {
  try {
    const store = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (Array.isArray(store?.manual) && Array.isArray(store?.auto)) return store;
  } catch {
    // 讀不到或內容損毀時當作沒有存檔。
  }
  return emptyStore();
}

function writeStore(store) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

function summarize(entry) {
  if (!entry) return null;
  const { state } = entry;
  const usable = isUsable(state);
  return {
    savedAt: entry.savedAt,
    usable,
    day: usable ? state.day : null,
    minutes: usable ? state.minutes : null,
    region: usable ? state.player.region : null,
    restore: usable ? state.regions[state.player.region].restore : null
  };
}

// 每一格的摘要，給存檔畫面用；空格是 null，usable 為 false 表示版本不符或損毀。
export function listSaves() {
  const store = readStore();
  return { manual: store.manual.map(summarize), auto: store.auto.map(summarize) };
}

// kind 是 manual 或 auto。回傳是否成功。
export function saveToSlot(state, kind, index) {
  const store = readStore();
  store[kind][index] = { savedAt: Date.now(), state };
  return writeStore(store);
}

// 自動存檔輪流寫：先找空格，沒有就蓋掉最舊的一格。
export function autoSave(state) {
  const { auto } = readStore();
  const empty = auto.indexOf(null);
  const index = empty >= 0
    ? empty
    : auto.reduce((oldest, entry, i) => (entry.savedAt < auto[oldest].savedAt ? i : oldest), 0);
  return saveToSlot(state, 'auto', index);
}

// 讀出一格存檔的複本，不能用時回傳 null。
export function loadSlot(kind, index) {
  const entry = readStore()[kind][index];
  return entry && isUsable(entry.state) ? fillNewContent(structuredClone(entry.state)) : null;
}

// 最新一筆能讀的存檔位置，給開始畫面的「繼續遊戲」用。
export function latestSave() {
  const store = readStore();
  let latest = null;
  for (const kind of ['manual', 'auto']) {
    store[kind].forEach((entry, index) => {
      if (entry && isUsable(entry.state) && (!latest || entry.savedAt > latest.savedAt)) {
        latest = { kind, index, savedAt: entry.savedAt };
      }
    });
  }
  return latest;
}

// 存檔碼是目前狀態的 JSON 經 Base64 編碼，包含當天到目前為止的進度。
export function exportSaveCode(state) {
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

// 無法解讀時回傳 null。
export function decodeSaveCode(code) {
  try {
    const binary = atob(code.replace(/\s/g, ''));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const state = JSON.parse(new TextDecoder().decode(bytes));
    return isUsable(state) ? fillNewContent(state) : null;
  } catch {
    return null;
  }
}
