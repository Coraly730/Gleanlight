// 移動、碰撞、互動分派。x、y 以格為單位，整數代表站在該格正中央。
import {
  CAN_ROW_REACH, CAN_SQUARE_LEVEL, CLICK_REACH, FACING_RELEASE_GRACE, HARVEST_SEED_QTY, HOE_COST,
  HOE_ROW_REACH, INTERACT_REACH, ISO, PLAYER_HALF_SIZE, PLAYER_SPEED, SLEEP_EARLIEST_MIN, UNLOCK_NEXT_AT
} from '../config.js';
import { CROPS } from '../data/crops.js';
import { OUT_OF_MAP, REGIONS, TILES } from '../data/regions.js';
import { SPIRITS } from '../data/spirits.js';
import { giveGift } from './affinity.js';
import { blessedAt } from './blessing.js';
import { deviceAt, pickUpDevice, placeDevice } from './crafting.js';
import { canWork } from './energy.js';
import { harvest, hoe, needsNightWater, restoreSoil, sow, tileKey, water } from './farming.js';
import { gather, gatherPointAt } from './gather.js';
import { cropOfSeed, isDevice, isGiftable, itemName } from './items.js';
import { hasNews, talkTo } from './quests.js';
import { purify } from './restore.js';
import { canSleep, formatClock, isSpiritPresent } from './time.js';

export const FACING = {
  up: { x: 0, y: -1 },
  upRight: { x: 1, y: -1 },
  right: { x: 1, y: 0 },
  downRight: { x: 1, y: 1 },
  down: { x: 0, y: 1 },
  downLeft: { x: -1, y: 1 },
  left: { x: -1, y: 0 },
  upLeft: { x: -1, y: -1 }
};

const FACING_BY_INPUT = Object.fromEntries(
  Object.entries(FACING).map(([name, dir]) => [`${dir.x},${dir.y}`, name])
);

export function tileDefAt(region, x, y) {
  return TILES[region.map[y]?.[x]] ?? OUT_OF_MAP;
}

// 區域出口的資料，不是出口時回傳 null。
export function exitAt(regionId, x, y) {
  return REGIONS[regionId].exits?.find((exit) => exit.x === x && exit.y === y) ?? null;
}

export const isExitOpen = (state, exit) => state.regions[exit.to].unlocked;

// 角色站上的出口，而且已經打開時回傳那個出口，用來換區。
export function openExitUnder(state) {
  const { player } = state;
  const exit = exitAt(player.region, Math.round(player.x), Math.round(player.y));
  return exit && isExitOpen(state, exit) ? exit : null;
}

// 還沒打開的出口和牆一樣擋路。
function solidAt(state, region, x, y) {
  const def = tileDefAt(region, x, y);
  if (def.solid) return true;
  if (!def.exit) return false;
  const exit = exitAt(state.player.region, x, y);
  return !exit || !isExitOpen(state, exit);
}

function blocked(state, region, x, y) {
  const size = PLAYER_HALF_SIZE;
  return [[-size, -size], [size, -size], [-size, size], [size, size]].some(([ox, oy]) =>
    solidAt(state, region, Math.round(x + ox), Math.round(y + oy))
  );
}

let diagonalGrace = 0;

function updateFacing(player, moveX, moveY, seconds) {
  if (moveX && moveY) {
    diagonalGrace = FACING_RELEASE_GRACE;
    player.facing = FACING_BY_INPUT[`${moveX},${moveY}`];
    return;
  }
  diagonalGrace -= seconds;
  if (diagonalGrace <= 0) player.facing = FACING_BY_INPUT[`${moveX},${moveY}`];
}

// aimX、aimY 是另外指定的面向（方格方向）；沒有指定時面向跟著移動方向。
export function movePlayer(state, moveX, moveY, seconds, aimX = 0, aimY = 0) {
  const { player } = state;
  const aiming = aimX || aimY;
  const faceX = aiming ? aimX : moveX;
  const faceY = aiming ? aimY : moveY;
  // 方向全部放開時清掉緩衝，下次輕點別的方向會立刻轉過去。
  if (faceX || faceY) updateFacing(player, faceX, faceY, seconds);
  else diagonalGrace = 0;
  if (!moveX && !moveY) return;
  const region = REGIONS[player.region];

  // 依等角畫面上的長度換算：方格移動 (moveX, moveY) 在畫面上是 ((moveX - moveY) × 半寬, (moveX + moveY) × 半高)，
  // 除以這段長度後，任何方向在畫面上都一樣快。
  const screenLength = Math.hypot((moveX - moveY) * ISO.tileWidth / 2, (moveX + moveY) * ISO.tileHeight / 2);
  const step = PLAYER_SPEED * seconds / screenLength;
  // 兩軸分開判定，貼著牆時能順著滑動。
  const nextX = player.x + moveX * step;
  if (!blocked(state, region, nextX, player.y)) player.x = nextX;
  const nextY = player.y + moveY * step;
  if (!blocked(state, region, player.x, nextY)) player.y = nextY;
}

// 目標格是斗篷尖端碰到的那格，所以還沒走到格子中段時，作用的是現在站的這格。
export function facingTile(player) {
  const dir = FACING[player.facing];
  return {
    x: Math.round(player.x + dir.x * INTERACT_REACH),
    y: Math.round(player.y + dir.y * INTERACT_REACH)
  };
}

// 滑鼠點的格子是否在角色可及的範圍內。
export function withinReach(player, tile) {
  return Math.abs(tile.x - player.x) <= CLICK_REACH && Math.abs(tile.y - player.y) <= CLICK_REACH;
}

// 轉向某一格；點自己腳下那格時維持原本的面向。
export function faceToward(player, tile) {
  const dx = Math.sign(tile.x - Math.round(player.x));
  const dy = Math.sign(tile.y - Math.round(player.y));
  if (dx || dy) player.facing = FACING_BY_INPUT[`${dx},${dy}`];
}

export function spiritAt(regionId, x, y) {
  return Object.keys(SPIRITS).find((id) => {
    const spirit = SPIRITS[id];
    return spirit.region === regionId && spirit.x === x && spirit.y === y;
  }) ?? null;
}

// 橫排的範圍是和面向垂直、以目標格為中心的一排，斜向面向時就是斜的一排。
function rowCells(state, target, reach) {
  const dir = FACING[state.player.facing];
  const cells = [];
  for (let offset = -reach; offset <= reach; offset++) {
    cells.push({ x: target.x - dir.y * offset, y: target.y + dir.x * offset });
  }
  return cells;
}

function wateringCells(state, target) {
  const level = state.tools.can;
  if (level < CAN_SQUARE_LEVEL) return rowCells(state, target, CAN_ROW_REACH[level]);
  const cells = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) cells.push({ x: target.x + dx, y: target.y + dy });
  }
  return cells;
}

// 鋤頭範圍裡真的能鋤的格子：要是土地、沒有裝置，也還沒被鋤過。
function hoeCells(state, region, target) {
  const { tiles, devices } = state.regions[state.player.region];
  return rowCells(state, target, HOE_ROW_REACH[state.tools.hoe]).filter(({ x, y }) =>
    tileDefAt(region, x, y).soil && !deviceAt(devices, x, y) && !tiles[tileKey(x, y)]
  );
}

// 作物的種植條件：waterside 的作物旁邊（含斜角）要有水。
function sowBlocker(region, cropId, x, y) {
  if (!CROPS[cropId].waterside) return null;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (tileDefAt(region, x + dx, y + dy).kind === 'water') return null;
    }
  }
  return `${CROPS[cropId].name}只能種在水邊`;
}

function harvestTile(state, tile) {
  const { cropId, bonus } = harvest(state, tile);
  const { name, byproduct } = CROPS[cropId];
  const blessing = bonus > 0 ? `（祝福 +${bonus}）` : '';
  const gained = byproduct ? `，${itemName(byproduct.item)} +${byproduct.qty}` : '';
  const newSpots = purify(state, state.player.region, tile);
  const purified = newSpots === null ? '' : '，土地淨化了';
  const spots = newSpots > 0 ? '，新的採集點出現了' : '';
  return { done: true, sound: 'harvest', message: `收成${name}${blessing}，種子 +${HARVEST_SEED_QTY}${gained}${purified}${spots}` };
}

// 拿著作物或素材、精靈又沒有別的事要說時才送禮，交付委託和第一次見面不會被禮物蓋掉。
function meetSpirit(state, spiritId, held) {
  const spirit = state.spirits[spiritId];
  const wantsGift = held && isGiftable(held) && state.inventory[held] > 0
    && spirit.met && !spirit.giftedToday && !hasNews(state, spiritId);
  if (!wantsGift) return { dialog: talkTo(state, spiritId) };
  const { name, color, voice } = SPIRITS[spiritId];
  const { line, message } = giveGift(state, spiritId, held);
  return { dialog: { speaker: name, color, voice, pages: [line], after: message } };
}

const TIRED_MESSAGE = '體力用完了，休息一下或去床上睡覺吧';

// 優先序：床 > 工作台 > 精靈 > 收成 > 採集 > 裝置 > 手上的農具或種子。
// 按住按鍵連續作業時（repeat）不會睡覺、開工作台、對話，也不會放下或收回裝置。
// target 預設是面前那格，滑鼠點格子時傳入點到的格子。
// 回傳 { sleep }、{ bench }、{ dialog }、{ done, sound?, message? } 或 { message }，沒有動作時回傳 null。
// sound 是動作音效的名稱（audio.js）。
export function interact(state, slot, repeat = false, target = facingTile(state.player)) {
  const { player } = state;
  const region = REGIONS[player.region];
  const regionState = state.regions[player.region];
  const { tiles, devices } = regionState;
  const { x, y } = target;
  const def = tileDefAt(region, x, y);
  const tile = tiles[tileKey(x, y)];
  const held = state.hotbar[slot] ?? null;

  if (!repeat) {
    const exit = def.exit ? exitAt(player.region, x, y) : null;
    if (exit && !isExitOpen(state, exit)) {
      const previous = Object.keys(REGIONS)[Object.keys(REGIONS).indexOf(exit.to) - 1];
      return { message: `等${REGIONS[previous].name}復甦到 ${UNLOCK_NEXT_AT}% 才能前往${REGIONS[exit.to].name}` };
    }
    if (def.bed) {
      if (canSleep(state.minutes)) return { sleep: true };
      return { message: `還不睏，${formatClock(SLEEP_EARLIEST_MIN)} 以後再來睡吧` };
    }
    if (def.bench) return { bench: true };
    const spiritId = spiritAt(player.region, x, y);
    if (spiritId && !isSpiritPresent(spiritId, state.minutes)) {
      return { message: `${SPIRITS[spiritId].name}只在晚上出現，${formatClock(SLEEP_EARLIEST_MIN)} 以後再來吧` };
    }
    if (spiritId) return meetSpirit(state, spiritId, held);
  }
  if (tile?.state === 'ready') return harvestTile(state, tile);

  const point = gatherPointAt(state, player.region, x, y);
  if (point) {
    if (!canWork(player)) return { message: TIRED_MESSAGE };
    gather(state, point);
    return { done: true, sound: 'gather', message: `採到${itemName(point.item)}` };
  }

  const cropId = cropOfSeed(held);
  const farming = held === 'hoe' || held === 'can' || cropId !== null;
  if (def.note && farming) return { message: def.note };
  if (!def.soil) return null;

  const device = deviceAt(devices, x, y);
  if (device) {
    if (farming || repeat) return null;
    pickUpDevice(state, devices, device);
    return { done: true, sound: 'place', message: `收回${itemName(device.type)}` };
  }
  if (held && isDevice(held)) {
    if (tile || repeat) return null;
    if (!(state.inventory[held] > 0)) return { message: `沒有${itemName(held)}了` };
    placeDevice(state, devices, held, x, y);
    return { done: true, sound: 'place' };
  }
  if (!farming) return null;

  // 按住連續鋤地時不復原，走過已鋤的地才不會被清掉。有作物的地也不動。
  if (held === 'hoe' && tile) {
    if (repeat || tile.crop) return null;
    restoreSoil(regionState, x, y);
    return { done: true, sound: 'hoe', message: '土地復原了' };
  }
  if (!canWork(player)) return { message: TIRED_MESSAGE };

  if (held === 'hoe') {
    const cells = hoeCells(state, region, target);
    return hoe(state, regionState, cells, HOE_COST[state.tools.hoe]) > 0 ? { done: true, sound: 'hoe' } : null;
  }
  if (held === 'can') {
    const cells = wateringCells(state, target);
    const blessed = water(state, tiles, cells, blessedAt(player.region, state.minutes));
    if (blessed === null) {
      if (cells.some((cell) => needsNightWater(state, tiles[tileKey(cell.x, cell.y)]))) {
        return { message: `月光作物要在 ${formatClock(SLEEP_EARLIEST_MIN)} 以後澆水才算數` };
      }
      return tile ? null : { message: '這塊地要先鋤過' };
    }
    return blessed > 0
      ? { done: true, sound: 'bless', message: '在光斑裡澆水，作物得到了祝福' }
      : { done: true, sound: 'water' };
  }
  if (!tile) return { message: '這塊地要先鋤過' };
  if (tile.state !== 'tilled') return null;
  if (!(state.inventory[held] > 0)) return { message: '沒有種子了' };
  const blocker = sowBlocker(region, cropId, x, y);
  if (blocker) return { message: blocker };
  return sow(state, tile, cropId) ? { done: true, sound: 'sow' } : null;
}
