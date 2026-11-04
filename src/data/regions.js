// 地圖字元的定義。solid 擋路；soil 可以鋤地；bed 可以睡覺；bench 是工作台；note 是拿農具對它按時的提示。
// Z 是各區的休息處（可以睡覺）；E 是區域出口，連到哪裡寫在區域資料的 exits。
// 採集點候選格（,）和精靈站的格子不是 soil，地就不會被鋤到採集點底下。
export const TILES = {
  '.': { kind: 'soil', soil: true },
  ',': { kind: 'grass', gatherSpot: true, note: '這裡是採集點，不能耕種' },
  'S': { kind: 'spirit', solid: true },
  'W': { kind: 'bench', solid: true, bench: true },
  '=': { kind: 'path' },
  '_': { kind: 'floor' },
  '#': { kind: 'wall', solid: true },
  'B': { kind: 'bed', solid: true, bed: true },
  'T': { kind: 'tree', solid: true },
  'R': { kind: 'rock', solid: true },
  '~': { kind: 'water', solid: true },
  'Z': { kind: 'rest', solid: true, bed: true },
  'E': { kind: 'exit', exit: true }
};

export const OUT_OF_MAP = { kind: 'tree', solid: true };

// 區域順序即解鎖順序：前一區復甦度到 UNLOCK_NEXT_AT 時，通往下一區的出口打開。
// spawn 是在這區睡醒的位置；exits 的 arrive 是走出口後在目標區域出現的位置。
// blessing 是這區的光斑外觀：style 為 sun（光斑）、ripple（漣漪）、vein（地脈）、star（星光）。
export const REGIONS = {
  sun: {
    name: '曦光林地',
    element: 'sun',
    color: '#F2C14E',
    spawn: { x: 12, y: 8, facing: 'down' },
    map: [
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
      'TTT........T.........TT..~~~~T',
      'TT.,..........,........~~~~~~T',
      'T..........R........,....~~~~T',
      'T........#######........,.~~~T',
      'T...R....#B___W#.............T',
      'T....,...#B____#..,..........T',
      'T.....T..#_____#.....R.......T',
      'T......,.#_____#,.........,..T',
      'T........###_###.............T',
      'T============================E',
      'T......,....=................T',
      'T...........=....S..T.,......T',
      'T..T,.......=..............,.T',
      'T.........,.=.........R......T',
      'T.......R...=...........,....T',
      'T...........=..,.........T...T',
      'T~~~..,.....=......,.........T',
      'T~~~~~..T........T.......T..TT',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT'
    ],
    // 每天早上從地圖上的 , 格隨機挑位置，再依權重抽出素材；rare 的點外觀比較亮。
    gatherPool: [
      { item: 'twig', weight: 5 },
      { item: 'stone', weight: 5 },
      { item: 'dew', weight: 3 },
      { item: 'lightsilk', weight: 1, rare: true }
    ],
    blessing: { color: '#ffe6a0', style: 'sun' },
    exits: [{ x: 29, y: 10, to: 'water', arrive: { x: 1, y: 3, facing: 'right' } }]
  },
  water: {
    name: '漣水澤',
    element: 'water',
    color: '#5DA9E9',
    spawn: { x: 13, y: 9, facing: 'down' },
    map: [
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
      'T........................~~~.T',
      'T........,~~~~~~.T......~~~~~T',
      'E=====..~~~~~~~~~........~~~.T',
      'T....=...~~~~~~~......~~~...,T',
      'T....=............,..~~~~~...T',
      'T....=..R......,....~~~~~~~..T',
      'T.T..=...............~~~~~...T',
      'T....=.......Z........~~~....T',
      'T..,.========...S...,....R...T',
      'T....=..,..................T.T',
      'T....=.............R....,....T',
      'T..T.=..~~~~~..,..........T..T',
      'T....=..~~~~~......~~~~~.....T',
      'T....=..~~~~~....~~~~~~~~~...T',
      'T..R.=..........~~~~~~~~~~~,.T',
      'TT...=........T..~~~~~~~~~...T',
      'T....=..T...,......~~~~~....TT',
      'T.,..=..........T............T',
      'TTTTTETTTTTTTTTTTTTTTTTTTTTTTT'
    ],
    gatherPool: [
      { item: 'twig', weight: 3 },
      { item: 'stone', weight: 3 },
      { item: 'dew', weight: 5 },
      { item: 'lightsilk', weight: 1, rare: true }
    ],
    blessing: { color: '#a8e6ff', style: 'ripple' },
    exits: [
      { x: 0, y: 3, to: 'sun', arrive: { x: 27, y: 10, facing: 'left' } },
      { x: 5, y: 19, to: 'earth', arrive: { x: 5, y: 1, facing: 'down' } }
    ]
  },
  earth: {
    name: '苔根丘',
    element: 'earth',
    color: '#A47551',
    spawn: { x: 12, y: 10, facing: 'down' },
    map: [
      'TTTTTETTTTTTTTTTTTTTTTTTTTTTTT',
      'T....=.......................T',
      'T..,.=...TT...,..............T',
      'T.T..=...........T....~~~.,..T',
      'T.TT.=......RR.......~~~~~...T',
      'T....=..R.........,...~~~....T',
      'T....=.......................T',
      'T....=............T..........T',
      'T..R.=..,..................T.T',
      'T....=......Z.......RR..,...TT',
      'T....=======...S.............T',
      'T.,..........................T',
      'T.......................RR...T',
      'T......R......,..R.........,.T',
      'T.T.................T........T',
      'T..T.......R..........=======E',
      'T.....,.............,.....TT.T',
      'T.......TT....T.......R......T',
      'T...........,................T',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT'
    ],
    gatherPool: [
      { item: 'twig', weight: 4 },
      { item: 'stone', weight: 5 },
      { item: 'dew', weight: 2 },
      { item: 'moss', weight: 1, rare: true }
    ],
    blessing: { color: '#d6ec9a', style: 'vein' },
    exits: [
      { x: 5, y: 0, to: 'water', arrive: { x: 5, y: 18, facing: 'up' } },
      { x: 29, y: 15, to: 'moon', arrive: { x: 1, y: 15, facing: 'right' } }
    ]
  },
  moon: {
    name: '月影谷',
    element: 'moon',
    color: '#8E7DBE',
    spawn: { x: 13, y: 9, facing: 'down' },
    // 整區疊一層淡淡的紫色，白天也像在月光下。
    tint: { color: '#2a2350', alpha: 0.2 },
    map: [
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
      'T.........,.......TT.........T',
      'T..TT.........~~~~......,....T',
      'T....,.......~~~~~~~.........T',
      'T.............~~~~~.....R....T',
      'T..R.....................,...T',
      'T........,.......T...........T',
      'TT.................R.........T',
      'T.....T......Z...........T...T',
      'T..,.............S.......,...T',
      'T........=========...........T',
      'T........=...................T',
      'T...R....=.......,......~~~..T',
      'T........=.............~~~~~.T',
      'T.,......=...T..........~~~..T',
      'E=========...................T',
      'T.........,.......R......,...T',
      'T...T.........,..............T',
      'T........T.............T.....T',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT'
    ],
    // 月塵只在晚上出現（時段寫在 materials.js）。
    gatherPool: [
      { item: 'twig', weight: 3 },
      { item: 'stone', weight: 3 },
      { item: 'dew', weight: 1 },
      { item: 'moondust', weight: 4 },
      { item: 'lightsilk', weight: 1, rare: true }
    ],
    // night：光斑是夜裡的星光，時段是 config.js 的 BLESSING_NIGHT。
    blessing: { color: '#d9ccff', style: 'star', night: true },
    exits: [{ x: 0, y: 15, to: 'earth', arrive: { x: 28, y: 15, facing: 'left' } }]
  }
};

export const ELEMENT_NAMES = { sun: '陽光', water: '水', earth: '土', moon: '月光' };

export const ELEMENT_COLORS = Object.fromEntries(
  Object.values(REGIONS).map((region) => [region.element, region.color])
);
