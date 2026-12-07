// 아래쪽 글상자. 글자가 한 자씩 나오고, Z(또는 누르기)로 넘깁니다. 고르기가 있으면 오른쪽 위에 목록.
import { box, text, UI, ListMenu, wrap } from "./widgets.js";
import { W, H } from "../core/screen.js";
import { sfx } from "../core/audio.js";

export class Dialog {
  /** pages: 문자열 또는 문자열 배열. choices: ["예", "아니요"], onPick(i), onClose() */
  constructor(pages, { choices = null, onPick = null, onClose = null, title = null } = {}) {
    // 한 쪽에 세 줄까지: 넘치면 다음 쪽으로 나눔
    const raw = Array.isArray(pages) ? pages : [pages];
    this.pages = [];
    for (const pg of raw) {
      const lines = wrap(pg, W - 36);
      for (let i = 0; i < lines.length; i += 3) this.pages.push(lines.slice(i, i + 3));
    }
    this.light = true;
    this.page = 0;
    this.shown = 0;
    this.choices = choices;
    this.onPick = onPick;
    this.onClose = onClose;
    this.title = title;
    this.modal = true;
    this.menu = null;
    this.layout();
  }
  layout() {
    this.lines = this.pages[this.page];
    this.total = this.lines.join("").length;
    this.shown = 0;
  }
  update(game, dt, input) {
    if (this.menu) {
      this.menu.update(input, sfx);
      return;
    }
    this.shown = Math.min(this.total, this.shown + dt * 70);
    const go = input.hit("ok") || input.pointer.released || input.hit("cancel");
    if (!go) return;
    if (this.shown < this.total) {
      this.shown = this.total;
      return;
    }
    if (this.page < this.pages.length - 1) {
      this.page++;
      this.layout();
      sfx("cursor");
      return;
    }
    if (this.choices) {
      const items = this.choices.map((c) => (typeof c === "string" ? { label: c } : c));
      const w = Math.max(...items.map((c) => c.label.length * 11 + 34), 84);
      this.menu = new ListMenu(items, {
        x: W - w - 8, y: H - 62 - items.length * 15 - 10, w,
        onPick: (i) => this.close(i),
        onCancel: () => this.close(items.length - 1),
      });
      return;
    }
    this.close(-1);
  }
  close(i) {
    this.dead = true;
    if (i >= 0 && this.onPick) this.onPick(i);
    if (this.onClose) this.onClose(i);
  }
  draw(game, frame) {
    const y0 = H - 60;
    box(frame, 8, y0, W - 16, 54);
    if (this.title) text(frame, this.title, 16, y0 - 2 - 12, UI.gold);
    let left = Math.floor(this.shown), y = y0 + 7;
    for (const ln of this.lines) {
      if (left <= 0) break;
      const part = ln.slice(0, left);
      text(frame, part, 18, y);
      left -= ln.length;
      y += 14;
    }
    if (this.shown >= this.total && !this.menu && Math.floor(game.t * 3) % 2) text(frame, "▼", W - 24, y0 + 40, UI.gold, { font: "small" });
    if (this.menu) this.menu.draw(frame);
  }
}
