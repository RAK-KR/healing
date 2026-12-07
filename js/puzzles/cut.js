// 연마대: 보석 원석을 깎습니다. 깎을 선(6개)을 골라 잘라 내고, 안의 흠을 피해 크게 남길수록 별이 늘어요.
// 어떻게 깎아도 전시는 되고, 고민하기 싫으면 "알아서 깎기"(별 2개).
import { createFx } from "../vendor/pixelfx/core/index.js";
import * as burst from "../vendor/pixelfx/fx/pickups/collect-burst.js";
import { C, tone } from "../gfx/sprite.js";
import { blit, W, H, fillRect } from "../core/screen.js";
import { Rand, hash, valueNoise } from "../core/rng.js";
import { MINERAL_BY_ID, RARITY } from "../../data/minerals.js";
import { itemSprite } from "../gfx/items/minerals.js";
import { box, text, UI, stars, ListMenu } from "../ui/widgets.js";
import { sfx } from "../core/audio.js";

const GX = 112, GY = 96, MAXCUT = 4;

function area(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length];
    a += x0 * y1 - x1 * y0;
  }
  return Math.abs(a) / 2;
}
/** 볼록 다각형을 반평면 n·(p-c) <= d 쪽만 남기기 */
function clip(poly, nx, ny, d) {
  const out = [], f = ([x, y]) => nx * (x - GX) + ny * (y - GY) - d;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b);
    if (fa <= 0) out.push(a);
    if (fa <= 0 !== fb <= 0) {
      const t = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}
function insidePoly(poly, x, y) {
  let ins = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}

export class CutScene {
  constructor(game, item, onDone) {
    this.game = game;
    this.item = item;
    this.onDone = onDone;
    this.modal = true;
    this.m = MINERAL_BY_ID[item.m];
    this.ramp = this.m.ramp.map(C);
    const R = new Rand(((item.seed || 1) * 7919) | 0);
    // 원석 모양: 볼록한 다각형 (큰 원석이 더 큼)
    const rad = item.size === "L" ? 48 : item.size === "M" ? 44 : 40;
    this.rad = rad;
    const pts = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + R.range(-0.12, 0.12), r = rad * R.range(0.86, 1.04);
      pts.push([GX + Math.cos(a) * r, GY + Math.sin(a) * r * 0.86]);
    }
    this.rough = convexHull(pts);
    this.full = area(this.rough);
    // 깎는 선 6개: 방향마다 하나
    this.lines = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + R.range(-0.15, 0.15);
      this.lines.push({ nx: Math.cos(a), ny: Math.sin(a) * 1.0, d: rad * R.range(0.5, 0.66), cut: false });
    }
    // 흠 3개: 서로 다른 선의 바깥쪽(잘라 낼 수 있는 곳)에
    const order = [0, 1, 2, 3, 4, 5].sort(() => R.next() - 0.5).slice(0, 3);
    this.flaws = [];
    for (const k of order) {
      const L = this.lines[k];
      for (let tries = 0; tries < 40; tries++) {
        const s = R.range(L.d + 3, rad * 0.9), tang = R.range(-12, 12);
        const x = GX + L.nx * s - L.ny * tang, y = GY + L.ny * s + L.nx * tang;
        if (insidePoly(this.rough, x, y)) {
          this.flaws.push({ x, y });
          break;
        }
      }
    }
    this.sel = 0;
    this.focus = "lines";
    this.t = 0;
    this.phase = "cut";
    this.fx = [];
    this.buttons = new ListMenu([{ label: "완성" }, { label: "알아서 깎기" }, { label: "되돌리기" }], {
      x: W - 106, y: 108, w: 98, cancelable: false,
      onPick: (i) => this.button(i),
    });
    this.recalc();
  }
  recalc() {
    let poly = this.rough;
    for (const L of this.lines) if (L.cut) poly = clip(poly, L.nx, L.ny, L.d);
    this.poly = poly;
    this.ratio = area(poly) / this.full;
    this.flawsLeft = this.flaws.filter((f) => insidePoly(poly, f.x, f.y)).length;
    this.cuts = this.lines.filter((l) => l.cut).length;
  }
  starsNow() {
    if (this.flawsLeft === 0 && this.ratio >= 0.45) return 3;
    if (this.flawsLeft <= 1 && this.ratio >= 0.35) return 2;
    return 1;
  }
  button(i) {
    if (i === 0) this.finish(this.starsNow());
    else if (i === 1) this.finish(2, true);
    else {
      // 되돌리기: 마지막으로 자른 선을 되살림
      const last = this.history && this.history.pop();
      if (last != null) {
        this.lines[last].cut = false;
        this.recalc();
      } else sfx("bump");
    }
  }
  finish(n, auto = false) {
    this.phase = "result";
    this.t = 0;
    this.resultStars = n;
    this.auto = auto;
    this.item.t = "min";
    this.item.stars = n;
    delete this.item.size;
    this.fx.push(createFx(burst, { x: GX + 48, y: GY + 20, seed: 6, palette: RARITY[this.m.rarity].beam }));
    sfx(n === 3 ? "rare" : "chime");
  }
  update(game, dt, input) {
    this.t += dt;
    for (const f of this.fx) f.update(dt);
    this.fx = this.fx.filter((f) => !f.done());
    if (this.phase === "result") {
      if (this.menu) return this.menu.update(input, sfx);
      if (this.t > 0.8) {
        const opts = [];
        if (!game.state.donated[this.m.id]) opts.push({ label: "기증하기", id: "donate" });
        opts.push({ label: "판매함에 넣기", id: "sell", sub: game.priceOf(this.item) + "코인" });
        opts.push({ label: "가방에 두기", id: "keep" });
        this.menu = new ListMenu(opts, {
          x: W - 150, y: 104, w: 142,
          onPick: (i) => this.done(game, opts[i].id),
          onCancel: () => this.done(game, "keep"),
        });
      }
      return;
    }
    // 마우스: 선 근처에 올리면 그 선, 버튼 위면 버튼
    const pt = input.pointer;
    if (pt.moved || pt.pressed || pt.released) {
      if (this.buttons.rowAt(pt.x, pt.y) >= 0) this.focus = "buttons";
      else {
        const near = this.nearestLine(pt.x, pt.y);
        if (near >= 0) {
          this.focus = "lines";
          this.sel = near;
          if (pt.released) this.toggle(near);
        }
      }
    }
    if (this.focus === "buttons") {
      this.buttons.update(input, sfx);
      if (input.hit("left")) (this.focus = "lines"), sfx("cursor");
      return;
    }
    if (input.hit("left") || input.hit("up")) (this.sel = (this.sel + 5) % 6), sfx("cursor");
    if (input.hit("right") || input.hit("down")) (this.sel = (this.sel + 1) % 6), sfx("cursor");
    if (input.hit("ok")) this.toggle(this.sel);
    if (input.hit("cancel") || input.hit("esc") || input.hit("bag")) (this.focus = "buttons"), sfx("cursor");
  }
  nearestLine(x, y) {
    let best = -1, bd = 7;
    this.lines.forEach((L, i) => {
      const dist = Math.abs(L.nx * (x - GX) + L.ny * (y - GY) - L.d);
      const along = -L.ny * (x - GX) + L.nx * (y - GY);
      if (dist < bd && Math.abs(along) < 46) (bd = dist), (best = i);
    });
    return best;
  }
  toggle(i) {
    const L = this.lines[i];
    if (L.cut) return sfx("bump");
    if (this.cuts >= MAXCUT) {
      sfx("bump");
      this.msg = "더 깎으면 너무 작아져요";
      this.msgT = 1.5;
      return;
    }
    L.cut = true;
    (this.history || (this.history = [])).push(i);
    this.recalc();
    sfx("cut");
    this.chipT = 0.25;
    this.chipLine = i;
  }
  done(game, id) {
    this.dead = true;
    if (id === "donate") game.donate(this.item);
    else if (id === "sell") game.toSellbox(this.item);
    game.save();
    this.onDone && this.onDone();
  }
  draw(game, frame, p) {
    game.screen.dim(0.3);
    p.reset().place(0, 0);
    if (this.msgT > 0) this.msgT -= 1 / 60;
    if (this.chipT > 0) this.chipT -= 1 / 60;

    if (this.phase === "result") {
      const spr = itemSprite(this.item, 48);
      blit(frame, spr, GX + 24, GY - 4 + Math.round(Math.sin(game.t * 2) * 2));
      for (const f of this.fx) f.draw(frame);
      box(frame, 8, 8, 164, 44);
      text(frame, `${this.m.name} 완성!`, 16, 13, UI.gold);
      stars(frame, this.resultStars, 16, 31);
      text(frame, this.auto ? "알아서 깎았어요" : `크기 ${Math.round(this.ratio * 100)}% · 흠 ${this.flawsLeft}개`, 42, 29, UI.dim, { font: "small" });
      if (this.menu) this.menu.draw(frame);
      return;
    }

    // 잘려 나간 부분: 흐리게
    drawPoly(p, this.rough, (x, y) => 0xff2e2a32, 0.6);
    // 남은 보석: 면 무늬 + 디더링 명암
    const ramp = this.ramp;
    // 면 나눔: 가운데에서 바깥 꼭짓점 쪽으로 부채꼴 면, 면마다 한 가지 밝기 (빛은 왼쪽 위)
    const N = 14, R0 = this.rad;
    drawPoly(p, this.poly, (x, y) => {
      const u = x + 0.5 - GX, v = y + 0.5 - GY, d = Math.hypot(u, v / 0.86) / R0;
      const sec = Math.floor(((Math.atan2(v, u) + Math.PI) / (Math.PI * 2)) * N), mid = (sec + 0.5) / N * Math.PI * 2 - Math.PI;
      // 바깥 고리 면과 안쪽 고리 면 (안쪽이 조금 밝음), 면마다 빛 방향에 따라 밝기
      const ring = d < 0.55 ? 1 : 0;
      const sec2 = ring ? Math.floor(((Math.atan2(v, u) + Math.PI) / (Math.PI * 2)) * N + 0.5) : sec;
      const mid2 = (sec2 / N) * Math.PI * 2 - Math.PI;
      let l = 0.42 - Math.cos(ring ? mid2 : mid) * 0.2 - Math.sin(ring ? mid2 : mid) * 0.28 + (hash(sec2, ring, 9) - 0.5) * 0.16 + ring * 0.18;
      if (d < 0.2) l = 0.62;
      return tone(ramp, Math.max(0, Math.min(1, l)), x, y);
    }, 1);
    outlinePoly(p, this.poly, 0xff302430);
    // 흠: 진한 얼룩 + 밝은 테두리 + 깜빡이는 빨간 고리. 고른 선으로 잘라 낼 수 있는 흠은 초록 고리.
    const hov = this.focus === "lines" ? this.lines[this.sel] : null;
    for (const f of this.flaws) {
      const inside = insidePoly(this.poly, f.x, f.y);
      if (!inside) {
        p.dot(f.x, f.y, 0xff4a4250, 0.7);
        continue;
      }
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const d = Math.abs(dx) + Math.abs(dy);
          if (d <= 1) p.dot(f.x + dx, f.y + dy, 0xff180c14);
          else if (d === 2) p.dot(f.x + dx, f.y + dy, 0xff3a2028);
          else if (d === 3 && (dx + dy) % 2) p.dot(f.x + dx, f.y + dy, 0xffe8e0f0, 0.9);
        }
      const willCut = hov && !hov.cut && hov.nx * (f.x - GX) + hov.ny * (f.y - GY) > hov.d;
      const pulse = 6 + Math.sin(game.t * 6) * 1.2;
      for (let a = 0; a < 20; a++) {
        const ang = (a / 20) * Math.PI * 2;
        p.dot(f.x + Math.cos(ang) * pulse, f.y + Math.sin(ang) * pulse, willCut ? 0xff78e09a : 0xff5050e8, 0.95);
      }
    }
    // 깎는 선 6개
    this.lines.forEach((L, i) => {
      const on = this.focus === "lines" && i === this.sel;
      const tx = -L.ny, ty = L.nx, cx = GX + L.nx * L.d, cy = GY + L.ny * L.d;
      for (let s = -44; s <= 44; s++) {
        if (L.cut) continue;
        if (!on && (s & 3) > 1) continue;
        p.dot(cx + tx * s, cy + ty * s, on ? 0xff6ad8ff : 0xffd8dce6, on ? 1 : 0.55);
      }
      if (on && !L.cut) p.glowLine(cx - tx * 40, cy - ty * 40, cx + tx * 40, cy + ty * 40, 3, 0xff6ad8ff, 0.25);
    });
    // 오른쪽 정보
    box(frame, W - 106, 8, 98, 92);
    text(frame, this.m.name, W - 98, 13, UI.text);
    text(frame, `크기 ${Math.round(this.ratio * 100)}%`, W - 98, 30, UI.dim, { font: "small" });
    text(frame, `남은 흠 ${this.flawsLeft}개`, W - 98, 43, this.flawsLeft ? UI.warn : UI.ok, { font: "small" });
    if (hov && !hov.cut) {
      const n = this.flaws.filter((f) => insidePoly(this.poly, f.x, f.y) && hov.nx * (f.x - GX) + hov.ny * (f.y - GY) > hov.d).length;
      text(frame, n ? `이 선: 흠 ${n}개 없앰` : "이 선: 흠 없음", 112, H - 30, n ? UI.ok : UI.dim, { align: "center", font: "small" });
    }
    text(frame, `자른 횟수 ${this.cuts}/${MAXCUT}`, W - 98, 56, UI.dim, { font: "small" });
    text(frame, "지금 등급", W - 98, 71, UI.dim, { font: "small" });
    stars(frame, this.starsNow(), W - 98, 85);
    this.buttons.draw(frame);
    if (this.focus !== "buttons") this.buttons.sel = -1;
    else if (this.buttons.sel < 0) this.buttons.sel = 0;
    text(frame, "빨간 고리 = 흠. 흠을 잘라 내고 크게 남기면 별 3개", 112, 8, UI.text, { align: "center", font: "small" });
    text(frame, "←→ 선 고르기 · Z 자르기 · X 버튼으로", 112, H - 14, UI.dim, { font: "small", align: "center" });
    if (this.msgT > 0) text(frame, this.msg, 112, H - 42, UI.warn, { align: "center" });
  }
}

function drawPoly(p, poly, colorAt, a) {
  if (poly.length < 3) return;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const [x, y] of poly) (minX = Math.min(minX, x)), (maxX = Math.max(maxX, x)), (minY = Math.min(minY, y)), (maxY = Math.max(maxY, y));
  for (let y = Math.floor(minY); y <= maxY; y++)
    for (let x = Math.floor(minX); x <= maxX; x++) if (insidePoly(poly, x + 0.5, y + 0.5)) p.dot(x, y, colorAt(x, y), a);
}
function outlinePoly(p, poly, c) {
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length];
    p.line(x0, y0, x1, y1, c);
  }
}
function convexHull(pts) {
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of pts) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  for (const q of pts.slice().reverse()) {
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop();
    up.push(q);
  }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

export { fillRect, hash };
