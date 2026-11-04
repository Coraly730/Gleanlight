// 依天數和用途產生 0–1 的固定亂數：同一天讀檔重來，採集點和願望不會變。
export function dayRandom(day, salt) {
  const value = Math.sin(day * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
}
