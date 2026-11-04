// 所有可調數值。原型階段只改這裡，不改系統程式。

// 畫面
export const VIEW_WIDTH = 640;
export const VIEW_HEIGHT = 360;
// 等角（2.5D）菱形格：寬高 2:1。topPad 是地圖上緣留給後排高物件的空間，bodyLift 是角色身體離地的高度。
export const ISO = { tileWidth: 48, tileHeight: 24, topPad: 72, wallHeight: 16, bodyLift: 12 };

// 遊戲迴圈
export const FIXED_STEP = 1 / 60;
// 分頁在背景時 requestAnimationFrame 會停，改用計時器每隔 BACKGROUND_TICK_SECONDS 推進一次。
// 每次最多推 CATCH_UP_SECONDS 秒（瀏覽器把背景計時器放慢時，剩下的下次再補）；
// 落後超過 MAX_BACKLOG_SECONDS（例如電腦睡眠）的部分直接捨棄，回來時不會快轉太久。
export const BACKGROUND_TICK_SECONDS = 1;
export const CATCH_UP_SECONDS = 120;
export const MAX_BACKLOG_SECONDS = 300;

// 時間（分鐘皆從 00:00 起算，過午夜後繼續累加，1560 = 隔天 02:00）
export const DAY_REAL_SECONDS = 390;
export const DAY_START_MIN = 360;
export const DAY_END_MIN = 1560;
export const NIGHT_START_MIN = 1080;
export const NIGHT_FADE_MIN = 30;
export const NIGHT_ALPHA = 0.45;
export const SLEEP_FADE_SECONDS = 0.6;
export const SLEEP_HOLD_SECONDS = 0.7;
export const TRAVEL_FADE_SECONDS = 0.35;
export const REGION_BANNER_SECONDS = 2;
export const SLEEP_EARLIEST_MIN = 1080; // 18:00 以後床才能睡

// 作物：生長天數 × 這個分鐘數 = 需要「有澆水」的遊戲分鐘。睡覺跳過的時間也算，所以 1440 就是一整天。
export const CROP_STAGE_MINUTES = 1440;

// 光斑：白天在田裡移動的陽光，在裡面澆水的格子得到祝福，收成多一份。時間單位是遊戲分鐘。
export const BLESSING = {
  count: 4,
  radius: 2.4, // 格
  from: 390,
  until: 1050,
  fade: 40,
  periodX: 420,
  periodY: 330,
  harvestBonus: 1
};
// 月影谷的光斑是夜裡的星光，只在這段時間出現（區域資料 blessing.night 為 true 時套用）。
export const BLESSING_NIGHT = { from: 1095, until: 1530 };

// 體力
export const ENERGY_MAX = 250;
export const ENERGY_REGEN_MINUTES = 30; // 每過幾個遊戲分鐘恢復 1 點，對話和選單開著時不算
// 鋤頭各等級：每次揮動耗的體力，以及往兩側多鋤幾格（Lv3 一次鋤橫排 3 格，總共耗 4）。
export const HOE_COST = { 1: 4, 2: 2, 3: 4 };
export const HOE_ROW_REACH = { 1: 0, 2: 0, 3: 1 };
export const COST_WATER = 2;
export const COST_SEED = 1; 
export const COST_GATHER = 3;

// 玩家
// 畫面上每秒移動幾 px，任何方向都一樣快（約等於沿地圖格線每秒 3 格）。
export const PLAYER_SPEED = 80;
export const PLAYER_HALF_SIZE = 0.3;
// 從角色中心往面向探出多遠（格）來決定目標格，約等於斗篷尖端的位置。
// 要大於 0.5：站在格子正中央時目標才會是下一格。
export const INTERACT_REACH = 0.6;
// 滑鼠點格子操作時，格子中心離角色多遠以內（格，橫縱各算）可以點。
export const CLICK_REACH = 1.8;
// 斜向時兩個鍵不會同時放開，這段時間內先放開一個鍵仍維持斜向面向。
export const FACING_RELEASE_GRACE = 0.08;
// 操作方向：map 是按鍵沿地圖格線走（W 往畫面右上），screen 是按鍵對應畫面上下左右。
export const CONTROLS_DEFAULT = 'screen';
export const CONTROLS_KEY = 'gleanlight-controls';
// 按鍵配置：split 是方向鍵移動、WASD 只轉面向；splitWasd 反過來；shared 是 WASD 和方向鍵都移動。
export const KEYS_DEFAULT = 'splitWasd';
export const KEYS_KEY = 'gleanlight-keys';

// 動作回饋
export const ACTION_LUNGE_SECONDS = 0.16;
export const ACTION_LUNGE_PX = 4;
export const POP_SECONDS = 0.5;
export const POP_RISE_PX = 14;

// 收成
export const HARVEST_CROP_QTY = 1;
export const HARVEST_SEED_QTY = 1;

// 工具：澆水壺各等級往兩側多澆幾格
export const CAN_ROW_REACH = { 1: 0, 2: 1, 3: 1 };
// 這個等級以上的澆水壺改成澆以目標格為中心的 3×3。
export const CAN_SQUARE_LEVEL = 3;

// 採集
export const GATHER_POINTS_BASE = 5;
export const GATHER_RESTORE_STEP = 25;
export const GATHER_QTY = 1;

// 腳步聲：每走多少格響一次
export const STEP_SOUND_TILES = 0.75;

// 序章、教學、結局
export const CUTSCENE_FADE_SECONDS = 0.6;
// 結局的最後一張卡片停多久之後才接受按鍵，避免連按空白鍵跳過。
export const ENDING_CARD_MIN_SECONDS = 2;
// 每隔幾個邏輯步檢查一次成就，達成時跳提示。
export const ACHIEVEMENT_CHECK_STEPS = 15;

// 音訊：音樂與音效的預設音量（0–1），Esc 選單每次調整一級。偏好存在這個瀏覽器裡。
export const AUDIO = {
  key: 'gleanlight-audio',
  musicDefault: 0.5,
  sfxDefault: 0.7,
  levels: [0, 0.2, 0.4, 0.6, 0.8, 1],
  musicGain: 0.22, // 音樂整體再乘上這個值，不會蓋過音效
  sfxGain: 0.5,
  crossfadeSeconds: 4, // 日夜音樂交接
  lookaheadSeconds: 1.2 // 音樂排程往前排多久
};

// 復甦度
export const RESTORE_MAX = 100;
export const QUEST_RESTORE = 25;
export const PURIFY_RESTORE = 1;
export const UNLOCK_NEXT_AT = 50;
export const SATURATION_MIN = 60;

// 好感度
export const AFFINITY_MAX = 100;
export const AFFINITY_TALK = 1;
export const AFFINITY_GIFT_LIKED = 4;
export const AFFINITY_GIFT = 2;
export const AFFINITY_WISH = 3;
export const AFFINITY_QUEST = 10;
export const STORY_THRESHOLDS = [30, 60, 90];

// 精靈繪製
export const SPIRIT_BOB_PX = 3;
export const SPIRIT_BOB_SPEED = 1.3;

// 開局內容
export const START_REGION = 'sun';
export const START_INVENTORY = { seed_dawnwheat: 6 };
export const START_TOOLS = { hoe: 1, can: 1 };

// 存檔：手動、自動各 SAVE_SLOTS 格，全部放在同一個 localStorage key。
export const SAVE_KEY = 'gleanlight-saves';
export const SAVE_VERSION = 4;
export const SAVE_SLOTS = 5;
export const AUTOSAVE_SECONDS = 180; // 現實秒數，另外每次睡覺也會自動存

// 背包格數，要等於 UI.bag.cols 的整數倍
export const BAG_SIZE = 36;

// 快捷列：每格放一個物品 id，玩家可以在背包裡拖曳調整。
export const HOTBAR_SIZE = 9;
export const START_HOTBAR = ['hoe', 'can', 'seed_dawnwheat'];

// 介面版面（邏輯座標）
export const UI = {
  margin: 8,
  panelRadius: 6,
  font: '"Noto Sans TC", "Microsoft JhengHei", "PingFang TC", sans-serif',
  titleFont: '"Noto Serif TC", "Source Han Serif TC", "PMingLiU", "Songti TC", serif',
  clock: { width: 104, height: 24 },
  side: { width: 150 },
  energyBar: { height: 24, inset: 6 },
  tracker: { header: 16, lineHeight: 12, padding: 4 },
  bag: { cols: 9, cell: 34, gap: 4, top: 46, padding: 14, header: 24, footer: 16, dragThreshold: 6 },
  saves: { rowHeight: 38, gap: 4, columnGap: 12 },
  hotbar: { slotSize: 30, gap: 4 },
  toastSeconds: 2.5,
  toastFadeSeconds: 0.4,
  menu: { top: 228, itemWidth: 150, itemHeight: 22, gap: 6 },
  pauseMenuTop: 90,
  restore: { height: 18 },
  dialog: { height: 112, padding: 14, size: 12, lineHeight: 19 },
  tooltip: { width: 168, padding: 8, nameSize: 10, size: 9, lineHeight: 13, offset: 10 },
  sheet: { x: 32, y: 24, width: 576, height: 312, padding: 16, rowHeight: 15, recipeHeight: 28 },
  scroll: { barWidth: 4, barGap: 5, minThumb: 16, dragThreshold: 4, wheelScale: 0.5 },
  codex: { tabHeight: 20, listWidth: 196, rowHeight: 18, visibleRows: 12 },
  tutorial: { width: 300, padding: 7, size: 9, lineHeight: 12 },
  frame: { inset: 7, band: 12, patternStep: 16, cornerSize: 26 }
};

// 作物繪製
export const CROP_DOT_MIN = 2.5;
export const CROP_DOT_MAX = 8;

// 光影氛圍
export const GROUND_CACHE_SCALE = 2;
export const AMBIENCE = {
  moteDensity: 38, // 每個畫面面積內的光點數
  moteRise: 34,
  moteDrift: 8,
  moteMinLife: 6,
  moteMaxLife: 13,
  moteMinSize: 3,
  moteMaxSize: 10,
  nightMoteBoost: 1.7,
  shaftCount: 5,
  shaftAlpha: 0.26,
  shaftBlur: 9,
  shaftParallax: 0.1,
  vignetteAlpha: 0.62,
  groundBlobsPerTile: 1.3
};

// 開始畫面的浮石：x、y、大小
export const TITLE_STONES = [
  [150, 150, 20], [205, 72, 13], [262, 62, 17], [392, 56, 15],
  [442, 86, 12], [492, 165, 22], [520, 250, 15], [122, 240, 13]
];
export const TITLE_FIGURE = { x: 322, y: 222 };

// 配色：深青綠基調，暗部沉、亮部帶光
export const COLORS = {
  ground: '#355449',
  groundBlobs: ['#4c7560', '#26403a', '#3f7069', '#6f8f58', '#2f5a54'],
  grass: '#6f9e74',
  flower: '#d9efcf',
  path: '#8ca68c',
  pathLight: '#b6c9a6',
  pebble: '#6f8a78',
  floor: '#a68f68',
  floorLine: '#8a7554',
  wall: '#46564f',
  wallTop: '#6e9271',
  wallSide: '#36453f',
  bed: '#7fa0a8',
  pillow: '#e3ecdc',
  water: '#4fa8a4',
  waterEdge: '#a3e0cd',
  waterLine: '#c9f2e4',
  rock: '#4d5f5c',
  rockFacet: '#7fa39b',
  rockGlow: '#9fe8d8',
  treeTrunk: '#3a4436',
  treeDark: '#1f4a3c',
  treeMid: '#2f6b4f',
  treeLight: '#55996a',
  shadow: '#0c1f1b',
  soilTilled: '#3f2f28',
  soilEdge: '#5e4a3a',
  soilWatered: '#22383f',
  soilSheen: '#6fc9c9',
  stem: '#7fbf7c',
  player: '#8fe6bd',
  playerLight: '#d6fbe6',
  cloak: '#93a89f',
  cloakLight: '#c3d3c6',
  cloakDark: '#5f6f68',
  canopyBlobs: ['#1f5a44', '#16423a', '#2f7a57', '#123431'],
  meadowBlobs: ['#5fa86a', '#8fbf62', '#3f8a63', '#b7c96a'],
  trim: '#e0b755',
  target: 'rgba(214, 255, 232, 0.55)',
  popDone: '#f4f0cf',
  popBlocked: '#a9c0b6',
  dim: 'rgba(8, 24, 21, 0.68)',
  night: '#0b1a3e',
  panel: 'rgba(11, 32, 29, 0.74)',
  panelLight: 'rgba(120, 170, 150, 0.22)',
  line: 'rgba(226, 244, 234, 0.82)',
  lineSoft: 'rgba(226, 244, 234, 0.32)',
  selected: '#e6cf85',
  text: '#eef6ee',
  textDim: '#a8c2b6',
  energy: '#8fe6bd',
  energyLow: '#e0a56a',
  metal: '#b8cbc4',
  dew: '#bdeeff',
  lens: '#f6e7a8',
  purified: '#b9f5c8',
  patch: '#ffe6a0',
  blessed: '#ffe08a',
  gatherMark: '#ffd36b',
  pebble1: '#d7cdb6',
  pebble2: '#b3a78e',
  nameShadow: '#061512',
  wood: '#a8875c',
  title: '#ffffff',
  titleGlow: '#a6f2d6',
  mote: '#d8ffe9',
  shaft: '#c8ffd9',
  vignette: '#06140f',
  screen: '#0f2420',
  backdropTop: '#0d2a27',
  backdropMid: '#1d5245',
  backdropBottom: '#3b8058',
  moonGlow: '#cbbcf2',
  starlampGlow: '#fff2b8',
  tide: '#5c6466',
  locked: '#5d7069'
};

