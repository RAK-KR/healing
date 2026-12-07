// 창고(박물관 입구 홀): 가방과 창고 사이에 물건을 옮깁니다. Tab(또는 탭 버튼)으로 가방 쪽 / 창고 쪽 바꾸기.
import { W, H, fillRect } from "../core/screen.js";
import { box, text, UI } from "./widgets.js";
import { ItemGrid, itemInfo } from "./bag.js";
import { sfx } from "../core/audio.js";

export const STORAGE_SIZE = 30;

export class StorageScene {
  constructor(game) {
    this.modal = true;
    this.side = "bag";
    this.make(game);
  }
  make(game) {
    const st = game.state;
    this.grid = this.side === "bag" ? new ItemGrid(st.bag, 14, 40, { size: game.bagSize() }) : new ItemGrid(st.storage, 14, 40, { size: STORAGE_SIZE });
  }
  update(game, dt, input) {
    const st = game.state;
    const pt = input.pointer;
    if (pt.released && pt.y >= 14 && pt.y < 30) {
      if (pt.x >= 14 && pt.x < 74) this.switchTo(game, "bag");
      else if (pt.x >= 78 && pt.x < 138) this.switchTo(game, "storage");
    }
    if (input.hit("bag")) this.switchTo(game, this.side === "bag" ? "storage" : "bag");
    const r = this.grid.update(input);
    if (input.hit("ok") || r === "click") {
      const from = this.side === "bag" ? st.bag : st.storage, to = this.side === "bag" ? st.storage : st.bag;
      const cap = this.side === "bag" ? STORAGE_SIZE : game.bagSize();
      const it = from[this.grid.sel];
      if (!it) return sfx("bump");
      if (to.length >= cap) {
        game.toast(this.side === "bag" ? "창고가 가득 찼어요." : "가방이 가득 찼어요.");
        return sfx("bump");
      }
      from.splice(this.grid.sel, 1);
      to.push(it);
      sfx("ok");
      game.save();
    }
    if (input.hit("cancel") || input.hit("esc")) {
      this.dead = true;
      sfx("cancel");
    }
  }
  switchTo(game, side) {
    if (this.side === side) return;
    this.side = side;
    this.make(game);
    sfx("cursor");
  }
  draw(game, frame) {
    game.screen.dim(0.45);
    box(frame, 6, 8, W - 12, H - 16);
    const st = game.state;
    for (const [i, side, label] of [[0, "bag", `가방 ${st.bag.length}/${game.bagSize()}`], [1, "storage", `창고 ${st.storage.length}/${STORAGE_SIZE}`]]) {
      const x = 14 + i * 64, on = this.side === side;
      fillRect(frame, x, 14, 60, 16, on ? UI.sel : UI.fill2);
      if (on) fillRect(frame, x, 29, 60, 1, UI.gold);
      text(frame, label, x + 30, 17, on ? UI.gold : UI.dim, { font: "small", align: "center" });
    }
    this.grid.draw(frame, game.t);
    const list = this.side === "bag" ? st.bag : st.storage;
    itemInfo(frame, game, list[this.grid.sel], 160, 20, 140);
    text(frame, this.side === "bag" ? "Z: 창고로 옮기기" : "Z: 가방으로 옮기기", 160, H - 34, UI.text, { font: "small" });
    text(frame, "Tab: 가방/창고 바꾸기 · X 닫기", 160, H - 22, UI.dim, { font: "small" });
  }
}
