// 開新遊戲時的教學：state.tutorial 是目前的步驟編號，完成或跳過後為 null。舊存檔沒有教學。
import { TUTORIAL } from '../data/story.js';

const anyTile = (state, test) =>
  Object.values(state.regions).some((region) => Object.values(region.tiles).some(test));

const CHECKS = {
  met: (state) => state.spirits.lumi.met,
  tilled: (state) => anyTile(state, () => true),
  sown: (state) => state.stats.harvests > 0 || anyTile(state, (tile) => tile.crop),
  watered: (state) => state.stats.harvests > 0 || anyTile(state, (tile) => tile.crop && tile.watered),
  harvested: (state) => state.stats.harvests > 0
};

export const tutorialStep = (state) => (state.tutorial === null || state.tutorial === undefined ? null : TUTORIAL[state.tutorial]);

// 一次可以跳過好幾步（例如先播種才回來看教學）。回傳 'step'（前進一步）、'done'（全部完成）或 null。
export function advanceTutorial(state) {
  let moved = false;
  while (tutorialStep(state) && CHECKS[tutorialStep(state).check](state)) {
    state.tutorial += 1;
    moved = true;
  }
  if (state.tutorial !== null && state.tutorial >= TUTORIAL.length) {
    state.tutorial = null;
    return 'done';
  }
  return moved ? 'step' : null;
}

export function skipTutorial(state) {
  state.tutorial = null;
}
