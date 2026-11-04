// 作物資料。種子的物品 id 是 seed_<作物 id>，作物本身的物品 id 就是作物 id。
// waterside 為 true 的作物只能種在旁邊（含斜角）有水的格子。
// 月光作物（element: 'moon'）要在 18:00 以後澆水才算數；glow 為 true 的作物成熟後在夜裡發光。
export const CROPS = {
  dawnwheat: { name: '晨光麥', element: 'sun', days: 2, byproduct: null, color: '#cdb978', desc: '帶著晨光香氣的麥子，長得最快。' },
  goldtomato: { name: '金鈴番茄', element: 'sun', days: 3, byproduct: null, color: '#cf8a5c', desc: '搖起來會輕輕作響的番茄，露米的最愛之一。' },
  sunlotus: {
    name: '向日蓮',
    element: 'sun',
    days: 4,
    byproduct: { item: 'lightsilk', qty: 1 },
    color: '#d9a7a0',
    desc: '總是面向太陽的蓮花，收成時會留下光絲。'
  },
  dewbean: { name: '露珠豆', element: 'water', days: 2, byproduct: null, color: '#8fd3e8', desc: '豆莢裡裝著一顆顆露珠，咬下去很清涼。' },
  ripplemelon: {
    name: '漣漪瓜',
    element: 'water',
    days: 3,
    byproduct: { item: 'dew', qty: 1 },
    color: '#6fb7c9',
    desc: '瓜皮上有一圈圈漣漪的花紋，收成時會滴下露水。'
  },
  mistalgae: {
    name: '青霧藻',
    element: 'water',
    days: 4,
    byproduct: null,
    color: '#7fcfb0',
    waterside: true,
    desc: '在水邊才長得出來的藻，摸起來像一團霧。'
  },
  mossshroom: {
    name: '苔心菇',
    element: 'earth',
    days: 2,
    byproduct: { item: 'moss', qty: 1 },
    color: '#b9a57a',
    desc: '菇傘下長著柔軟的苔絨，收成時可以順便收下。'
  },
  stonetuber: {
    name: '石根薯',
    element: 'earth',
    days: 3,
    byproduct: { item: 'stone', qty: 1 },
    color: '#a08c6a',
    desc: '根部會抱著小石子一起長大的薯，挖起來會帶出石子。'
  },
  ancientsapling: {
    name: '古木苗',
    element: 'earth',
    days: 5,
    byproduct: { item: 'twig', qty: 2 },
    color: '#8fae6b',
    desc: '據說是很老很老的樹留下的苗，長得慢，修剪時會掉下枯枝。'
  },
  nightbell: { name: '夜鈴花', element: 'moon', days: 2, byproduct: null, color: '#a99be0', desc: '入夜後才張開的小花，風吹過時像很遠的鈴聲。' },
  silverberry: {
    name: '銀月莓',
    element: 'moon',
    days: 3,
    byproduct: { item: 'moondust', qty: 1 },
    color: '#c9cde8',
    desc: '表皮像鍍了一層月光的莓果，收成時會抖落月塵。'
  },
  starlamp: {
    name: '星燈果',
    element: 'moon',
    days: 5,
    byproduct: null,
    color: '#f0dc8c',
    glow: true,
    desc: '成熟後會自己發光的果實，夜裡能照亮周圍的地面。'
  }
};
