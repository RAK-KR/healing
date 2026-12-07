// UI 공통: 색, 창, 별, 조사(을/를), 목록 고르기.
import { panel, fillRect, blit } from "../core/screen.js";
import { drawText, textWidth, wrap, lineHeight } from "../core/text.js";
import { C } from "../gfx/sprite.js";

export const UI = {
  fill: C("#2a2430"), fill2: C("#383040"), edge: C("#a8916e"), edgeDim: C("#6e6052"),
  text: C("#efe6d4"), dim: C("#a89c8c"), gold: C("#e3b35a"), shadow: C("#16121a"),
  ok: C("#9fcf8a"), warn: C("#e08a7a"), sel: C("#4a3f52"),
  rarity: [C("#c8c4bc"), C("#7cb4e0"), C("#b48ce0"), C("#e8c05a")],
};

export function box(frame, x, y, w, h, a = 0.94) {
  panel(frame, x, y, w, h, UI.fill, UI.edge, a);
  fillRect(frame, x + 2, y + 1, w - 4, 1, UI.fill2, a);
}

export function text(frame, s, x, y, c = UI.text, opts = {}) {
  return drawText(frame, s, x, y, c, { shadow: UI.shadow, ...opts });
}

/** 별 n개 (최대 3), 빈 별은 어둡게. */
const STAR = ["..o..", ".ooo.", "ooooo", ".ooo.", ".o.o."];
export function stars(frame, n, x, y, max = 3) {
  for (let i = 0; i < max; i++) {
    const c = i < n ? UI.gold : UI.edgeDim;
    for (let r = 0; r < 5; r++) for (let q = 0; q < 5; q++) if (STAR[r][q] === "o") fillRect(frame, x + i * 7 + q, y + r, 1, 1, c);
  }
  return max * 7;
}

/** 받침 있는 글자인지 보고 조사 고르기: josa("석영", "을", "를") → "석영을" */
export function josa(word, a, b) {
  const ch = word.charCodeAt(word.length - 1);
  if (ch < 0xac00 || ch > 0xd7a3) return word + b;
  return word + ((ch - 0xac00) % 28 ? a : b);
}

/** 코인 그림 (작은 동전) */
export function coinIcon(frame, x, y) {
  fillRect(frame, x + 1, y, 4, 6, C("#b8913c"));
  fillRect(frame, x, y + 1, 6, 4, C("#b8913c"));
  fillRect(frame, x + 1, y + 1, 4, 4, C("#e3b35a"));
  fillRect(frame, x + 2, y + 1, 1, 1, C("#f2dc94"));
  fillRect(frame, x + 3, y + 2, 1, 2, C("#b8913c"));
}

/**
 * 세로 목록 고르기. items: [{ label, sub?, disabled? }]
 * 키보드 위/아래, 마우스 올리기·누르기 모두 됨. 고르면 onPick(index), 취소면 onCancel().
 */
export class ListMenu {
  constructor(items, { x, y, w, title = null, onPick, onCancel, rowH = 15, cancelable = true } = {}) {
    Object.assign(this, { items, x, y, w, title, onPick, onCancel, rowH, cancelable });
    this.sel = Math.max(0, items.findIndex((it) => !it.disabled));
    this.h = items.length * rowH + 8 + (title ? 16 : 0);
  }
  rowAt(px, py) {
    const top = this.y + 4 + (this.title ? 16 : 0);
    if (px < this.x || px > this.x + this.w || py < top) return -1;
    const i = Math.floor((py - top) / this.rowH);
    return i >= 0 && i < this.items.length ? i : -1;
  }
  update(input, sfx) {
    const n = this.items.length;
    if (this.sel < 0 || this.sel >= n) this.sel = 0;
    const move = (d) => {
      for (let k = 0; k < n; k++) {
        this.sel = (this.sel + d + n) % n;
        if (!this.items[this.sel].disabled) break;
      }
      sfx("cursor");
    };
    if (input.hit("up")) move(-1);
    if (input.hit("down")) move(1);
    const pt = input.pointer;
    if (pt.moved || pt.pressed) {
      const r = this.rowAt(pt.x, pt.y);
      if (r >= 0 && !this.items[r].disabled && r !== this.sel) this.sel = r;
    }
    if (pt.released) {
      const r = this.rowAt(pt.x, pt.y);
      if (r >= 0 && !this.items[r].disabled) {
        this.sel = r;
        sfx("ok");
        this.onPick && this.onPick(r);
        return;
      }
    }
    if (input.hit("ok") && !this.items[this.sel].disabled) {
      sfx("ok");
      this.onPick && this.onPick(this.sel);
      return;
    }
    if (this.cancelable && (input.hit("cancel") || input.hit("esc"))) {
      sfx("cancel");
      this.onCancel && this.onCancel();
    }
  }
  draw(frame) {
    box(frame, this.x, this.y, this.w, this.h);
    let y = this.y + 4;
    if (this.title) {
      text(frame, this.title, this.x + 8, y, UI.gold);
      y += 16;
    }
    this.items.forEach((it, i) => {
      if (i === this.sel) fillRect(frame, this.x + 3, y, this.w - 6, this.rowH - 1, UI.sel);
      if (i === this.sel) text(frame, "▶", this.x + 5, y + 1, UI.gold, { font: "small" });
      text(frame, it.label, this.x + 14, y + 1, it.disabled ? UI.dim : UI.text);
      if (it.sub) text(frame, it.sub, this.x + this.w - 7, y + 2, UI.dim, { font: "small", align: "right" });
      y += this.rowH;
    });
  }
}

export { wrap, textWidth, lineHeight, fillRect, blit };
