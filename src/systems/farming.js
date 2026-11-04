// 土地狀態、播種、澆水、生長。
// 枯萎的土地不存進 tiles，狀態依序為 tilled → seeded → growing → ready，收成後回到 tilled。
// 作物在「有澆水、元素條件成立」時隨遊戲時間生長，growth 是累積的分鐘；隔天早上土地變乾。
// 月光作物只認 18:00 以後澆的水（wateredAtNight），而且當晚澆過的地睡覺時不會變乾，撐到隔天晚上。
import {
  BLESSING, COST_SEED, COST_WATER, CROP_STAGE_MINUTES, HARVEST_CROP_QTY, HARVEST_SEED_QTY,
  NIGHT_START_MIN
} from '../config.js';
import { CROPS } from '../data/crops.js';
import { REGIONS } from '../data/regions.js';
import { deviceCovers } from './crafting.js';
import { spendEnergy } from './energy.js';
import { addItem } from './items.js';
import { addStat } from './stats.js';

const seedId = (cropId) => `seed_${cropId}`;

export const tileKey = (x, y) => `${x},${y}`;

export const cropTotalMinutes = (cropId) => CROPS[cropId].days * CROP_STAGE_MINUTES;

export const cropProgress = (tile) => Math.min(1, tile.growth / cropTotalMinutes(tile.crop));

export const isMoonCrop = (tile) => Boolean(tile?.crop) && CROPS[tile.crop].element === 'moon';

// 月光作物白天澆水不算數，給互動提示用。
export const needsNightWater = (state, tile) =>
  isMoonCrop(tile) && tile.state !== 'ready' && state.minutes < NIGHT_START_MIN;

// 這格現在澆水算不算新的一次：沒澆過；或月光作物今晚還沒澆過（白天的水、前一晚留下的水都不算）。
function needsWater(state, tile, night) {
  if (!tile.watered) return true;
  return isMoonCrop(tile) && night && (!tile.wateredAtNight || tile.wateredDay !== state.day);
}

// 一次可以鋤好幾格，體力只算一次 cost。cells 要先確認是可以鋤的土地。回傳鋤了幾格。
export function hoe(state, region, cells, cost) {
  const fresh = cells.filter(({ x, y }) => !region.tiles[tileKey(x, y)]);
  for (const { x, y } of fresh) {
    const key = tileKey(x, y);
    region.tiles[key] = {
      state: 'tilled', crop: null, growth: 0, watered: false, wateredAtNight: false, blessed: false,
      wasWithered: true, purified: region.purifiedGround.includes(key)
    };
  }
  if (fresh.length > 0) spendEnergy(state.player, cost);
  return fresh.length;
}

// 沒種東西的地可以復原成草地，不耗體力。
// 淨化紀錄留在 purifiedGround，否則復原再鋤一次又能加一次復甦度。
export function restoreSoil(region, x, y) {
  const key = tileKey(x, y);
  const { purified } = region.tiles[key];
  if (purified && !region.purifiedGround.includes(key)) region.purifiedGround.push(key);
  delete region.tiles[key];
}

// 一次可以澆好幾格，體力只算一次。isBlessed(x, y) 判斷那格是否在光斑裡。
// 已經澆過的格子，光斑經過時可以再澆一次拿祝福，早上照常澆水不會吃虧。
// 沒有可以澆的格子時回傳 null，否則回傳這次得到祝福的格數。
export function water(state, tiles, cells, isBlessed) {
  const night = state.minutes >= NIGHT_START_MIN;
  const targets = cells
    .map(({ x, y }) => ({ x, y, tile: tiles[tileKey(x, y)] }))
    .filter(({ x, y, tile }) => tile && tile.state !== 'ready' && !needsNightWater(state, tile)
      && (needsWater(state, tile, night) || (!tile.blessed && isBlessed(x, y))));
  if (targets.length === 0) return null;
  let blessed = 0;
  for (const { x, y, tile } of targets) {
    if (needsWater(state, tile, night)) {
      tile.wateredAtNight = night;
      tile.wateredDay = state.day;
      if (night && isMoonCrop(tile)) addStat(state, 'moonWaters');
    }
    tile.watered = true;
    if (!tile.blessed && isBlessed(x, y)) {
      tile.blessed = true;
      blessed += 1;
    }
  }
  spendEnergy(state.player, COST_WATER);
  return blessed;
}

export function sow(state, tile, cropId) {
  if (tile.state !== 'tilled') return false;
  tile.state = 'seeded';
  tile.crop = cropId;
  tile.growth = 0;
  state.inventory[seedId(cropId)] -= 1;
  spendEnergy(state.player, COST_SEED);
  return true;
}

// 回傳 { cropId, bonus }，bonus 是祝福多給的作物數。
export function harvest(state, tile) {
  const cropId = tile.crop;
  const { inventory } = state;
  const { byproduct } = CROPS[cropId];
  const bonus = tile.blessed ? BLESSING.harvestBonus : 0;
  addItem(inventory, cropId, HARVEST_CROP_QTY + bonus);
  addItem(inventory, seedId(cropId), HARVEST_SEED_QTY);
  if (byproduct) addItem(inventory, byproduct.item, byproduct.qty);
  addStat(state, 'harvests');
  if (bonus > 0) addStat(state, 'blessedHarvests');
  tile.state = 'tilled';
  tile.crop = null;
  tile.growth = 0;
  tile.blessed = false;
  return { cropId, bonus };
}

function elementMet(regionId, devices, key, crop) {
  if (REGIONS[regionId].element === crop.element) return true;
  const [x, y] = key.split(',').map(Number);
  return deviceCovers(devices, x, y, crop.element);
}

export function growCrops(state, minutes) {
  for (const [regionId, region] of Object.entries(state.regions)) {
    for (const [key, tile] of Object.entries(region.tiles)) {
      if (!tile.crop || tile.state === 'ready' || !tile.watered) continue;
      if (isMoonCrop(tile) && !tile.wateredAtNight) continue;
      if (!elementMet(regionId, region.devices, key, CROPS[tile.crop])) continue;
      tile.growth += minutes;
      tile.state = tile.growth >= cropTotalMinutes(tile.crop) ? 'ready' : 'growing';
    }
  }
}

// 睡覺時土地變乾，隔天要再澆。當晚澆過水的月光作物留著水，撐到隔天晚上。要在日期加一之前呼叫。
export function dryFields(state) {
  for (const region of Object.values(state.regions)) {
    for (const tile of Object.values(region.tiles)) {
      if (isMoonCrop(tile) && tile.wateredAtNight && tile.wateredDay === state.day) continue;
      tile.watered = false;
      tile.wateredAtNight = false;
    }
  }
}
