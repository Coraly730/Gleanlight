// 素材資料。availableFrom、availableUntil 是採集點只在這段時間出現（分鐘）。
export const MATERIALS = {
  twig: { name: '枯枝', color: '#a8875c', desc: '森林枯萎時落下的細枝，採集點撿得到。' },
  stone: { name: '石子', color: '#9fb0aa', desc: '圓圓的小石子，採集點撿得到，常用來製作工具。' },
  dew: {
    name: '露水',
    color: '#bdeeff',
    desc: '清晨凝結的水珠，只有 06:00–09:00 採得到。',
    availableFrom: 360,
    availableUntil: 540
  },
  moss: { name: '苔絨', color: '#9cbf7a', desc: '苔心菇收成時留下的柔軟苔絨，偶爾也會出現在苔根丘的採集點。' },
  lightsilk: { name: '光絲', color: '#f2e2a0', desc: '向日蓮收成時留下的發光細絲，偶爾也會出現在採集點。' },
  moondust: {
    name: '月塵',
    color: '#cbbcf2',
    desc: '月光落地後留下的細粉，月影谷的採集點只在 18:00 以後出現，銀月莓收成時也會抖落。',
    availableFrom: 1080
  }
};
