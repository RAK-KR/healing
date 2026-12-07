// 가방: 6×3칸. 칸을 고르면 오른쪽에 이름·등급·값·박물관에 있는지.
import { blit, W, H, fillRect } from "../core/screen.js";
import { itemSprite } from "../gfx/items/minerals.js";
import { BY_ID as MINERAL_BY_ID, RARITY } from "../../data/catalog.js";
import { box, text, UI, stars, coinIcon, textWidth } from "./widgets.js";
import { sfx } from "../core/audio.js";

export const BAG_SIZE = 18;
const COLS = 6, CELL = 22;

export function itemName(it) {
  const m = MINERAL_BY_ID[it.m];
  if (it.t === "rough") return it.size === "L" ? "큰 원석" : it.size === "M" ? "보통 원석" : "작은 원석";
  if (it.t === "raw") return m.name + " 원석";
  if (it.t === "frough") return "화석 덩어리";
  return m.name;
}

/** 칸 고르기 (가방·판매함 공용). */
export class ItemGrid {
  constructor(items, x, y, { marks = null, size = BAG_SIZE } = {}) {
    Object.assign(this, { items, x, y, marks, size });
    this.sel = 0;
  }
  cellAt(px, py) {
    const cx = Math.floor((px - this.x) / CELL), cy = Math.floor((py - this.y) / CELL);
    if (cx < 0 || cy < 0 || cx >= COLS || px < this.x || py < this.y) return -1;
    const i = cy * COLS + cx;
    return i < this.size ? i : -1;
  }
  update(input) {
    const n = this.size;
    let moved = false;
    if (input.hit("left")) (this.sel = (this.sel + n - 1) % n), (moved = true);
    if (input.hit("right")) (this.sel = (this.sel + 1) % n), (moved = true);
    if (input.hit("up")) (this.sel = (this.sel + n - COLS) % n), (moved = true);
    if (input.hit("down")) (this.sel = (this.sel + COLS) % n), (moved = true);
    if (moved) sfx("cursor");
    const pt = input.pointer;
    if (pt.moved || pt.pressed || pt.released) {
      const c = this.cellAt(pt.x, pt.y);
      if (c >= 0) this.sel = c;
      if (pt.released && c >= 0) return "click";
    }
    return null;
  }
  draw(frame, t) {
    for (let i = 0; i < this.size; i++) {
      const cx = this.x + (i % COLS) * CELL, cy = this.y + Math.floor(i / COLS) * CELL;
      const on = i === this.sel;
      fillRect(frame, cx + 1, cy + 1, CELL - 2, CELL - 2, on ? UI.sel : UI.fill2);
      if (this.marks && this.marks[i]) {
        fillRect(frame, cx + 1, cy + 1, CELL - 2, CELL - 2, UI.gold, 0.35);
      }
      if (on) {
        fillRect(frame, cx, cy, CELL, 1, UI.gold);
        fillRect(frame, cx, cy + CELL - 1, CELL, 1, UI.gold);
        fillRect(frame, cx, cy, 1, CELL, UI.gold);
        fillRect(frame, cx + CELL - 1, cy, 1, CELL, UI.gold);
      }
      const it = this.items[i];
      if (it) blit(frame, itemSprite(it, 16), cx + 3, cy + 3 + (on ? Math.round(Math.sin(t * 6)) : 0));
      if (this.marks && this.marks[i]) {
        // 작은 체크 표시
        for (const [dx, dy] of [[0, 2], [1, 3], [2, 4], [3, 3], [4, 2], [5, 1], [6, 0]]) fillRect(frame, cx + CELL - 9 + dx, cy + CELL - 8 + dy, 1, 2, UI.gold);
      }
    }
  }
}

/** 오른쪽 정보 칸 */
export function itemInfo(frame, game, it, x, y, w) {
  if (!it) {
    text(frame, "빈 칸", x, y, UI.dim);
    return;
  }
  const m = MINERAL_BY_ID[it.m];
  blit(frame, itemSprite(it, 48), x + Math.floor((w - 48) / 2), y);
  y += 50;
  text(frame, itemName(it), x, y, UI.text);
  y += 15;
  if (it.t === "rough" || it.t === "frough") {
    text(frame, it.t === "rough" ? "감정대에서 감정하면" : "감정대에서 흙을 털면", x, y, UI.dim, { font: "small" });
    text(frame, "정체를 알 수 있어요", x, y + 11, UI.dim, { font: "small" });
    return;
  }
  text(frame, RARITY[m.rarity].name, x, y, UI.rarity[m.rarity], { font: "small" });
  if (it.t === "min") stars(frame, it.stars, x + textWidth(RARITY[m.rarity].name, "small") + 6, y + 3);
  y += 13;
  coinIcon(frame, x, y + 3);
  text(frame, `${game.priceOf(it)}`, x + 9, y, UI.gold, { font: "small" });
  y += 12;
  const where = it.t === "raw" ? "연마대에서 깎기" : game.state.donated[m.id] ? "박물관에 있음" : m.hall === "fossil" && !game.state.built.fossil ? "화석관을 지으면 기증" : "아직 박물관에 없음";
  text(frame, where, x, y, game.state.donated[m.id] || it.t === "raw" ? UI.dim : UI.ok, { font: "small" });
}

export class BagScene {
  constructor(game) {
    this.modal = true;
    this.grid = new ItemGrid(game.state.bag, 14, 38, { size: game.bagSize() });
  }
  update(game, dt, input) {
    this.grid.update(input);
    if (input.hit("bag") || input.hit("cancel") || input.hit("esc")) {
      this.dead = true;
      sfx("cancel");
    }
  }
  draw(game, frame) {
    game.screen.dim(0.45);
    box(frame, 6, 8, W - 12, H - 16);
    text(frame, "가방", 16, 14, UI.gold);
    text(frame, `${game.state.bag.length}/${game.bagSize()}`, 14 + COLS * CELL, 16, UI.dim, { font: "small", align: "right" });
    this.grid.draw(frame, game.t);
    itemInfo(frame, game, game.state.bag[this.grid.sel], 160, 20, 140);
    text(frame, "Tab·X 닫기", W - 14, H - 20, UI.dim, { font: "small", align: "right" });
  }
}
