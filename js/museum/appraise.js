// 감정대: 원석을 하나씩 올려 정체를 확인합니다.
// 흔들림 → 금 → 겉껍질이 터짐 → 희귀도 색 빛기둥(pixelfx) 속에서 광물이 떠오름 → 기증/판매함/가방 고르기.
import { createFx } from "../vendor/pixelfx/core/index.js";
import * as beam from "../vendor/pixelfx/fx/pickups/appraise-beam.js";
import * as poof from "../vendor/pixelfx/fx/spawn/poof.js";
import * as burst from "../vendor/pixelfx/fx/pickups/collect-burst.js";
import { blit, W, H } from "../core/screen.js";
import { roughSprite, itemSprite } from "../gfx/items/minerals.js";
import { MINERAL_BY_ID, RARITY } from "../../data/minerals.js";
import { box, text, UI, ListMenu, stars, josa } from "../ui/widgets.js";
import { sfx } from "../core/audio.js";
import { hash } from "../core/rng.js";

const CX = 160, FLOOR = 132;
const DUST = ["#2b2622", "#4a433d", "#6b625a", "#8e857a", "#b3aa9e", "#d6cfc4", "#f2ede6"];

export class AppraiseScene {
  /** queue: 가방 안 원석들의 참조 목록 */
  constructor(game, queue, onDone) {
    this.game = game;
    this.queue = queue;
    this.onDone = onDone;
    this.modal = true;
    this.next();
  }
  next() {
    this.cur = this.queue.shift();
    if (!this.cur) {
      this.dead = true;
      this.onDone && this.onDone();
      return;
    }
    this.phase = "shake";
    this.t = 0;
    this.fx = [];
    this.menu = null;
    this.beamFx = null;
    const g = this.game, it = this.cur, m = MINERAL_BY_ID[it.m];
    // 결과 물건: 보석류는 깎기 전 원석(raw), 나머지는 바로 광물(별은 원석 크기로)
    const r = hash(g.state.seed, it.seed | 0, 5);
    const stars = it.size === "L" ? (r < 0.5 ? 3 : 2) : it.size === "M" ? (r < 0.75 ? 2 : r < 0.85 ? 3 : 1) : r < 0.3 ? 2 : 1;
    this.result = m.cut ? { t: "raw", m: m.id, size: it.size, seed: it.seed } : { t: "min", m: m.id, stars };
    this.isNew = !g.state.donated[m.id] && !g.state.flags["seen_" + m.id];
  }
  update(game, dt, input) {
    this.t += dt;
    for (const f of this.fx) f.update(dt);
    this.fx = this.fx.filter((f) => !f.done());
    if (this.beamFx) this.beamFx.update(dt);
    if (this.phase === "shake" && (this.t > 0.9 || (this.t > 0.3 && (input.hit("ok") || input.pointer.released)))) {
      this.phase = "crack";
      this.t = 0;
      sfx("crack");
    } else if (this.phase === "crack" && this.t > 0.45) {
      this.phase = "reveal";
      this.t = 0;
      const m = MINERAL_BY_ID[this.cur.m];
      this.fx.push(createFx(poof, { x: CX, y: FLOOR - 8, seed: 7, palette: DUST }));
      this.fx.push(createFx(burst, { x: CX, y: FLOOR - 16, seed: 2, palette: RARITY[m.rarity].beam }));
      this.beamFx = createFx(beam, { x: CX, y: FLOOR + 6, palette: RARITY[m.rarity].beam, seed: 4 });
      sfx(m.rarity >= 2 ? "rare" : "chime");
      game.state.flags["seen_" + m.id] = true;
      // 가방 안의 원석을 결과물로 바꿈
      const bag = game.state.bag, i = bag.indexOf(this.cur);
      if (i >= 0) bag[i] = this.result;
      this.held = this.result;
    } else if (this.phase === "reveal" && this.t > 0.9) {
      this.phase = "choose";
      this.makeMenu(game);
    } else if (this.phase === "choose" && this.menu) {
      this.menu.update(input, sfx);
    }
  }
  makeMenu(game) {
    const it = this.held, m = MINERAL_BY_ID[it.m];
    const opts = [];
    if (it.t === "raw") opts.push({ label: "지금 깎기", id: "cut" });
    else if (!game.state.donated[m.id]) opts.push({ label: "기증하기", id: "donate" });
    opts.push({ label: "판매함에 넣기", id: "sell", sub: game.priceOf(it) + "코인" });
    opts.push({ label: "가방에 두기", id: "keep" });
    this.menu = new ListMenu(opts, {
      x: W - 150, y: 96, w: 142,
      onPick: (i) => this.pick(game, opts[i].id),
      onCancel: () => this.pick(game, "keep"),
    });
  }
  pick(game, id) {
    const it = this.held;
    this.menu = null;
    if (id === "donate") game.donate(it);
    else if (id === "sell") game.toSellbox(it);
    else if (id === "cut") {
      this.phase = "wait";
      game.openCut(it, () => this.next());
      return;
    }
    this.next();
  }
  draw(game, frame, p) {
    if (this.phase === "wait") return; // 깎는 화면이 위에 떠 있음
    game.screen.dim(0.3);
    p.reset().place(0, 0);
    // 감정대 위 받침
    for (let x = -34; x <= 34; x++) for (let y = -5; y <= 5; y++) if ((x / 34) ** 2 + (y / 5) ** 2 <= 1) p.dot(CX + x, FLOOR + 6 + y, 0xff3a3040, 0.9);
    if (this.beamFx) this.beamFx.draw(frame, "back");
    const m = MINERAL_BY_ID[this.cur.m];
    if (this.phase === "shake" || this.phase === "crack") {
      const spr = roughSprite(this.cur.size, 48);
      const sx = this.phase === "shake" ? Math.round(Math.sin(this.t * 40) * (this.t * 2)) : 0;
      blit(frame, spr, CX - 24 + sx, FLOOR - 44);
      if (this.phase === "crack") {
        const k = Math.min(1, this.t / 0.4);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + 0.4, len = 4 + k * 14;
          p.glowLine(CX, FLOOR - 22, CX + Math.cos(a) * len, FLOOR - 22 + Math.sin(a) * len * 0.8, 2, 0xffd8f0ff, 0.5);
          p.line(CX, FLOOR - 22, CX + Math.cos(a) * len, FLOOR - 22 + Math.sin(a) * len * 0.8, 0xfff6fbff);
        }
      }
    } else if (this.held) {
      const spr = itemSprite(this.held, 48);
      const rise = Math.min(1, this.t / 0.6);
      const bob = this.phase === "reveal" ? 0 : Math.round(Math.sin(game.t * 2) * 2);
      blit(frame, spr, CX - 24, FLOOR - 44 - Math.round(rise * 14) + bob);
    }
    if (this.beamFx) this.beamFx.draw(frame, "front");
    for (const f of this.fx) f.draw(frame);

    if (this.phase === "shake") text(frame, "원석을 감정하는 중...", CX, 14, UI.dim, { align: "center" });
    if ((this.phase === "reveal" && this.t > 0.3) || this.phase === "choose" || this.phase === "wait") {
      const it = this.held;
      box(frame, 8, 8, 150, it.t === "raw" ? 62 : 54);
      text(frame, m.name, 16, 13, UI.text);
      text(frame, RARITY[m.rarity].name, 16, 28, UI.rarity[m.rarity], { font: "small" });
      if (it.t === "min") stars(frame, it.stars, 60, 31);
      if (this.isNew) text(frame, "새로 발견!", 150, 14, UI.gold, { font: "small", align: "right" });
      text(frame, it.t === "raw" ? "깎기 전 보석 원석" : (game.state.donated[m.id] ? "박물관에 있음" : "아직 박물관에 없음"), 16, 42, UI.dim, { font: "small" });
      if (it.t === "raw") text(frame, "연마대에서 깎아야 전시돼요", 16, 54, UI.dim, { font: "small" });
    }
    if (this.menu) this.menu.draw(frame);
    if (this.queue.length && this.phase !== "wait") text(frame, `남은 원석 ${this.queue.length}개`, W - 10, 8, UI.dim, { font: "small", align: "right" });
  }
}

export { josa };
