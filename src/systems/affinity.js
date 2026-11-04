// 好感度、送禮與小故事。
import {
  AFFINITY_GIFT, AFFINITY_GIFT_LIKED, AFFINITY_MAX, AFFINITY_TALK, STORY_THRESHOLDS
} from '../config.js';
import { SPIRITS } from '../data/spirits.js';
import { STORIES } from '../data/stories.js';
import { itemName } from './items.js';
import { addStat } from './stats.js';

export function addAffinity(state, spiritId, amount) {
  const spirit = state.spirits[spiritId];
  spirit.affinity = Math.min(AFFINITY_MAX, spirit.affinity + amount);
}

export function greetToday(state, spiritId) {
  const spirit = state.spirits[spiritId];
  if (spirit.talkedToday) return;
  spirit.talkedToday = true;
  addAffinity(state, spiritId, AFFINITY_TALK);
}

// 回傳尚未看過、好感度已達門檻的第一段故事的編號，沒有時回傳 -1。
export function nextStoryIndex(state, spiritId) {
  const { affinity, storiesSeen } = state.spirits[spiritId];
  return STORY_THRESHOLDS.findIndex((threshold, index) =>
    affinity >= threshold && !storiesSeen.includes(index) && STORIES[spiritId]?.[index]
  );
}

export function tellStory(state, spiritId) {
  const index = nextStoryIndex(state, spiritId);
  state.spirits[spiritId].storiesSeen.push(index);
  return STORIES[spiritId][index];
}

// 每天一次。回傳精靈的台詞和結果訊息。
export function giveGift(state, spiritId, itemId) {
  const data = SPIRITS[spiritId];
  const liked = data.likes.includes(itemId);
  state.inventory[itemId] -= 1;
  const spirit = state.spirits[spiritId];
  spirit.giftedToday = true;
  addStat(state, 'gifts');
  if (liked && !spirit.likesFound.includes(itemId)) spirit.likesFound.push(itemId);
  const amount = liked ? AFFINITY_GIFT_LIKED : AFFINITY_GIFT;
  addAffinity(state, spiritId, amount);
  return {
    line: liked ? data.giftLiked : data.giftPlain,
    message: `送出${itemName(itemId)}，好感度 +${amount}`
  };
}

// 好感度到門檻時精靈教的配方。回傳這次新學會的 [{ spiritId, recipe }]。
export function unlockAffinityRecipes(state) {
  const learned = [];
  for (const [spiritId, data] of Object.entries(SPIRITS)) {
    for (const { at, recipe } of data.affinityRecipes ?? []) {
      if (state.spirits[spiritId].affinity >= at && !state.unlockedRecipes.includes(recipe)) {
        state.unlockedRecipes.push(recipe);
        learned.push({ spiritId, recipe });
      }
    }
  }
  return learned;
}

export function resetDailySpirits(state) {
  for (const spirit of Object.values(state.spirits)) {
    spirit.talkedToday = false;
    spirit.giftedToday = false;
  }
}
