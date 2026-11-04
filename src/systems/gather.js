// 採集點：每天早上從地圖上的候選格（,）隨機挑位置、依權重抽素材，每個點當天可採一次。
import {
  COST_GATHER, GATHER_POINTS_BASE, GATHER_QTY, GATHER_RESTORE_STEP
} from '../config.js';
import { MATERIALS } from '../data/materials.js';
import { REGIONS, TILES } from '../data/regions.js';
import { spendEnergy } from './energy.js';
import { addItem } from './items.js';
import { dayRandom } from './random.js';
import { addStat } from './stats.js';

const candidateCache = new Map();

function candidates(regionId) {
  if (!candidateCache.has(regionId)) {
    const spots = [];
    REGIONS[regionId].map.forEach((row, y) => {
      [...row].forEach((char, x) => {
        if (TILES[char]?.gatherSpot) spots.push({ x, y });
      });
    });
    candidateCache.set(regionId, spots);
  }
  return candidateCache.get(regionId);
}

function rollItem(pool, roll) {
  const total = pool.reduce((sum, entry) => sum + entry.weight, 0);
  let left = roll * total;
  return pool.find((entry) => (left -= entry.weight) < 0) ?? pool[pool.length - 1];
}

// 依復甦度補上新開放的採集點，回傳新增幾個。
export function syncGather(state, regionId) {
  const pool = REGIONS[regionId].gatherPool;
  if (!pool) return 0;
  const region = state.regions[regionId];
  const spots = candidates(regionId);
  const count = Math.min(spots.length, GATHER_POINTS_BASE + Math.floor(region.restore / GATHER_RESTORE_STEP));
  const salt = Object.keys(REGIONS).indexOf(regionId) * 1000;
  let added = 0;
  while (region.gather.length < count) {
    const used = new Set(region.gather.map((point) => `${point.x},${point.y}`));
    const free = spots.filter((spot) => !used.has(`${spot.x},${spot.y}`));
    const index = region.gather.length;
    const spot = free[Math.floor(dayRandom(state.day, salt + index * 2) * free.length)];
    const entry = rollItem(pool, dayRandom(state.day, salt + index * 2 + 1));
    region.gather.push({ x: spot.x, y: spot.y, item: entry.item, rare: Boolean(entry.rare), taken: false });
    added += 1;
  }
  return added;
}

// 睡覺時換成新一天的位置和素材。
export function refreshGather(state) {
  for (const regionId of Object.keys(state.regions)) {
    state.regions[regionId].gather = [];
    syncGather(state, regionId);
  }
}

export function isGatherable(point, minutes) {
  if (point.taken) return false;
  const { availableFrom = 0, availableUntil = Infinity } = MATERIALS[point.item];
  return minutes >= availableFrom && minutes < availableUntil;
}

export function gatherPointAt(state, regionId, x, y) {
  return state.regions[regionId].gather.find((point) =>
    point.x === x && point.y === y && isGatherable(point, state.minutes)
  ) ?? null;
}

export function gather(state, point) {
  point.taken = true;
  addItem(state.inventory, point.item, GATHER_QTY);
  spendEnergy(state.player, COST_GATHER);
  addStat(state, 'gathers');
}
