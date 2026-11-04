// 工作台配方與生長裝置。
import { RECIPES } from '../data/recipes.js';
import { addItem } from './items.js';

export const knownRecipes = (state) => state.unlockedRecipes.map((id) => ({ id, ...RECIPES[id] }));

// 工具升級只能做一次，已經到這個等級的配方會留在清單上標成完成。
export const isCompleted = (state, recipe) =>
  recipe.kind === 'tool' && state.tools[recipe.tool] >= recipe.level;

export function hasMaterials(state, recipe) {
  return Object.entries(recipe.materials).every(([id, qty]) => (state.inventory[id] ?? 0) >= qty);
}

export function craft(state, recipe) {
  if (isCompleted(state, recipe) || !hasMaterials(state, recipe)) return false;
  for (const [id, qty] of Object.entries(recipe.materials)) state.inventory[id] -= qty;
  if (recipe.kind === 'tool') state.tools[recipe.tool] = recipe.level;
  else addItem(state.inventory, recipe.id, 1);
  state.craftedCount += 1;
  return true;
}

export function deviceAt(devices, x, y) {
  return devices.find((device) => device.x === x && device.y === y) ?? null;
}

export function placeDevice(state, devices, type, x, y) {
  devices.push({ type, x, y });
  state.inventory[type] -= 1;
}

export function pickUpDevice(state, devices, device) {
  devices.splice(devices.indexOf(device), 1);
  addItem(state.inventory, device.type, 1);
}

// 周圍 3×3 有同元素裝置時，元素條件成立。
export function deviceCovers(devices, x, y, element) {
  return devices.some((device) =>
    RECIPES[device.type].element === element
    && Math.abs(device.x - x) <= 1 && Math.abs(device.y - y) <= 1
  );
}
