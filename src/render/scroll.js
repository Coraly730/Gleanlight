// 可以捲動的清單：內容超出範圍時右邊出現拉桿，否則不畫。
// 捲動方式：拖拉桿、在清單上按住上下拖、滑鼠滾輪，鍵盤移動游標時自動捲到看得見。
// 在清單上按下又放開、中間沒有拖動，才算點了一下（tap），拖動捲動時不會誤選項目。
import { COLORS, UI } from '../config.js';
import { roundedRect } from './shapes.js';

export const createScroll = () => ({ offset: 0, drag: null });

const within = (point, rect) =>
  point.x >= rect.x && point.x < rect.x + rect.width && point.y >= rect.y && point.y < rect.y + rect.height;

const maxOffset = (view, contentHeight) => Math.max(0, contentHeight - view.height);

function clampOffset(scroll, view, contentHeight) {
  scroll.offset = Math.min(maxOffset(view, contentHeight), Math.max(0, scroll.offset));
}

// 拉桿的軌道在清單右邊；清單不需要捲動時回傳 null。
function track(view) {
  const { barWidth, barGap } = UI.scroll;
  return { x: view.x + view.width + barGap, y: view.y, width: barWidth, height: view.height };
}

function thumb(scroll, view, contentHeight) {
  const max = maxOffset(view, contentHeight);
  if (max <= 0) return null;
  const bar = track(view);
  const height = Math.max(UI.scroll.minThumb, bar.height * view.height / contentHeight);
  return { ...bar, y: bar.y + (bar.height - height) * scroll.offset / max, height };
}

// 清單加上拉桿的範圍，點在這裡面都屬於這個清單。
export function scrollArea(view) {
  const { barWidth, barGap } = UI.scroll;
  return { ...view, width: view.width + barGap + barWidth + 2 };
}

// input：{ press, release, hover, held, wheel }（press、release 是這一步的第一個按下、放開，可能是 null）。
// 回傳這一步點到的位置（tap），沒有時回傳 null。
export function updateScroll(scroll, view, contentHeight, input) {
  const { press, release, hover, held, wheel } = input;
  const max = maxOffset(view, contentHeight);
  if (press && within(press, scrollArea(view))) {
    const knob = thumb(scroll, view, contentHeight);
    const bar = track(view);
    if (knob && press.x >= bar.x - 2) {
      // 點在軌道上沒點到拉桿時，先把拉桿中心移到那裡，再接著拖。
      if (!within(press, { ...knob, x: knob.x - 2, width: knob.width + 4 })) {
        scroll.offset = (press.y - bar.y - knob.height / 2) / (bar.height - knob.height) * max;
        clampOffset(scroll, view, contentHeight);
      }
      scroll.drag = { mode: 'thumb', startY: press.y, startOffset: scroll.offset, moved: true };
    } else if (within(press, view)) {
      scroll.drag = { mode: 'content', startY: press.y, startOffset: scroll.offset, moved: false, origin: press };
    }
  }
  const drag = scroll.drag;
  if (drag && hover && (held || release)) {
    const dy = hover.y - drag.startY;
    if (Math.abs(dy) > UI.scroll.dragThreshold) drag.moved = true;
    if (drag.mode === 'thumb') {
      const knob = thumb(scroll, view, contentHeight);
      const room = knob ? track(view).height - knob.height : 0;
      if (room > 0) scroll.offset = drag.startOffset + dy / room * max;
    } else if (drag.moved) {
      scroll.offset = drag.startOffset - dy;
    }
  }
  let tap = null;
  if (drag && (release || !held)) {
    if (drag.mode === 'content' && !drag.moved) tap = drag.origin;
    scroll.drag = null;
  }
  if (wheel && hover && within(hover, scrollArea(view))) scroll.offset += wheel * UI.scroll.wheelScale;
  clampOffset(scroll, view, contentHeight);
  return tap;
}

// 讓 [top, top + height) 這一段（相對清單頂端）出現在畫面裡，鍵盤移動游標時用。
export function revealRange(scroll, view, contentHeight, top, height) {
  if (top < scroll.offset) scroll.offset = top;
  if (top + height > scroll.offset + view.height) scroll.offset = top + height - view.height;
  clampOffset(scroll, view, contentHeight);
}

// 把清單內容裁在 view 裡面畫：draw(ctx, 往上捲了多少)，然後畫拉桿。
export function drawScroll(ctx, scroll, view, contentHeight, draw) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(view.x - 2, view.y, view.width + 4, view.height);
  ctx.clip();
  draw(ctx, scroll.offset);
  ctx.restore();
  const knob = thumb(scroll, view, contentHeight);
  if (!knob) return;
  const bar = track(view);
  roundedRect(ctx, bar.x, bar.y, bar.width, bar.height, bar.width / 2, COLORS.panelLight);
  roundedRect(ctx, knob.x, knob.y, knob.width, knob.height, knob.width / 2, scroll.drag?.mode === 'thumb' ? COLORS.selected : COLORS.line);
}
