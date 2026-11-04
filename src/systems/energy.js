// 體力。大於 0 就能勞動，扣到 0 為止。
import { ENERGY_MAX, ENERGY_REGEN_MINUTES } from '../config.js';

export const canWork = (player) => player.energy > 0;

export function spendEnergy(player, cost) {
  player.energy = Math.max(0, player.energy - cost);
}

// 依時鐘跨過幾個間隔來加，體力維持整數，也不用多存一個累積值。
export function regenEnergy(player, fromMinutes, toMinutes) {
  const ticks = Math.floor(toMinutes / ENERGY_REGEN_MINUTES) - Math.floor(fromMinutes / ENERGY_REGEN_MINUTES);
  player.energy = Math.min(ENERGY_MAX, player.energy + ticks);
}

export function refillEnergy(player) {
  player.energy = ENERGY_MAX;
}
