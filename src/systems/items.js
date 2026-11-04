// 物品 id 的查詢：名稱、顏色、種類、背包排序。種子的 id 是 seed_<作物 id>，工具的 id 就是工具名。
import { CROP_STAGE_MINUTES } from '../config.js';
import { CROPS } from '../data/crops.js';
import { MATERIALS } from '../data/materials.js';
import { RECIPES } from '../data/recipes.js';
import { ELEMENT_COLORS } from '../data/regions.js';
import { TOOLS } from '../data/tools.js';

const SEED_PREFIX = 'seed_';

// 種子 id 對應的作物 id，不是種子時回傳 null。
export function cropOfSeed(id) {
  if (!id?.startsWith(SEED_PREFIX)) return null;
  const cropId = id.slice(SEED_PREFIX.length);
  return CROPS[cropId] ? cropId : null;
}

export const isTool = (id) => id in TOOLS;
export const isSeed = (id) => cropOfSeed(id) !== null;
export const isGiftable = (id) => id in CROPS || id in MATERIALS;
export const isDevice = (id) => RECIPES[id]?.kind === 'device';

export function itemName(id) {
  const cropId = cropOfSeed(id);
  if (cropId) return `${CROPS[cropId].name}種子`;
  return (TOOLS[id] ?? CROPS[id] ?? MATERIALS[id] ?? RECIPES[id])?.name ?? id;
}

export function itemDescription(id, state) {
  if (isTool(id)) return TOOLS[id].desc[state.tools[id]];
  const cropId = cropOfSeed(id);
  if (cropId) {
    const hours = CROPS[cropId].days * CROP_STAGE_MINUTES / 60;
    return `${CROPS[cropId].name}的種子。土地有水時會隨時間長大，睡覺的時間也算，累積 ${hours} 小時就能收成。`;
  }
  return CROPS[id]?.desc ?? MATERIALS[id]?.desc ?? RECIPES[id]?.note ?? '';
}

export function itemColor(id) {
  if (isTool(id)) return TOOLS[id].color;
  if (isDevice(id)) return ELEMENT_COLORS[RECIPES[id].element];
  const cropId = cropOfSeed(id);
  return (cropId ? CROPS[cropId] : CROPS[id] ?? MATERIALS[id]).color;
}

export function ownedItems(inventory, test = () => true) {
  return Object.keys(inventory).filter((id) => inventory[id] > 0 && test(id));
}

export function addItem(inventory, id, qty) {
  inventory[id] = (inventory[id] ?? 0) + qty;
}

// 新物品進背包時依種類排在前面：工具、種子、作物、素材、裝置。
const BAG_ORDER = [
  ...Object.keys(TOOLS),
  ...Object.keys(CROPS).map((cropId) => SEED_PREFIX + cropId),
  ...Object.keys(CROPS),
  ...Object.keys(MATERIALS),
  ...Object.keys(RECIPES).filter(isDevice)
];

const isOwned = (state, id) => (isTool(id) ? state.tools[id] > 0 : state.inventory[id] > 0);

// 背包每格放一個物品 id，位置由玩家自由擺放。用完的物品空出格子，新拿到的放進第一個空格。
export function syncBag(state) {
  const { bag } = state;
  bag.forEach((id, index) => {
    if (id && !isOwned(state, id)) bag[index] = null;
  });
  for (const id of BAG_ORDER) {
    if (!isOwned(state, id) || bag.includes(id)) continue;
    const empty = bag.indexOf(null);
    if (empty < 0) return;
    bag[empty] = id;
  }
}
