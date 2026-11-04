// 配方資料。kind 為 tool 時升級 tool 到 level；kind 為 device 時物品 id 就是配方 id。
// 配方來源寫在委託的 rewards.recipes 或精靈的 affinityRecipes。
export const RECIPES = {
  can2: { name: '澆水壺 Lv2', kind: 'tool', tool: 'can', level: 2, note: '一次澆橫排 3 格', materials: { stone: 5, dew: 3 } },
  can3: {
    name: '澆水壺 Lv3',
    kind: 'tool',
    tool: 'can',
    level: 3,
    note: '一次澆 3×3 九格',
    materials: { stone: 8, dew: 5, lightsilk: 2 }
  },
  hoe2: { name: '鋤頭 Lv2', kind: 'tool', tool: 'hoe', level: 2, note: '每次鋤地體力 4 → 2', materials: { twig: 6, stone: 4 } },
  hoe3: {
    name: '鋤頭 Lv3',
    kind: 'tool',
    tool: 'hoe',
    level: 3,
    note: '一次鋤橫排 3 格，總共耗體力 4',
    materials: { twig: 10, stone: 6, moss: 2 }
  },
  sunlens: {
    name: '聚光鏡',
    kind: 'device',
    element: 'sun',
    note: '周圍 3×3 的作物視為陽光條件成立',
    materials: { lightsilk: 2, stone: 3 }
  },
  waterpump: {
    name: '集水器',
    kind: 'device',
    element: 'water',
    note: '周圍 3×3 的作物視為水條件成立',
    materials: { twig: 4, dew: 2 }
  },
  soilpot: {
    name: '沃土壺',
    kind: 'device',
    element: 'earth',
    note: '周圍 3×3 的作物視為土條件成立',
    materials: { moss: 2, stone: 2 }
  },
  moonlamp: {
    name: '月光燈',
    kind: 'device',
    element: 'moon',
    note: '周圍 3×3 的作物視為月光條件成立（仍要在夜裡澆水）',
    materials: { moondust: 2, twig: 2 }
  }
};
