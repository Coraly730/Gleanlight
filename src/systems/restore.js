// 淨化與區域復甦度。
import { PURIFY_RESTORE, RESTORE_MAX, SATURATION_MIN, UNLOCK_NEXT_AT } from '../config.js';
import { REGIONS } from '../data/regions.js';
import { syncGather } from './gather.js';

// 回傳新開放的採集點數量。
export function addRestore(state, regionId, amount) {
  const region = state.regions[regionId];
  region.restore = Math.min(RESTORE_MAX, region.restore + amount);
  return syncGather(state, regionId);
}

// 枯萎過的格子第一次收成時淨化。之前已淨化過回傳 null，否則回傳新開放的採集點數量。
export function purify(state, regionId, tile) {
  if (!tile.wasWithered || tile.purified) return null;
  tile.purified = true;
  return addRestore(state, regionId, PURIFY_RESTORE);
}

// 區域依 REGIONS 的順序解鎖：前一區復甦度到 UNLOCK_NEXT_AT 就打開下一區。還沒有地圖的區域先跳過。
// 回傳這次新解鎖的區域 id。
export function unlockRegions(state) {
  const order = Object.keys(REGIONS);
  const opened = [];
  order.forEach((id, index) => {
    const region = state.regions[id];
    if (index === 0 || region.unlocked || REGIONS[id].map.length === 0) return;
    if (state.regions[order[index - 1]].restore >= UNLOCK_NEXT_AT) {
      region.unlocked = true;
      opened.push(id);
    }
  });
  return opened;
}

// 0–1，給畫面用。
export function saturationOf(restore) {
  return (SATURATION_MIN + (100 - SATURATION_MIN) * restore / RESTORE_MAX) / 100;
}
