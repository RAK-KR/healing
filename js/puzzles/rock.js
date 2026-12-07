// 바위 깨기 확대 화면. 바위마다 단단함(체력)이 있어서 여러 번 쳐야 깨집니다.
// - 결(금) 위를 치면 곡괭이 힘 ×2만큼 깎이고, 결이 더 길게 드러남
// - 결 근처의 가짜 자리나 엉뚱한 곳을 치면 곡괭이 힘만큼 깎이고, 조각이 떨어져 나가 원석이 작아짐
// - 다 깨지면: 조각 0개 → 큰 원석, 1~2개 → 보통 원석, 3개 이상 → 작은 원석
// 곡괭이가 좋을수록 적게 쳐도 되니 실수할 일이 줄어듭니다. 중간에 그만둬도 깎인 만큼은 남아 있습니다.
import { createFx } from "../vendor/pixelfx/core/index.js";
import * as bluntHit from "../vendor/pixelfx/fx/impacts/blunt-hit.js";
import * as poof from "../vendor/pixelfx/fx/spawn/poof.js";
import * as burst from "../vendor/pixelfx/fx/pickups/collect-burst.js";
import { Pix, C, tone, INK, upscale } from "../gfx/sprite.js";
import { blit, W, H, fillRect } from "../core/screen.js";
import { hash, valueNoise, Rand } from "../core/rng.js";
import { PICK_FRAMES } from "../gfx/player.js";
import { roughSprite } from "../gfx/items/minerals.js";
import { box, text, UI } from "../ui/widgets.js";
import { sfx } from "../core/audio.js";
import { ROCK_HP, PICK_POWER } from "../../data/catalog.js";

const STONE = [C("#3e3a35"), C("#4d4842"), C("#5e5850"), C("#736c63"), C("#8a8278"), C("#a39b90"), C("#bdb5a9")];
const HARD = [C("#2a2e36"), C("#363b45"), C("#444a56"), C("#555c6a"), C("#68707e"), C("#7f8796"), C("#99a1ae")];
const CX = 160, CY = 98;
const DUST = ["#2b2622", "#4a433d", "#6b625a", "#8e857a", "#b3aa9e", "#d6cfc4", "#f2ede6"];

function makeRock(seed, hard) {
  const w = 150, h = 112, p = new Pix(w, h), ox = w / 2, oy = h / 2 + 4;
  const R = new Rand(seed), ramp = hard ? HARD : STONE;
  const radius = (a) => 1 + (valueNoise(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, seed) - 0.5) * 0.28;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - ox) / 66, dy = (y + 0.5 - oy) / 46;
      const a = Math.atan2(dy, dx), d = Math.hypot(dx, dy);
      if (d > radius(a)) continue;
      const facet = Math.floor(valueNoise(x / 22, y / 18, seed + 1) * 4) / 4;
      const l = 0.45 - dx * 0.2 - dy * 0.42 + (facet - 0.5) * 0.35 + (valueNoise(x / 4, y / 4, seed + 2) - 0.5) * 0.12;
      p.px(x, y, tone(ramp, l, x, y));
      const f2 = Math.floor(valueNoise((x + 1) / 22, (y + 1) / 18, seed + 1) * 4) / 4;
      if (f2 !== facet) p.px(x, y, ramp[1]);
      // 단단한 바위: 반짝이는 광맥 점
      if (hard && hash(x, y, seed) < 0.006) p.px(x, y, C("#c6d4e6"));
    }
  if (!hard)
    for (let i = 0; i < 40; i++) {
      const x = Math.floor(R.range(20, 70)), y = Math.floor(R.range(70, 100));
      if (p.get(x, y) && valueNoise(x / 5, y / 5, seed + 4) > 0.55) p.px(x, y, i % 3 ? C("#4f7d38") : C("#5c8c41"));
    }
  p.outline(INK);
  // 결 여러 갈래: 가운데 큰 결 + 곁가지 두 개. 점 목록(바위 안 좌표).
  const cracks = [];
  const main = [];
  let x = ox + R.range(-16, 16), y = 8;
  while (y < h - 8) {
    main.push([x, y]);
    y += 7;
    x += R.range(-7, 7);
  }
  cracks.push(main);
  for (let b = 0; b < 2; b++) {
    const from = main[2 + b * 4] || main[main.length - 2];
    const dir = b ? 1 : -1, br = [[from[0], from[1]]];
    let bx = from[0], by = from[1];
    for (let k = 0; k < 4; k++) {
      bx += dir * R.range(8, 12);
      by += R.range(2, 7);
      br.push([bx, by]);
    }
    cracks.push(br);
  }
  return { spr: p.done(), cracks, ox, oy, w, h, inside: (px, py) => !!p.get(Math.floor(px), Math.floor(py)) };
}

/** 결 선분 목록 중 드러난 것만 (revealed: 각 결에서 몇 개까지 보이는지) */
function visibleSegs(rock, revealed) {
  const segs = [];
  rock.cracks.forEach((c, ci) => {
    for (let i = 0; i < Math.min(revealed[ci], c.length - 1); i++) segs.push([c[i], c[i + 1]]);
  });
  return segs;
}

export class RockScene {
  constructor(game, idx, onDone) {
    this.game = game;
    this.idx = idx;
    this.onDone = onDone;
    this.modal = true;
    const st = game.state, r = st.rocks[idx];
    this.r = r;
    this.hard = !!r.hard;
    this.maxHp = ROCK_HP[this.hard ? "hard" : "normal"];
    if (r.hp == null) r.hp = this.maxHp;
    if (r.chips == null) r.chips = 0;
    if (!r.revealed) r.revealed = [2, 0, 0];
    this.power = PICK_POWER[st.tools.pick];
    const seed = (hash(st.seed, st.day, idx) * 1e9) | 0;
    this.seed = seed;
    this.rock = makeRock(seed, this.hard);
    this.R = new Rand(seed + st.day * 31 + r.hp * 7 + r.chips);
    this.hits = [];
    this.phase = "aim";
    this.t = 0;
    this.fx = [];
    this.pickFrames = PICK_FRAMES.map((f) => upscale(f, 3));
    this.msg = null;
    this.makeTargets();
  }
  toScreen([x, y]) {
    return [CX - this.rock.ox + x, CY - this.rock.oy + y];
  }
  /** 이번에 칠 수 있는 자리 4~5곳: 결 위 1곳(진짜), 결 옆 가짜 1~2곳, 나머지는 아무 데나 */
  makeTargets() {
    const R = this.R, rock = this.rock, pts = [];
    const segs = visibleSegs(rock, this.r.revealed);
    const ok = (x, y) => rock.inside(x - CX + rock.ox, y - CY + rock.oy) && !pts.some((q) => Math.hypot(q.x - x, q.y - y) < 14) && !this.hits.some((q) => Math.hypot(q.x - x, q.y - y) < 8);
    // 진짜: 드러난 결 위 (끝 쪽일수록 잘 고름)
    for (let tries = 0; tries < 60 && !pts.length; tries++) {
      const s = segs[Math.min(segs.length - 1, Math.floor(Math.pow(R.next(), 0.6) * segs.length))];
      const u = R.range(0.2, 0.8);
      const [x, y] = this.toScreen([s[0][0] + (s[1][0] - s[0][0]) * u, s[0][1] + (s[1][1] - s[0][1]) * u]);
      if (ok(x, y)) pts.push({ x, y, good: true });
    }
    // 가짜: 결에서 6~9px 비켜난 곳
    const decoys = this.game.state.tools.pick >= 3 ? 1 : 2;
    for (let tries = 0; tries < 80 && pts.filter((p) => !p.good).length < decoys; tries++) {
      const s = segs[Math.floor(R.next() * segs.length)];
      const u = R.range(0.15, 0.85), dx = s[1][0] - s[0][0], dy = s[1][1] - s[0][1], L = Math.hypot(dx, dy) || 1;
      const off = R.range(6, 9) * (R.next() < 0.5 ? -1 : 1);
      const [x, y] = this.toScreen([s[0][0] + dx * u - (dy / L) * off, s[0][1] + dy * u + (dx / L) * off]);
      if (ok(x, y)) pts.push({ x, y, good: false });
    }
    // 아무 데나
    for (let tries = 0; tries < 100 && pts.length < 5; tries++) {
      const a = R.range(0, Math.PI * 2), d = R.range(0.25, 0.8);
      const x = CX + Math.cos(a) * 58 * d, y = CY + Math.sin(a) * 38 * d;
      if (ok(x, y) && !this.nearCrack(x, y, 12)) pts.push({ x, y, good: false });
    }
    this.pts = pts.sort((a, b) => a.x - b.x || a.y - b.y);
    this.sel = Math.floor(R.next() * pts.length);
  }
  nearCrack(x, y, d) {
    for (const [a, b] of visibleSegs(this.rock, [99, 99, 99])) {
      const [ax, ay] = this.toScreen(a), [bx, by] = this.toScreen(b);
      const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
      if (Math.hypot(ax + vx * t - x, ay + vy * t - y) < d) return true;
    }
    return false;
  }

  update(game, dt, input) {
    this.t += dt;
    for (const f of this.fx) f.update(dt);
    this.fx = this.fx.filter((f) => !f.done());
    if (this.msgT > 0) this.msgT -= dt;
    if (this.phase === "aim") {
      const n = this.pts.length;
      if (input.hit("left") || input.hit("up")) (this.sel = (this.sel + n - 1) % n), sfx("cursor");
      if (input.hit("right") || input.hit("down")) (this.sel = (this.sel + 1) % n), sfx("cursor");
      const pt = input.pointer;
      let near = -1;
      if (pt.moved || pt.pressed || pt.released) {
        let bd = 14;
        this.pts.forEach((q, i) => {
          const d = Math.hypot(q.x - pt.x, q.y - pt.y);
          if (d < bd) (bd = d), (near = i);
        });
        if (near >= 0) this.sel = near;
      }
      if (input.hit("ok") || (pt.released && near >= 0)) {
        this.phase = "swing";
        this.t = 0;
        sfx("swing");
      } else if (input.hit("cancel") || input.hit("esc")) {
        this.dead = true;
        sfx("cancel");
        this.onDone(null);
      }
      return;
    }
    const target = this.pts[this.sel];
    if (this.phase === "swing" && this.t > 0.24) {
      this.phase = "hit";
      this.t = 0;
      sfx("pick");
      game.shake = 0.18;
      const r = this.r;
      this.hits.push({ x: target.x, y: target.y });
      if (target.good) {
        r.hp -= this.power * 2;
        this.fx.push(createFx(bluntHit, { x: target.x, y: target.y + 6, seed: 3 + this.hits.length }));
        // 결이 더 드러남: 큰 결 → 곁가지 순서
        const rv = r.revealed;
        if (rv[0] < this.rock.cracks[0].length - 1) rv[0] += 2;
        else if (rv[1] < this.rock.cracks[1].length - 1) rv[1] += 2;
        else rv[2] += 2;
        if (rv[0] >= 4 && rv[1] === 0) rv[1] = 1;
        this.say(r.hp > 0 ? "결을 따라 금이 깊어졌다!" : "");
      } else {
        r.hp -= this.power;
        r.chips++;
        this.fx.push(createFx(poof, { x: target.x, y: target.y + 10, seed: 5 + this.hits.length, palette: DUST }));
        sfx("poof");
        this.say(r.chips >= 3 ? "조각이 또 떨어졌다… 원석이 작아질 것 같다." : "조각이 떨어져 나갔다. 원석이 조금 작아진다.");
      }
    }
    if (this.phase === "hit" && this.t > 0.4) {
      if (this.r.hp > 0) {
        this.phase = "aim";
        this.makeTargets();
        game.save();
      } else {
        this.phase = "open";
        this.t = 0;
        this.size = this.r.chips === 0 ? "L" : this.r.chips <= 2 ? "M" : "S";
        sfx("crack");
        this.fx.push(createFx(poof, { x: CX, y: CY + 40, seed: 8, palette: DUST }));
        this.fx.push(createFx(burst, { x: CX, y: CY + 26, seed: 4, palette: ["#2a1a08", "#5a3c14", "#8e6428", "#c49446", "#e6c278", "#f6e2b0", "#fff6e2", "#ffffff"] }));
        sfx("pop");
      }
    }
    if (this.phase === "open" && this.t > 1.0) {
      this.phase = "done";
      this.t = 0;
    }
    if (this.phase === "done" && (input.hit("ok") || input.pointer.released || input.hit("cancel") || this.t > 2.4)) {
      this.dead = true;
      this.onDone(this.size, this.hard);
    }
  }
  say(m) {
    if (!m) return;
    this.msg = m;
    this.msgT = 1.6;
  }

  draw(game, frame, p) {
    game.screen.dim(0.35);
    p.reset().place(0, 0);
    for (let x = -60; x <= 60; x++) for (let y = -6; y <= 6; y++) if ((x / 60) ** 2 + (y / 6) ** 2 <= 1) p.dot(CX + x, CY + 46 + y, 0xff141016, 0.55);
    const rx = CX - this.rock.ox, ry = CY - this.rock.oy;
    let shakeX = 0;
    if (this.phase === "hit" && this.t < 0.18) shakeX = Math.round(Math.sin(this.t * 90) * 2);
    const broken = this.phase === "open" || this.phase === "done";
    if (broken) {
      const k = Math.min(1, this.phase === "done" ? 1 : this.t / 0.5);
      if (this.size === "L") {
        const dx = Math.round(14 * k * (2 - k));
        blit(frame, this.rock.spr, rx - dx, ry + Math.round(k * 2), 1 - k * 0.3);
      } else blit(frame, this.rock.spr, rx, ry + Math.round(k * 4), 1 - k * 0.6);
    } else blit(frame, this.rock.spr, rx + shakeX, ry);

    // 드러난 결
    if (!broken) {
      for (const [a, b] of visibleSegs(this.rock, this.r.revealed)) {
        const [x0, y0] = this.toScreen(a), [x1, y1] = this.toScreen(b);
        const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
        for (let s = 0; s <= n; s++) {
          const x = x0 + ((x1 - x0) * s) / n + shakeX, y = y0 + ((y1 - y0) * s) / n;
          p.dot(x, y, 0xff1e1a17);
          p.dot(x + 1, y, 0xffa8b4bf, 0.55);
        }
      }
      // 이미 친 자리: 움푹한 자국
      for (const h of this.hits) {
        p.dot(h.x, h.y, 0xff2a2622);
        p.dot(h.x + 1, h.y, 0xff2a2622);
        p.dot(h.x, h.y + 1, 0xff3a342e);
      }
    }
    if (this.phase === "hit" && this.pts[this.sel].good) {
      const k = Math.min(1, this.t / 0.3);
      for (const [a, b] of visibleSegs(this.rock, this.r.revealed)) {
        const [x0, y0] = this.toScreen(a), [x1, y1] = this.toScreen(b);
        p.glowLine(x0, y0, x1, y1, 3, 0xffa8e0ff, 0.45 * (1 - k));
      }
    }

    // 칠 자리
    if (this.phase === "aim") {
      this.pts.forEach((q, i) => {
        const on = i === this.sel, pulse = on ? 1 + Math.sin(this.t * 8) * 0.5 : 0;
        const r = on ? 4.5 + pulse : 2.5;
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2;
          p.dot(q.x + Math.cos(ang) * r, q.y + Math.sin(ang) * r, on ? 0xff6ad8ff : 0xffe6ecf2, on ? 1 : 0.65);
        }
      });
      const target = this.pts[this.sel];
      blit(frame, this.pickFrames[0], target.x + 6, target.y - 28 + Math.round(Math.sin(this.t * 4) * 1.5));
    }
    const target = this.pts[this.sel];
    if (this.phase === "swing") {
      const fi = this.t < 0.08 ? 0 : this.t < 0.16 ? 1 : 2;
      blit(frame, this.pickFrames[fi], target.x + 2 - fi * 4, target.y - 24 + fi * 6);
    }
    if (this.phase === "hit" && this.t < 0.16) blit(frame, this.pickFrames[2], target.x - 6, target.y - 12);

    if (broken) {
      const spr = roughSprite(this.size, 48);
      const k = Math.min(1, this.phase === "done" ? 1 : this.t / 0.7);
      blit(frame, spr, CX - 24, CY + 10 - Math.sin(k * Math.PI) * 34 - 24);
    }
    for (const f of this.fx) f.draw(frame);

    // 위: 안내 + 단단함 막대
    if (!broken) {
      box(frame, 54, 4, 212, 38);
      text(frame, this.hard ? "단단한 바위" : "바위", 62, 8, this.hard ? UI.rarity[1] : UI.text);
      text(frame, `곡괭이 힘 ${this.power}`, 258, 9, UI.dim, { font: "small", align: "right" });
      const bw = 196, frac = Math.max(0, this.r.hp) / this.maxHp;
      fillRect(frame, 62, 23, bw, 5, UI.fill2);
      fillRect(frame, 62, 23, Math.round(bw * frac), 5, C("#a39b90"));
      fillRect(frame, 62, 23, Math.round(bw * frac), 1, C("#d2cbbf"));
      text(frame, `남은 단단함 ${Math.max(0, this.r.hp)}/${this.maxHp}`, 62, 30, UI.dim, { font: "small" });
      text(frame, `떨어진 조각 ${this.r.chips}`, 258, 30, this.r.chips ? UI.warn : UI.dim, { font: "small", align: "right" });
      if (this.msgT > 0 && this.msg) text(frame, this.msg, 160, H - 30, this.msg.startsWith("결") ? UI.ok : UI.warn, { align: "center" });
      else text(frame, "결 위를 치면 크게 깎여요 · 결 옆 가짜 자리 조심", 160, H - 28, UI.dim, { font: "small", align: "center" });
      text(frame, "←→ 고르기 · Z 치기 · X 그만두기", 160, H - 14, UI.dim, { font: "small", align: "center" });
    }
    if (this.phase === "done") {
      box(frame, 60, H - 34, 200, 26);
      const name = this.size === "L" ? "큰 원석" : this.size === "M" ? "보통 원석" : "작은 원석";
      text(frame, `${name}을 얻었다!`, 160, H - 28, this.size === "L" ? UI.gold : UI.text, { align: "center" });
    }
  }
}
