// 音樂與音效全部用 Web Audio 即時合成，不使用任何音檔。
// 瀏覽器要在玩家第一次按鍵後才允許播放，所以由開始畫面的「按任意鍵開始」呼叫 initAudio。
// 音樂依心情（day、night）自動生成：慢速的鐘聲旋律加上柔和的和弦，切換時淡入淡出。
import { AUDIO } from './config.js';

let ctx = null;
let musicBus = null;
let sfxBus = null;
let noiseBuffer = null;
let currentMood = null;
const moods = {};
const prefs = readPrefs();

function readPrefs() {
  const fallback = { music: AUDIO.musicDefault, sfx: AUDIO.sfxDefault };
  try {
    const saved = JSON.parse(localStorage.getItem(AUDIO.key));
    return {
      music: AUDIO.levels.includes(saved?.music) ? saved.music : fallback.music,
      sfx: AUDIO.levels.includes(saved?.sfx) ? saved.sfx : fallback.sfx
    };
  } catch {
    return fallback;
  }
}

function writePrefs() {
  try {
    localStorage.setItem(AUDIO.key, JSON.stringify(prefs));
  } catch {
    // 存不了只影響下次開啟時的音量。
  }
}

function applyVolume() {
  if (!ctx) return;
  musicBus.gain.setTargetAtTime(prefs.music * AUDIO.musicGain, ctx.currentTime, 0.1);
  sfxBus.gain.setTargetAtTime(prefs.sfx * AUDIO.sfxGain, ctx.currentTime, 0.05);
}

export const getVolume = (kind) => prefs[kind];

// 循環到下一級音量（到最大後回到 0），回傳新的音量。
export function cycleVolume(kind) {
  const index = AUDIO.levels.indexOf(prefs[kind]);
  prefs[kind] = AUDIO.levels[(index + 1) % AUDIO.levels.length];
  writePrefs();
  applyVolume();
  return prefs[kind];
}

// ---------- 基本音色 ----------

function makeNoise() {
  const length = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function envelope(gainNode, time, peak, attack, duration) {
  gainNode.gain.setValueAtTime(0.0001, time);
  gainNode.gain.exponentialRampToValueAtTime(peak, time + attack);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, time + duration);
}

function tone(destination, time, freq, duration, { type = 'sine', peak = 0.2, attack = 0.01, glideTo = null } = {}) {
  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, time);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, time + duration);
  envelope(gainNode, time, peak, attack, duration);
  osc.connect(gainNode).connect(destination);
  osc.start(time);
  osc.stop(time + duration + 0.05);
}

// 鐘聲：基音加一個高八度的泛音，尾巴長一點。
function bell(destination, time, freq, duration, peak) {
  tone(destination, time, freq, duration, { peak, attack: 0.005 });
  tone(destination, time, freq * 2.01, duration * 0.5, { peak: peak * 0.3, attack: 0.005 });
}

function noise(destination, time, duration, { peak = 0.2, filter = 'lowpass', from = 800, to = null, q = 1 } = {}) {
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  const biquad = ctx.createBiquadFilter();
  biquad.type = filter;
  biquad.Q.value = q;
  biquad.frequency.setValueAtTime(from, time);
  if (to) biquad.frequency.exponentialRampToValueAtTime(to, time + duration);
  const gainNode = ctx.createGain();
  envelope(gainNode, time, peak, 0.005, duration);
  source.connect(biquad).connect(gainNode).connect(destination);
  source.start(time, Math.random() * 0.5);
  source.stop(time + duration + 0.05);
}

// ---------- 音效 ----------

const jitter = (value, amount) => value * (1 + (Math.random() - 0.5) * amount);

const SFX = {
  step: (t) => noise(sfxBus, t, 0.07, { peak: 0.05, from: jitter(500, 0.4) }),
  hoe: (t) => {
    noise(sfxBus, t, 0.14, { peak: 0.22, from: 420 });
    tone(sfxBus, t, 120, 0.14, { peak: 0.25, glideTo: 60 });
  },
  water: (t) => {
    noise(sfxBus, t, 0.35, { peak: 0.12, filter: 'bandpass', from: 1400, to: 450, q: 2 });
    for (let i = 0; i < 3; i++) tone(sfxBus, t + 0.05 + i * 0.07, jitter(1500, 0.3), 0.08, { peak: 0.05 });
  },
  bless: (t) => {
    SFX.water(t);
    [1320, 1760, 2093].forEach((freq, i) => bell(sfxBus, t + 0.1 + i * 0.07, freq, 0.6, 0.06));
  },
  sow: (t) => {
    tone(sfxBus, t, 520, 0.09, { type: 'triangle', peak: 0.12 });
    tone(sfxBus, t + 0.07, 660, 0.09, { type: 'triangle', peak: 0.1 });
  },
  harvest: (t) => [660, 830, 990].forEach((freq, i) => bell(sfxBus, t + i * 0.08, freq, 0.5, 0.14)),
  gather: (t) => {
    tone(sfxBus, t, 880, 0.12, { type: 'triangle', peak: 0.12 });
    tone(sfxBus, t + 0.06, 1175, 0.16, { type: 'triangle', peak: 0.1 });
  },
  place: (t) => {
    tone(sfxBus, t, 300, 0.09, { peak: 0.2, glideTo: 220 });
    noise(sfxBus, t, 0.05, { peak: 0.08, from: 1200 });
  },
  blocked: (t) => tone(sfxBus, t, 200, 0.09, { type: 'triangle', peak: 0.06 }),
  craft: (t) => {
    [523, 659, 784, 1046].forEach((freq, i) => bell(sfxBus, t + i * 0.05, freq, 0.9, 0.1));
    tone(sfxBus, t + 0.3, 2093, 0.5, { peak: 0.04 });
  },
  unlock: (t) => [392, 523, 659, 784, 1046].forEach((freq, i) => bell(sfxBus, t + i * 0.11, freq, 1.1, 0.11)),
  achieve: (t) => [1046, 1318, 1568, 2093].forEach((freq, i) => bell(sfxBus, t + i * 0.06, freq, 0.7, 0.08)),
  select: (t) => tone(sfxBus, t, 880, 0.04, { type: 'triangle', peak: 0.05 }),
  travel: (t) => noise(sfxBus, t, 0.6, { peak: 0.1, filter: 'bandpass', from: 300, to: 1600, q: 1.5 }),
  sleep: (t) => [660, 523, 392, 330].forEach((freq, i) => bell(sfxBus, t + i * 0.16, freq, 1, 0.08)),
  page: (t) => bell(sfxBus, t, 523, 0.8, 0.06),
  // 精靈說話：幾個短促的音，音高依精靈的 voice。
  talk: (t, { voice = 520 } = {}) => {
    for (let i = 0; i < 3; i++) {
      tone(sfxBus, t + i * 0.06, jitter(voice, 0.25), 0.05, { type: 'triangle', peak: 0.07 });
    }
  }
};

export function playSfx(name, options) {
  if (!ctx || ctx.state !== 'running' || prefs.sfx === 0) return;
  SFX[name]?.(ctx.currentTime + 0.01, options);
}

// ---------- 背景音樂 ----------

const C4 = 261.63;
const A3 = 220;
// 每種心情：音階（相對主音的比例）、每拍秒數、出音機率、和弦根音（音階位置）、音色。
const MOOD_STYLES = {
  day: {
    root: C4, scale: [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3],
    beat: 0.5, chance: 0.5, chords: [0, 4, 3, 1], bellPeak: 0.16, padType: 'triangle'
  },
  night: {
    root: A3, scale: [1, 6 / 5, 4 / 3, 3 / 2, 9 / 5, 2, 12 / 5, 8 / 3, 3],
    beat: 0.75, chance: 0.38, chords: [0, 3, 2, 4], bellPeak: 0.12, padType: 'sine'
  }
};
const BEATS_PER_CHORD = 16;

function chordFreqs(style, degree) {
  const { root, scale } = style;
  const at = (index) => root / 2 * scale[index % scale.length] * (index >= scale.length ? 2 : 1);
  return [at(degree), at(degree + 2), at(degree + 4)];
}

function pad(destination, time, freqs, duration, type) {
  for (const freq of freqs) {
    for (const detune of [-4, 4]) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = detune;
      gainNode.gain.setValueAtTime(0.0001, time);
      gainNode.gain.exponentialRampToValueAtTime(0.035, time + duration * 0.35);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, time + duration);
      osc.connect(gainNode).connect(destination);
      osc.start(time);
      osc.stop(time + duration + 0.1);
    }
  }
}

function scheduleMood(name, until) {
  const mood = moods[name];
  const style = MOOD_STYLES[name];
  mood.nextTime = Math.max(mood.nextTime, ctx.currentTime + 0.05);
  while (mood.nextTime < until) {
    const time = mood.nextTime;
    if (mood.beat % BEATS_PER_CHORD === 0) {
      const degree = style.chords[(mood.beat / BEATS_PER_CHORD) % style.chords.length];
      pad(mood.gain, time, chordFreqs(style, degree), style.beat * BEATS_PER_CHORD * 1.1, style.padType);
      mood.note = degree + 2;
    }
    if (Math.random() < style.chance) {
      mood.note = Math.max(0, Math.min(style.scale.length - 1, mood.note + Math.round((Math.random() - 0.5) * 4)));
      bell(mood.gain, time, style.root * style.scale[mood.note], style.beat * 4, style.bellPeak * (0.6 + Math.random() * 0.4));
    }
    mood.beat += 1;
    mood.nextTime += style.beat;
  }
}

function scheduleMusic() {
  if (!ctx || ctx.state !== 'running') return;
  const until = ctx.currentTime + AUDIO.lookaheadSeconds;
  for (const name of Object.keys(moods)) {
    // 目前的心情，以及正在淡出的心情都繼續排，淡出時才不會突然斷掉。
    if (name === currentMood || moods[name].gain.gain.value > 0.002) scheduleMood(name, until);
  }
}

// mood 為 'day'、'night' 或 null（安靜）。
export function setMood(mood) {
  if (mood === currentMood) return;
  currentMood = mood;
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const [name, entry] of Object.entries(moods)) {
    entry.gain.gain.cancelScheduledValues(now);
    entry.gain.gain.setValueAtTime(entry.gain.gain.value, now);
    entry.gain.gain.linearRampToValueAtTime(name === mood ? 1 : 0, now + AUDIO.crossfadeSeconds);
  }
}

// 音樂先經過一段回授延遲，聽起來像在森林裡有回音。
function buildMusicBus() {
  musicBus = ctx.createGain();
  const delay = ctx.createDelay(1);
  const feedback = ctx.createGain();
  const tone = ctx.createBiquadFilter();
  delay.delayTime.value = 0.38;
  feedback.gain.value = 0.35;
  tone.type = 'lowpass';
  tone.frequency.value = 2200;
  const input = ctx.createGain();
  input.connect(musicBus);
  input.connect(delay);
  delay.connect(tone).connect(feedback).connect(delay);
  tone.connect(musicBus);
  musicBus.connect(ctx.destination);
  for (const name of Object.keys(MOOD_STYLES)) {
    const gain = ctx.createGain();
    gain.gain.value = name === currentMood ? 1 : 0;
    gain.connect(input);
    moods[name] = { gain, nextTime: 0, beat: 0, note: 2 };
  }
}

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContextClass) return;
  ctx = new AudioContextClass();
  noiseBuffer = makeNoise();
  sfxBus = ctx.createGain();
  sfxBus.connect(ctx.destination);
  buildMusicBus();
  applyVolume();
  setInterval(scheduleMusic, 200);
}
