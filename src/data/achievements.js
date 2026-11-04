// 成就只是紀錄，沒有獎品。條件每項擇一，判斷寫在 systems/achievements.js：
// stat：state.stats 的累計值到 at；restored：該區復甦 100%；affinity：any 任一位、all 全部到 at；
// tools：兩樣工具都到 at 級；discovered：拿過這個物品；pieces：身世拼圖幾塊；codex：圖鑑全開；ending：看過結局；day：第幾天。
export const ACHIEVEMENTS = [
  { id: 'firstHarvest', name: '第一份收成', desc: '第一次收成作物。', stat: 'harvests', at: 1 },
  { id: 'harvest50', name: '豐收的手', desc: '累計收成 50 次。', stat: 'harvests', at: 50 },
  { id: 'harvest200', name: '森林的糧倉', desc: '累計收成 200 次。', stat: 'harvests', at: 200 },
  { id: 'blessed1', name: '被光選中', desc: '收成一株受過祝福的作物。', stat: 'blessedHarvests', at: 1 },
  { id: 'blessed30', name: '追光的人', desc: '收成 30 株受過祝福的作物。', stat: 'blessedHarvests', at: 30 },
  { id: 'gather50', name: '撿拾好手', desc: '在採集點撿了 50 次東西。', stat: 'gathers', at: 50 },
  { id: 'craft1', name: '手還記得', desc: '在工作台做出第一件東西。', stat: 'crafted', at: 1 },
  { id: 'toolsMax', name: '守林人的工具', desc: '鋤頭和澆水壺都升到 Lv3。', tools: 3 },
  { id: 'gift20', name: '一點心意', desc: '送出 20 份禮物。', stat: 'gifts', at: 20 },
  { id: 'wish20', name: '願望收集者', desc: '實現 20 個每日小願望。', stat: 'wishes', at: 20 },
  { id: 'nightWater', name: '夜裡的澆水人', desc: '在夜裡替月光作物澆水 10 次。', stat: 'moonWaters', at: 10 },
  { id: 'starlamp', name: '點一盞星燈', desc: '收成星燈果。', discovered: 'starlamp' },
  { id: 'friend', name: '第一個好朋友', desc: '和一位精靈的好感度到 100。', affinity: 'any', at: 100 },
  { id: 'friends', name: '森林的家人', desc: '和四位精靈的好感度都到 100。', affinity: 'all', at: 100 },
  { id: 'sun', name: '曦光再臨', desc: '曦光林地完全復甦。', restored: 'sun' },
  { id: 'water', name: '水澤澄清', desc: '漣水澤完全復甦。', restored: 'water' },
  { id: 'earth', name: '土地記得', desc: '苔根丘完全復甦。', restored: 'earth' },
  { id: 'moon', name: '月影重明', desc: '月影谷完全復甦。', restored: 'moon' },
  { id: 'pieces', name: '拼起來的過去', desc: '聽完四塊身世拼圖。', pieces: 4 },
  { id: 'codex', name: '森林圖鑑', desc: '作物、素材、裝置與工具、精靈的圖鑑全部登錄。', codex: true },
  { id: 'ending', name: '歡迎回家', desc: '看完結局。', ending: true },
  { id: 'day30', name: '第 30 個早晨', desc: '在森林裡迎接第 30 天。', day: 30 }
];
