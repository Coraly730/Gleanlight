// 圖鑑：作物、素材、裝置與工具、精靈、小故事、成就。每一項是
// { key, name, known, color, lines, pages? }，pages 是可以重看的對話頁。
import { AFFINITY_MAX, STORY_THRESHOLDS } from '../config.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { CROPS } from '../data/crops.js';
import { MATERIALS } from '../data/materials.js';
import { RECIPES } from '../data/recipes.js';
import { ELEMENT_COLORS, ELEMENT_NAMES } from '../data/regions.js';
import { SPIRITS } from '../data/spirits.js';
import { STORIES } from '../data/stories.js';
import { TOOLS } from '../data/tools.js';
import { endingPages, pieceCount, piecesFound } from './ending.js';
import { itemName } from './items.js';

const UNKNOWN = '？？？';

function cropEntries(state) {
  return Object.entries(CROPS).map(([id, crop]) => {
    const known = state.discovered.includes(id);
    const lines = [`${ELEMENT_NAMES[crop.element]}作物・生長 ${crop.days} 天`];
    if (!known) return { key: id, name: UNKNOWN, known, color: crop.color, lines: [...lines, '收成過就會登錄。'] };
    if (crop.byproduct) lines.push(`收成時另外得到${itemName(crop.byproduct.item)} ×${crop.byproduct.qty}`);
    if (crop.waterside) lines.push('只能種在旁邊有水的格子。');
    if (crop.element === 'moon') lines.push('要在 18:00 以後澆水才算數。');
    lines.push(crop.desc);
    return { key: id, name: crop.name, known, color: crop.color, lines };
  });
}

function materialEntries(state) {
  return Object.entries(MATERIALS).map(([id, material]) => {
    const known = state.discovered.includes(id);
    return {
      key: id,
      name: known ? material.name : UNKNOWN,
      known,
      color: material.color,
      lines: known ? [material.desc] : ['拿到過就會登錄。']
    };
  });
}

function gearEntries(state) {
  const tools = Object.entries(TOOLS).flatMap(([id, tool]) =>
    Object.keys(tool.desc).map(Number).map((level) => {
      const known = state.tools[id] >= level;
      return {
        key: `${id}${level}`,
        name: known ? `${tool.name} Lv${level}` : `${tool.name} Lv${level}（未升級）`,
        known,
        color: tool.color,
        lines: [tool.desc[level]]
      };
    })
  );
  const devices = Object.entries(RECIPES).filter(([, recipe]) => recipe.kind === 'device').map(([id, recipe]) => {
    const known = state.discovered.includes(id);
    const materials = Object.entries(recipe.materials).map(([item, qty]) => `${itemName(item)} ×${qty}`).join('、');
    return {
      key: id,
      name: known ? recipe.name : UNKNOWN,
      known,
      color: ELEMENT_COLORS[recipe.element],
      lines: known ? [recipe.note, `材料：${materials}`] : [`${ELEMENT_NAMES[recipe.element]}的生長裝置，做過就會登錄。`]
    };
  });
  return [...tools, ...devices];
}

function spiritEntries(state) {
  return Object.entries(SPIRITS).map(([id, data]) => {
    const spirit = state.spirits[id];
    if (!spirit.met) return { key: id, name: UNKNOWN, known: false, color: data.color, lines: ['還沒見過面。'] };
    const likes = data.likes.map((item) => (spirit.likesFound?.includes(item) ? itemName(item) : UNKNOWN)).join('、');
    return {
      key: id,
      name: data.name,
      known: true,
      color: data.color,
      lines: [
        data.profile,
        `喜歡的東西：${likes}（送過才知道）`,
        `好感度 ${spirit.affinity}/${AFFINITY_MAX}・小故事 ${spirit.storiesSeen.length}/${STORIES[id]?.length ?? 0}`
      ]
    };
  });
}

function storyEntries(state) {
  const entries = Object.entries(STORIES).flatMap(([spiritId, stories]) => {
    const { name, color, voice } = SPIRITS[spiritId];
    return stories.map((story, index) => {
      const known = state.spirits[spiritId].storiesSeen.includes(index);
      const piece = story.piece ? '・身世拼圖' : '';
      if (!known) {
        return {
          key: `${spiritId}${index}`,
          name: `${name}的故事 ${index + 1}`,
          known,
          color,
          lines: [`${name}的好感度到 ${STORY_THRESHOLDS[index]} 時會說${piece ? '，這是一塊身世拼圖' : ''}。`]
        };
      }
      return {
        key: `${spiritId}${index}`,
        name: story.title,
        known,
        color,
        piece: Boolean(story.piece),
        lines: [`${name}的第 ${index + 1} 段故事${piece}。`, '按空白鍵重看。'],
        pages: story.pages.map((text) => ({ speaker: name, color, voice, text }))
      };
    });
  });
  const seen = state.endingSeen;
  const full = seen && piecesFound(state) >= pieceCount();
  entries.push({
    key: 'ending',
    name: seen ? '結局・歡迎回家' : UNKNOWN,
    known: seen,
    color: '#f4f0cf',
    lines: seen ? ['四區全部復甦後的那個早上。', '按空白鍵重看。'] : ['四區全部復甦後就會看到。'],
    pages: seen ? endingPages(false) : null
  });
  entries.push({
    key: 'endingFull',
    name: full ? '結局・拼起來的過去' : UNKNOWN,
    known: full,
    color: '#f4f0cf',
    lines: full ? ['集齊四塊身世拼圖後的完整結局。', '按空白鍵重看。'] : [`看過結局，並聽完 ${pieceCount()} 塊身世拼圖後解鎖。`],
    pages: full ? endingPages(true) : null
  });
  return entries;
}

function achievementEntries(state) {
  return ACHIEVEMENTS.map((achievement) => {
    const known = state.achievements.includes(achievement.id);
    return { key: achievement.id, name: achievement.name, known, color: '#e6cf85', lines: [achievement.desc] };
  });
}

export const CODEX_TABS = [
  { id: 'crops', name: '作物', entries: cropEntries },
  { id: 'materials', name: '素材', entries: materialEntries },
  { id: 'gear', name: '裝置與工具', entries: gearEntries },
  { id: 'spirits', name: '精靈', entries: spiritEntries },
  { id: 'stories', name: '小故事', entries: storyEntries },
  { id: 'achievements', name: '成就', entries: achievementEntries }
];

// 「森林圖鑑」成就看的範圍：作物、素材、裝置與工具、精靈。
const COLLECTION_TABS = ['crops', 'materials', 'gear', 'spirits'];

export function isCodexComplete(state) {
  return CODEX_TABS.filter((tab) => COLLECTION_TABS.includes(tab.id))
    .every((tab) => tab.entries(state).every((entry) => entry.known));
}
