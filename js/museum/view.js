// 진열장 자세히 보기: 어두운 배경, 조명 아래 떠 있는 수집품, 가끔 반짝임(pixelfx).
import { createFx } from "../vendor/pixelfx/core/index.js";
import * as burst from "../vendor/pixelfx/fx/pickups/collect-burst.js";
import { blit, W, H } from "../core/screen.js";
import { itemSprite } from "../gfx/items/minerals.js";
import { BY_ID as MINERAL_BY_ID, RARITY } from "../../data/catalog.js";
import { box, text, UI, stars, wrap, textWidth } from "../ui/widgets.js";
import { sfx } from "../core/audio.js";

const CX = 160, CY = 74;

export class ViewScene {
  constructor(game, item, { onClose = null } = {}) {
    this.item = item;
    this.m = MINERAL_BY_ID[item.m];
    this.onClose = onClose;
    this.modal = true;
    this.t = 0;
    this.next = 0.4;
    this.fx = [];
  }
  update(game, dt, input) {
    this.t += dt;
    for (const f of this.fx) f.update(dt);
    this.fx = this.fx.filter((f) => !f.done());
    if (this.t > this.next) {
      this.next = this.t + 2.6;
      this.fx.push(createFx(burst, { x: CX + ((this.t * 37) % 20) - 10, y: CY + 12, seed: Math.floor(this.t), palette: RARITY[this.m.rarity].beam }));
    }
    if (this.t > 0.3 && (input.hit("ok") || input.hit("cancel") || input.hit("esc") || input.pointer.released)) {
      this.dead = true;
      sfx("cancel");
      this.onClose && this.onClose();
    }
  }
  draw(game, frame, p) {
    game.screen.dim(0.22);
    p.reset().place(0, 0);
    // 위에서 내려오는 조명: 빛 버퍼로 부드럽게
    for (let y = 0; y < CY + 30; y += 6) p.glow(CX, y, 10 + y * 0.25, 0xff6a8aa8, 0.12);
    // 받침대
    for (let x = -26; x <= 26; x++) for (let y = -4; y <= 4; y++) if ((x / 26) ** 2 + (y / 4) ** 2 <= 1) p.dot(CX + x, CY + 34 + y, y < 0 ? 0xff4a3a3a : 0xff2e2426);
    p.glow(CX, CY + 33, 30, 0xff8ab0d0, 0.3);
    p.glow(CX, CY, 40, 0xffb0c8e0, 0.22);
    const spr = itemSprite(this.item, 48);
    blit(frame, spr, CX - 24, CY - 24 + Math.round(Math.sin(game.t * 1.8) * 2));
    for (const f of this.fx) f.draw(frame);
    const m = this.m;
    box(frame, 40, H - 62, W - 80, 56);
    text(frame, m.name, 50, H - 56, UI.text);
    text(frame, RARITY[m.rarity].name, 50 + textWidth(m.name) + 6, H - 54, UI.rarity[m.rarity], { font: "small" });
    stars(frame, this.item.stars || 1, W - 70, H - 53);
    const lines = wrap(m.intro, W - 100, "small");
    lines.slice(0, 2).forEach((ln, i) => text(frame, ln, 50, H - 38 + i * 12, UI.dim, { font: "small" }));
  }
}
