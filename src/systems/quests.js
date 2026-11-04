// 精靈委託、每日小願望，以及對話內容的組合。
import { AFFINITY_QUEST, AFFINITY_WISH, QUEST_RESTORE } from '../config.js';
import { CROPS } from '../data/crops.js';
import { QUESTS } from '../data/quests.js';
import { RECIPES } from '../data/recipes.js';
import { SPIRITS } from '../data/spirits.js';
import { addAffinity, greetToday, nextStoryIndex, tellStory } from './affinity.js';
import { addItem, itemName } from './items.js';
import { dayRandom } from './random.js';
import { addRestore } from './restore.js';
import { addStat } from './stats.js';

const cropsOfElement = (element) => Object.keys(CROPS).filter((id) => CROPS[id].element === element);

function needHave(state, need) {
  if (need.crafted) return state.craftedCount;
  if (need.element) {
    return cropsOfElement(need.element).reduce((sum, id) => sum + (state.inventory[id] ?? 0), 0);
  }
  return state.inventory[need.item] ?? 0;
}

// 開放型委託從排在前面、長得比較快的作物開始收，留下比較貴重的。
function consumeNeed(state, need) {
  if (need.crafted) return;
  let left = need.qty;
  for (const id of need.element ? cropsOfElement(need.element) : [need.item]) {
    const used = Math.min(left, state.inventory[id] ?? 0);
    if (used > 0) state.inventory[id] -= used;
    left -= used;
  }
}

function needProgress(state, need) {
  return { label: need.label ?? itemName(need.item), have: Math.min(needHave(state, need), need.qty), need: need.qty };
}

const needMet = (state, need) => needHave(state, need) >= need.qty;

function giveRewards(state, items = {}) {
  for (const [id, qty] of Object.entries(items)) addItem(state.inventory, id, qty);
  return Object.entries(items).map(([id, qty]) => `${itemName(id)} ×${qty}`);
}

// 目前進行中的委託。今天剛交付過，或全部完成時回傳 null。
export function activeQuest(state, spiritId) {
  const spirit = state.spirits[spiritId];
  if (state.day < spirit.questReadyDay) return null;
  return QUESTS[spiritId]?.[spirit.questIndex] ?? null;
}

export const isQuestWaiting = (state, spiritId) =>
  !activeQuest(state, spiritId) && state.spirits[spiritId].questIndex < QUESTS[spiritId].length;

export const questProgress = (state, quest) => quest.needs.map((need) => needProgress(state, need));

export const canDeliver = (state, quest) => quest.needs.every((need) => needMet(state, need));

function deliver(state, spiritId, quest) {
  const spirit = state.spirits[spiritId];
  quest.needs.forEach((need) => consumeNeed(state, need));
  const parts = giveRewards(state, quest.rewards.items);
  state.unlockedRecipes.push(...(quest.rewards.recipes ?? []));
  parts.push(...(quest.rewards.recipes ?? []).map((id) => `配方：${RECIPES[id].name}`));
  addAffinity(state, spiritId, AFFINITY_QUEST);
  const newSpots = addRestore(state, SPIRITS[spiritId].region, QUEST_RESTORE);
  spirit.questIndex += 1;
  spirit.questReadyDay = state.day + 1;
  parts.push(`復甦度 +${QUEST_RESTORE}%`);
  if (newSpots > 0) parts.push('新的採集點');
  return `得到 ${parts.join('、')}`;
}

// 每天早上替每位精靈抽一個小願望，只從已經做得到的項目裡抽。
export function rollWishes(state) {
  Object.keys(SPIRITS).forEach((spiritId, index) => {
    const spirit = state.spirits[spiritId];
    const wishes = SPIRITS[spiritId].wishes ?? [];
    const options = wishes.map((_, i) => i).filter((i) => wishes[i].minQuest <= spirit.questIndex);
    spirit.wish = options.length > 0 ? options[Math.floor(dayRandom(state.day, 500 + index) * options.length)] : null;
    spirit.wishDone = false;
    spirit.wishRevealed = false;
  });
}

// 今天還沒實現的願望，沒有時回傳 null。
export function activeWish(state, spiritId) {
  const spirit = state.spirits[spiritId];
  if (spirit.wish === null || spirit.wishDone) return null;
  return SPIRITS[spiritId].wishes[spirit.wish];
}

export const wishProgress = (state, wish) => needProgress(state, wish.need);

// 願望要先聽精靈說過才知道內容，也才能實現；舊存檔沒有這個欄位，當成還沒聽過。
export const isWishRevealed = (state, spiritId) => Boolean(state.spirits[spiritId].wishRevealed);

function fulfilWish(state, spiritId, wish) {
  consumeNeed(state, wish.need);
  const parts = giveRewards(state, wish.rewards);
  addAffinity(state, spiritId, AFFINITY_WISH);
  state.spirits[spiritId].wishDone = true;
  addStat(state, 'wishes');
  return `小願望實現了：好感度 +${AFFINITY_WISH}${parts.length ? `、${parts.join('、')}` : ''}`;
}

// 精靈頭上要不要提示：有委託可交付、今天的願望還沒聽、願望可實現，或有新故事。
export function hasNews(state, spiritId) {
  const quest = activeQuest(state, spiritId);
  const wish = activeWish(state, spiritId);
  const revealed = isWishRevealed(state, spiritId);
  return Boolean(quest && canDeliver(state, quest))
    || Boolean(wish && (!revealed || needMet(state, wish.need)))
    || nextStoryIndex(state, spiritId) >= 0;
}

function dailyLines(state, spiritId) {
  const data = SPIRITS[spiritId];
  if (isQuestWaiting(state, spiritId)) return data.waiting;
  return [data.talks[state.day % data.talks.length]];
}

function progressLine(state, quest) {
  const rows = questProgress(state, quest).map((row) => `${row.label} ${row.have}/${row.need}`);
  return `委託進度：${rows.join('、')}`;
}

// 依序：初次見面 > 交付委託 > 實現願望 > 小故事 > 委託提醒 > 日常閒聊，最後補上今天的願望。
// 願望當天第一次說出來時只是告知，下一次對話才會實現。
export function talkTo(state, spiritId) {
  const data = SPIRITS[spiritId];
  const spirit = state.spirits[spiritId];
  const dialog = { speaker: data.name, color: data.color, voice: data.voice, pages: [], after: null };
  const results = [];
  let delivered = false;
  greetToday(state, spiritId);

  if (!spirit.met) {
    spirit.met = true;
    dialog.pages.push(...data.greeting);
    const gifts = giveRewards(state, data.firstGift);
    if (gifts.length > 0) results.push(`得到 ${gifts.join('、')}`);
  }
  const quest = activeQuest(state, spiritId);
  if (quest && canDeliver(state, quest)) {
    dialog.pages.push(...quest.done);
    results.push(deliver(state, spiritId, quest));
    delivered = true;
  }
  const wish = activeWish(state, spiritId);
  if (wish && isWishRevealed(state, spiritId) && needMet(state, wish.need)) {
    dialog.pages.push(data.wishThanks);
    results.push(fulfilWish(state, spiritId, wish));
    delivered = true;
  }
  if (!delivered) {
    const nextQuest = activeQuest(state, spiritId);
    if (nextStoryIndex(state, spiritId) >= 0) dialog.pages.push(...tellStory(state, spiritId).pages);
    else if (nextQuest) dialog.pages.push(...nextQuest.ask, progressLine(state, nextQuest));
    else dialog.pages.push(...dailyLines(state, spiritId));
  }
  const wishLeft = activeWish(state, spiritId);
  if (wishLeft) {
    const row = wishProgress(state, wishLeft);
    const ready = row.have >= row.need ? '，再來找我就好' : '';
    dialog.pages.push(`${wishLeft.line}（今天的小願望：${row.label} ${row.have}/${row.need}${ready}）`);
    spirit.wishRevealed = true;
  }
  dialog.after = results.join('；') || null;
  return dialog;
}
