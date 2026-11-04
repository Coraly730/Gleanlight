// 結局條件、身世拼圖數量、結局對話的組合。
import { REGIONS } from '../data/regions.js';
import { SPIRITS } from '../data/spirits.js';
import { STORIES } from '../data/stories.js';
import { ENDING } from '../data/story.js';
import { RESTORE_MAX } from '../config.js';

// 有地圖的區域全部完全復甦。
export const allRestored = (state) =>
  Object.keys(REGIONS).every((id) => REGIONS[id].map.length === 0 || state.regions[id].restore >= RESTORE_MAX);

// 聽過幾塊身世拼圖（每位精靈標了 piece 的那段故事）。
export function piecesFound(state) {
  return Object.keys(STORIES).filter((spiritId) => {
    const index = STORIES[spiritId].findIndex((story) => story.piece);
    return index >= 0 && state.spirits[spiritId]?.storiesSeen.includes(index);
  }).length;
}

export const pieceCount = () => Object.values(STORIES).filter((list) => list.some((story) => story.piece)).length;

const ALL_SPEAKERS = '四位精靈';

function toPage({ speaker, text }) {
  if (speaker === 'all') return { speaker: ALL_SPEAKERS, color: '#f4f0cf', voice: null, text };
  if (!speaker) return { speaker: null, color: null, voice: null, text };
  const { name, color, voice } = SPIRITS[speaker];
  return { speaker: name, color, voice, text };
}

// full 為 true 時插入集齊拼圖的那段。
export function endingPages(full) {
  return [...ENDING.pages, ...(full ? ENDING.extra : []), ENDING.last].map(toPage);
}
