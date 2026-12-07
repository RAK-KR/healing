// 판매함: 가방에서 팔 물건을 골라 넣으면 다음 날 아침에 코인이 들어옵니다. 상인은 없습니다.
import { W, H, fillRect } from "../core/screen.js";
import { BY_ID as MINERAL_BY_ID } from "../../data/catalog.js";
import { box, text, UI, ListMenu, coinIcon } from "../ui/widgets.js";
import { ItemGrid, itemInfo } from "../ui/bag.js";
import { Dialog } from "../ui/dialog.js";
import { sfx } from "../core/audio.js";

/** 아침 정산: 판매함 안 물건값을 더하고 비움. 번 코인을 돌려줌. */
export function settleSellbox(state, priceOf) {
  const sum = state.sell.reduce((a, it) => a + priceOf(it), 0);
  const n = state.sell.length;
  state.coins += sum;
  state.sell = [];
  return { sum, n };
}

export class SellScene {
  constructor(game) {
    this.modal = true;
    this.marks = [];
    this.grid = new ItemGrid(game.state.bag, 14, 38, { marks: this.marks, size: game.bagSize() });
    this.focus = "grid";
    this.menu = new ListMenu([{ label: "넣기" }, { label: "중복품 고르기" }, { label: "닫기" }], {
      x: 160, y: 118, w: 100, cancelable: true,
      onPick: (i) => this.button(game, i),
      onCancel: () => (this.focus = "grid"),
    });
  }
  sellable(it) {
    return it && it.t !== "rough";
  }
  button(game, i) {
    if (i === 0) this.commit(game);
    else if (i === 1) {
      // 이미 박물관에 있는 것만 모두 고름 (별 3개짜리는 빼고)
      const bag = game.state.bag;
      for (let k = 0; k < bag.length; k++) {
        const it = bag[k];
        this.marks[k] = !!(this.sellable(it) && it.t === "min" && game.state.donated[it.m] && it.stars < 3);
      }
      sfx("ok");
    } else this.close();
  }
  commit(game) {
    const bag = game.state.bag;
    const pick = bag.map((it, k) => (this.marks[k] ? it : null)).filter(Boolean);
    if (!pick.length) {
      sfx("bump");
      return;
    }
    const notIn = pick.filter((it) => !game.state.donated[it.m]);
    const go = () => {
      for (const it of pick) {
        bag.splice(bag.indexOf(it), 1);
        game.state.sell.push(it);
      }
      this.marks.length = 0;
      sfx("coin");
      game.toast(`판매함에 ${pick.length}개 넣었어요. 내일 아침에 정산돼요.`);
      game.save();
    };
    if (notIn.length) {
      game.push(new Dialog(`아직 박물관에 없는 물건이 ${notIn.length}개 있어요. 그래도 팔까요?`, { choices: ["팔기", "그만두기"], onPick: (i) => i === 0 && go() }));
    } else go();
  }
  close() {
    this.dead = true;
    sfx("cancel");
  }
  update(game, dt, input) {
    if (this.focus === "menu") {
      this.menu.update(input, sfx);
      return;
    }
    const pt = input.pointer;
    if ((pt.moved || pt.pressed) && this.menu.rowAt(pt.x, pt.y) >= 0) {
      this.focus = "menu";
      return;
    }
    const r = this.grid.update(input);
    const bag = game.state.bag;
    if (input.hit("ok") || r === "click") {
      const k = this.grid.sel;
      if (this.sellable(bag[k])) {
        this.marks[k] = !this.marks[k];
        sfx("cursor");
      } else sfx("bump");
    }
    if (input.hit("cancel") || input.hit("esc")) {
      this.focus = "menu";
      sfx("cursor");
    }
  }
  draw(game, frame) {
    game.screen.dim(0.45);
    box(frame, 6, 8, W - 12, H - 16);
    text(frame, "판매함", 16, 14, UI.gold);
    text(frame, "팔 물건을 고르세요", 62, 16, UI.dim, { font: "small" });
    this.grid.draw(frame, game.t);
    const bag = game.state.bag;
    let n = 0, sum = 0;
    bag.forEach((it, k) => {
      if (this.marks[k]) (n++, (sum += game.priceOf(it)));
    });
    itemInfo(frame, game, bag[this.grid.sel], 160, 14, 140);
    // 아래 합계
    text(frame, `고른 물건 ${n}개`, 16, 112, UI.text, { font: "small" });
    coinIcon(frame, 16, 128);
    text(frame, `${sum}`, 25, 125, UI.gold, { font: "small" });
    text(frame, `판매함 안: ${game.state.sell.length}개`, 16, 142, UI.dim, { font: "small" });
    text(frame, "내일 아침 정산", 16, 154, UI.dim, { font: "small" });
    if (this.focus === "menu") this.menu.draw(frame);
    else {
      this.menu.sel = -1;
      this.menu.draw(frame);
      this.menu.sel = 0;
    }
    text(frame, "Z 고르기 · X 버튼으로", W - 14, H - 20, UI.dim, { font: "small", align: "right" });
  }
}

export { MINERAL_BY_ID, fillRect };
