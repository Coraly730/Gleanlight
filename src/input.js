// 鍵盤與滑鼠。一律用 e.code，中文輸入法開著時也能運作。
// 「剛按下」的事件累積到下一個邏輯步才消耗，高更新率螢幕上一幀可能沒有邏輯步，事件不會掉。

const GAME_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyQ',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Space', 'Tab', 'Enter', 'Escape',
  'KeyJ', 'KeyC', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9'
]);

const held = new Set();
const pressed = new Set();
const clicks = [];
const releases = [];
let hover = null;
let mouseHeld = false;
let wheel = 0;

export function initInput(canvas, toLogical) {
  window.addEventListener('keydown', (e) => {
    // 存檔碼對話框要能正常打字和貼上。
    if (e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('dialog')) return;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  // 視窗失焦時收不到 keyup，不清掉角色會一直走。
  window.addEventListener('blur', clearHeld);

  canvas.addEventListener('mousedown', (e) => {
    clicks.push(toLogical(e));
    mouseHeld = true;
  });
  // 點在畫布外的黑邊也算一下點擊（座標會落在畫面範圍外），選單才能點外面關閉。存檔碼對話框裡的點擊不算。
  window.addEventListener('mousedown', (e) => {
    if (e.target === canvas || e.target.closest?.('dialog')) return;
    clicks.push(toLogical(e));
  });
  // 拖曳時滑鼠可能在畫布外放開，所以放開事件聽整個視窗。
  window.addEventListener('mouseup', (e) => {
    releases.push(toLogical(e));
    mouseHeld = false;
  });
  canvas.addEventListener('mousemove', (e) => { hover = toLogical(e); });
  canvas.addEventListener('mouseleave', () => { hover = null; });
  // 滾輪捲動清單；deltaMode 為 1 時單位是行，換算成像素。
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    wheel += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
  }, { passive: false });
}

export function clearHeld() {
  held.clear();
  mouseHeld = false;
}

export const isHeld = (...codes) => codes.some((code) => held.has(code));
export const wasPressed = (...codes) => codes.some((code) => pressed.has(code));
export const anyPressed = () => pressed.size > 0 || clicks.length > 0;
export const getClicks = () => clicks;
export const getReleases = () => releases;
export const getHover = () => hover;
export const isMouseHeld = () => mouseHeld;
export const getWheel = () => wheel;

export function endTick() {
  pressed.clear();
  clicks.length = 0;
  releases.length = 0;
  wheel = 0;
}
