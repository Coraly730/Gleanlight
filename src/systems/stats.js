// 累計數字（成就用）與圖鑑的登錄紀錄。
import { ownedItems } from './items.js';

export const STAT_KEYS = ['harvests', 'blessedHarvests', 'gathers', 'gifts', 'wishes', 'moonWaters'];

export const emptyStats = () => Object.fromEntries(STAT_KEYS.map((key) => [key, 0]));

export function addStat(state, key, amount = 1) {
  state.stats[key] = (state.stats[key] ?? 0) + amount;
}

// 拿過的物品登錄進圖鑑，之後用完也不會消失。
export function discoverItems(state) {
  for (const id of ownedItems(state.inventory)) {
    if (!state.discovered.includes(id)) state.discovered.push(id);
  }
}
