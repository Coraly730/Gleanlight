// 光斑：白天沿著固定曲線在地圖上移動的陽光。位置只看時鐘，不存進存檔，時鐘暫停時光斑也停。
// 區域資料 blessing.night 為 true 時（月影谷）改成夜裡出現，時段是 BLESSING_NIGHT。
import { BLESSING, BLESSING_NIGHT } from '../config.js';
import { REGIONS } from '../data/regions.js';

// 回傳 [{ x, y, radius, strength }]，x、y 是格座標，strength 0–1 是早晚淡入淡出的強度。
export function patchesAt(regionId, minutes) {
  const region = REGIONS[regionId];
  const { count, radius, fade, periodX, periodY } = BLESSING;
  if (!region.blessing) return [];
  const { from, until } = region.blessing.night ? BLESSING_NIGHT : BLESSING;
  if (minutes < from || minutes >= until) return [];
  const strength = Math.min(1, (minutes - from) / fade, (until - minutes) / fade);
  const width = region.map[0].length;
  const height = region.map.length;
  return Array.from({ length: count }, (_, index) => {
    const phase = index * 2.1;
    return {
      x: (width - 1) / 2 + (width / 2 - 3) * Math.sin(2 * Math.PI * minutes / periodX + phase),
      y: (height - 1) / 2 + (height / 2 - 3) * Math.sin(2 * Math.PI * minutes / periodY + phase * 1.7),
      radius,
      strength
    };
  });
}

// 淡入淡出的頭尾不算，光斑要夠亮才給祝福。
export function blessedAt(regionId, minutes) {
  const patches = patchesAt(regionId, minutes).filter((patch) => patch.strength >= 0.5);
  return (x, y) => patches.some((patch) => Math.hypot(patch.x - x, patch.y - y) <= patch.radius);
}
