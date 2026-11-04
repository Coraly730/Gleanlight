// 成就判斷。條件的種類見 data/achievements.js。
import { RESTORE_MAX } from '../config.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { isCodexComplete } from './codex.js';
import { piecesFound } from './ending.js';

function statValue(state, key) {
  return key === 'crafted' ? state.craftedCount : state.stats[key] ?? 0;
}

function met(state, rule) {
  if (rule.stat) return statValue(state, rule.stat) >= rule.at;
  if (rule.restored) return state.regions[rule.restored]?.restore >= RESTORE_MAX;
  if (rule.affinity) {
    const values = Object.values(state.spirits).map((spirit) => spirit.affinity);
    return rule.affinity === 'all' ? values.every((value) => value >= rule.at) : values.some((value) => value >= rule.at);
  }
  if (rule.tools) return Object.values(state.tools).every((level) => level >= rule.tools);
  if (rule.discovered) return state.discovered.includes(rule.discovered);
  if (rule.pieces) return piecesFound(state) >= rule.pieces;
  if (rule.codex) return isCodexComplete(state);
  if (rule.ending) return state.endingSeen;
  if (rule.day) return state.day >= rule.day;
  return false;
}

// 回傳這次新達成的成就。
export function checkAchievements(state) {
  const unlocked = [];
  for (const achievement of ACHIEVEMENTS) {
    if (state.achievements.includes(achievement.id) || !met(state, achievement)) continue;
    state.achievements.push(achievement.id);
    unlocked.push(achievement);
  }
  return unlocked;
}
