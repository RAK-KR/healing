// 화석 흙 털기 (감정대). 마우스·손가락으로 문지르거나, 방향키로 붓을 옮기며 Z를 누르고 있으면 흙이 털립니다.
// 드러난 뼈 위를 너무 오래 문지르면 긁힌 자국이 생겨서 별이 줄어요. 흙만 골라 털면 별 3개.
// "한 번에 털기"는 별 2개.
import { createFx } from "../vendor/pixelfx/core/index.js";
import * as beam from "../vendor/pixelfx/fx/pickups/appraise-beam.js";
import * as poof from "../vendor/pixelfx/fx/spawn/poof.js";
import * as burst from "../vendor/pixelfx/fx/pickups/collect-burst.js";
import { blit, W, H, fillRect } from "../core/screen.js";
import { hash, valueNoise } from "../core/rng.js";
import { upscale, C } from "../gfx/sprite.js";
import { fossilSprite } from "../gfx/items/fossils.js";
import { BY_ID, RARITY } from "../../data/catalog.js";
import { box, text, UI, ListMenu, stars } from "../ui/widgets.js";
import { sfx } from "../core/audio.js";

const S = 96, OX = 160 - 48 - 30, OY = 34; // 확대된 화석 그림 자리 (왼쪽으로 조금)
const DIRT = [0xff28333e, 0xff304050, 0xff3a4e62, 0xff466078, 0xff587390].map((c) => c); // ABGR (갈색 흙)
const DIRT_C = [C("#3e3128"), C("#54443a"), C("#6b5a4c"), C("#857262"), C("#9e8a76")];

export class BrushScene {
  constructor(game, item, onDone) {
    this.game = game;
    this.item = item;
    this.onDone = onDone;
    this.modal = true;
    this.f = BY_ID[item.m];
    this.spr = upscale(fossilSprite(item.m, 48), 2);
    // 흙: 그림이 있는 곳과 둘레를 모두 덮음. 굳은 흙(2)은 두 번 문질러야 털림.
    this.dirt = new Float32Array(S * S);
    this.wear = new Float32Array(S * S);
    this.scratch = new Uint8Array(S * S);
    const seed = item.seed || 7;
    let total = 0;
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const i = y * S + x, has = this.spr.data[i] >>> 24;
        const edge = Math.hypot(x - 48, (y - 50) * 1.1) < 46 + valueNoise(x / 8, y / 8, seed) * 6;
        if (!has && !edge) continue;
        this.dirt[i] = valueNoise(x / 12, y / 12, seed + 3) > 0.62 ? 2 : 1;
        if (has) total++;
      }
    this.total = total;
    this.cx = 48;
    this.cy = 48;
    this.radius = game.state.tools.brush >= 2 ? 10 : 7;
    this.scratches = 0;
    this.phase = "brush";
    this.t = 0;
    this.fx = [];
    this.dust = 0;
    this.buttons = new ListMenu([{ label: "한 번에 털기" }, { label: "그만두기" }], { x: W - 110, y: 118, w: 102, cancelable: false, onPick: (i) => (i === 0 ? this.finish(2, true) : this.quit()) });
    this.focus = "brush";
  }
  progress() {
    let left = 0;
    for (let i = 0; i < S * S; i++) if (this.dirt[i] > 0 && this.spr.data[i] >>> 24) left++;
    return 1 - left / Math.max(1, this.total);
  }
  brushAt(bx, by, dt) {
    const r = this.radius;
    let cleared = 0;
    for (let y = Math.floor(by - r); y <= by + r; y++)
      for (let x = Math.floor(bx - r); x <= bx + r; x++) {
        if (x < 0 || y < 0 || x >= S || y >= S) continue;
        if ((x - bx) ** 2 + (y - by) ** 2 > r * r) continue;
        const i = y * S + x;
        if (this.dirt[i] > 0) {
          this.dirt[i] = Math.max(0, this.dirt[i] - dt * 18);
          cleared++;
        } else if (this.spr.data[i] >>> 24) {
          // 드러난 뼈를 계속 문지르면 닳아서 긁힘
          this.wear[i] += dt;
          if (this.wear[i] > 0.7 && !this.scratch[i]) {
            this.scratch[i] = 1;
            this.scratches++;
          }
        }
      }
    this.dust += cleared;
  }
  starsNow() {
    return this.scratches <= 25 ? 3 : this.scratches <= 90 ? 2 : 1;
  }
  finish(n, auto = false) {
    this.phase = "reveal";
    this.t = 0;
    this.dirt.fill(0);
    this.resultStars = n;
    this.auto = auto;
    this.item.t = "min";
    this.item.stars = n;
    const R = RARITY[this.f.rarity];
    this.beamFx = createFx(beam, { x: OX + 48, y: OY + 104, palette: R.beam, seed: 4 });
    this.fx.push(createFx(poof, { x: OX + 48, y: OY + 90, seed: 9, palette: ["#2b2622", "#4a3a2e", "#6b5444", "#8e735e", "#b39a80", "#d6c4ac", "#f2e8d8"] }));
    this.fx.push(createFx(burst, { x: OX + 48, y: OY + 70, seed: 3, palette: R.beam }));
    sfx(this.f.rarity >= 2 ? "rare" : "chime");
    this.game.state.flags["seen_" + this.f.id] = true;
  }
  quit() {
    this.dead = true;
    sfx("cancel");
    this.onDone && this.onDone(false);
  }
  update(game, dt, input) {
    this.t += dt;
    for (const f of this.fx) f.update(dt);
    this.fx = this.fx.filter((f) => !f.done());
    if (this.beamFx) this.beamFx.update(dt);
    if (this.phase === "reveal") {
      if (this.menu) return this.menu.update(input, sfx);
      if (this.t > 0.9) this.makeMenu(game);
      return;
    }
    const pt = input.pointer;
    if ((pt.moved || pt.pressed) && this.buttons.rowAt(pt.x, pt.y) >= 0) this.focus = "buttons";
    if (this.focus === "buttons") {
      this.buttons.update(input, sfx);
      if (input.hit("cancel") || input.hit("left")) (this.focus = "brush"), sfx("cursor");
      if (pt.pressed && this.buttons.rowAt(pt.x, pt.y) < 0) this.focus = "brush";
      return;
    }
    // 붓 움직이기: 손가락·마우스는 그 자리, 키보드는 방향키로
    let brushing = false;
    if (pt.down && pt.x >= OX - 10 && pt.x < OX + S + 10 && pt.y >= OY - 10 && pt.y < OY + S + 10) {
      this.cx = pt.x - OX;
      this.cy = pt.y - OY;
      brushing = true;
    } else {
      const a = input.axis(), sp = 70 * dt;
      this.cx = Math.max(0, Math.min(S, this.cx + a.x * sp));
      this.cy = Math.max(0, Math.min(S, this.cy + a.y * sp));
      if (input.isHeld("ok")) brushing = true;
    }
    if (brushing) {
      this.brushAt(this.cx, this.cy, dt);
      this.brushT = (this.brushT || 0) + dt;
      if (this.brushT > 0.14) {
        this.brushT = 0;
        sfx("step");
      }
    }
    if (this.progress() >= 0.94) this.finish(this.starsNow());
    if (input.hit("cancel") || input.hit("esc") || input.hit("bag")) (this.focus = "buttons"), sfx("cursor");
  }
  makeMenu(game) {
    const f = this.f, st = game.state, built = st.built[f.hall] || f.hall === "mineral";
    const opts = [];
    if (!st.donated[f.id] && built) opts.push({ label: "기증하기", id: "donate" });
    opts.push({ label: "판매함에 넣기", id: "sell", sub: game.priceOf(this.item) + "코인" });
    opts.push({ label: "가방에 두기", id: "keep" });
    this.menu = new ListMenu(opts, {
      x: W - 150, y: 104, w: 142,
      onPick: (i) => this.done(game, opts[i].id),
      onCancel: () => this.done(game, "keep"),
    });
  }
  done(game, id) {
    this.dead = true;
    if (id === "donate") game.donate(this.item);
    else if (id === "sell") game.toSellbox(this.item);
    game.save();
    this.onDone && this.onDone(true);
  }
  draw(game, frame, p) {
    game.screen.dim(0.3);
    p.reset().place(0, 0);
    if (this.beamFx) this.beamFx.draw(frame, "back");
    // 받침 천
    fillRect(frame, OX - 12, OY + S - 6, S + 24, 10, C("#3a2a2c"));
    fillRect(frame, OX - 12, OY + S - 6, S + 24, 1, C("#5e4644"));
    const rise = this.phase === "reveal" ? Math.min(1, this.t / 0.6) * 10 : 0;
    blit(frame, this.spr, OX, OY - Math.round(rise));
    if (this.phase === "brush") {
      // 긁힌 자국
      const Cc = frame.color, fw = frame.w;
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const i = y * S + x, fx = OX + x, fy = OY + y;
          if (this.scratch[i] && (x + y) % 2 === 0) Cc[fy * fw + fx] = 0xff3a4a5a;
          const d = this.dirt[i];
          if (d <= 0) continue;
          const v = valueNoise(x / 5, y / 5, 11) * 0.6 + (d > 1 ? 0.0 : 0.3) + hash(x, y, 2) * 0.15;
          const ci = Math.max(0, Math.min(4, Math.floor(v * 4.5) + (d < 0.6 ? 1 : 0)));
          Cc[fy * fw + fx] = DIRT_C[ci];
        }
      // 붓
      const bx = OX + this.cx, by = OY + this.cy, r = this.radius;
      for (let a = 0; a < 24; a++) {
        const ang = (a / 24) * Math.PI * 2;
        p.dot(bx + Math.cos(ang) * r, by + Math.sin(ang) * r, 0xffe6ecf2, 0.8);
      }
      p.line(bx + 3, by - 3, bx + 12, by - 14, 0xff3f5a82);
      p.line(bx + 4, by - 3, bx + 13, by - 14, 0xff5a7aa8);
      fillRect(frame, bx, by - 2, 4, 3, C("#e8dcc4"));
    }
    for (const f of this.fx) f.draw(frame);
    if (this.beamFx) this.beamFx.draw(frame, "front");
    // 오른쪽 정보
    const f = this.f;
    box(frame, W - 110, 8, 102, this.phase === "reveal" ? 66 : 104);
    if (this.phase === "brush") {
      text(frame, "화석 흙 털기", W - 102, 12, UI.gold);
      const pr = this.progress();
      text(frame, `털어 낸 흙 ${Math.round(pr * 100)}%`, W - 102, 30, UI.dim, { font: "small" });
      fillRect(frame, W - 102, 43, 86, 4, UI.fill2);
      fillRect(frame, W - 102, 43, Math.round(86 * pr), 4, C("#b39a80"));
      text(frame, `긁힌 곳 ${this.scratches}`, W - 102, 52, this.scratches > 25 ? UI.warn : UI.dim, { font: "small" });
      text(frame, "지금 등급", W - 102, 66, UI.dim, { font: "small" });
      stars(frame, this.starsNow(), W - 102, 80);
      text(frame, "뼈가 보이면 그 자리는", W - 102, 92 - 2, UI.dim, { font: "small" });
      this.buttons.draw(frame);
      if (this.focus !== "buttons") this.buttons.sel = -1;
      else if (this.buttons.sel < 0) this.buttons.sel = 0;
      text(frame, "문지르기: 마우스·손가락 / 방향키 + Z 누르고 있기", 120, H - 14, UI.dim, { font: "small", align: "center" });
      text(frame, "그만 문질러요", W - 102, 102 - 2, UI.dim, { font: "small" });
    } else {
      text(frame, f.name, W - 102, 12, UI.text);
      text(frame, RARITY[f.rarity].name, W - 102, 28, UI.rarity[f.rarity], { font: "small" });
      stars(frame, this.resultStars, W - 102, 42);
      const st = game.state;
      const built = st.built[f.hall];
      text(frame, !built ? "화석관을 지으면 기증 가능" : st.donated[f.id] ? "박물관에 있음" : "아직 박물관에 없음", W - 102, 54, built && !st.donated[f.id] ? UI.ok : UI.dim, { font: "small" });
      if (this.menu) this.menu.draw(frame);
    }
  }
}
export { DIRT };
