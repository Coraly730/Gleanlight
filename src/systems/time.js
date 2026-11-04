// 時鐘、日夜、作物生長、睡覺結算。
import {
  DAY_END_MIN, DAY_REAL_SECONDS, DAY_START_MIN, NIGHT_ALPHA, NIGHT_FADE_MIN, NIGHT_START_MIN,
  SLEEP_EARLIEST_MIN
} from '../config.js';
import { REGIONS } from '../data/regions.js';
import { SPIRITS } from '../data/spirits.js';
import { autoSave } from '../state.js';
import { resetDailySpirits } from './affinity.js';
import { refillEnergy, regenEnergy } from './energy.js';
import { dryFields, growCrops } from './farming.js';
import { refreshGather } from './gather.js';
import { rollWishes } from './quests.js';

const MINUTES_PER_SECOND = (DAY_END_MIN - DAY_START_MIN) / DAY_REAL_SECONDS;

// 回傳 true 表示到了 02:00，該自動回家睡覺。
export function advanceClock(state, seconds) {
  const before = state.minutes;
  state.minutes = Math.min(DAY_END_MIN, before + MINUTES_PER_SECOND * seconds);
  regenEnergy(state.player, before, state.minutes);
  growCrops(state, state.minutes - before);
  return state.minutes >= DAY_END_MIN;
}

export const canSleep = (minutes) => minutes >= SLEEP_EARLIEST_MIN;

export function formatClock(minutes) {
  const whole = Math.floor(minutes);
  const hour = Math.floor(whole / 60) % 24;
  return `${String(hour).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
}

export const isNight = (minutes) => minutes >= NIGHT_START_MIN;

// nightOnly 的精靈（諾克）白天不在。
export const isSpiritPresent = (spiritId, minutes) => !SPIRITS[spiritId].nightOnly || isNight(minutes);

export function nightAlpha(minutes) {
  const progress = (minutes - NIGHT_START_MIN) / NIGHT_FADE_MIN;
  return NIGHT_ALPHA * Math.min(1, Math.max(0, progress));
}

// 睡覺跳過的時間（到 02:00，再加上 02:00 到 06:00）。
const nightMinutes = (minutes) => DAY_END_MIN - minutes + 24 * 60 - (DAY_END_MIN - DAY_START_MIN);

// 睡覺跳過的時間作物照樣生長，長完土地才變乾。
// 先推進到隔天早上再存檔，讀檔才會回到早上而不是前一晚。回傳存檔是否成功。
// 採集點和願望依日期抽，所以要在日期加一之後才刷新。
export function sleep(state) {
  const { player } = state;
  growCrops(state, nightMinutes(state.minutes));
  dryFields(state);
  state.day += 1;
  state.minutes = DAY_START_MIN;
  refreshGather(state);
  refillEnergy(player);
  resetDailySpirits(state);
  rollWishes(state);
  Object.assign(player, REGIONS[player.region].spawn);
  return autoSave(state);
}
