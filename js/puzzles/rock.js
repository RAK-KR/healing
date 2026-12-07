// 바위 깨기 확대 화면. 바위에 난 결(금)을 보고 칠 자리를 고릅니다.
// 결 위를 치면 바위가 둘로 갈라지며 큰 원석, 엉뚱한 자리를 치면 잘게 부서지며 작은 원석.
import { createFx } from "../vendor/pixelfx/core/index.js";
import * as bluntHit from "../vendor/pixelfx/fx/impacts/blunt-hit.js";
import * as poof from "../vendor/pixelfx/fx/spawn/poof.js";
import * as burst from "../vendor/pixelfx/fx/pickups/collect-burst.js";
import { Pix, C, tone, INK, upscale } from "../gfx/sprite.js";
import { blit, W, H } from "../core/screen.js";
import { hash, valueNoise, Rand } from "../core/rng.js";
import { PICK_FRAMES } from "../gfx/player.js";
import { roughSprite } from "../gfx/items/minerals.js";
import { box, text, UI } from "../ui/widgets.js";
import { sfx } from "../core/audio.js";

const STONE = [C("#3e3a35"), C("#4d4842"), C("#5e5850"), C("#736c63"), C("#8a8278"), C("#a39b90"), C("#bdb5a9")];
const CX = 160, CY = 96;

function makeRock(seed) {
  const w = 150, h = 112, p = new Pix(w, h), ox = w / 2, oy = h / 2 + 4;
  const R = new Rand(seed);
  // 바위 외곽: 울퉁불퉁한 타원
  const radius = (a) => 1 + (valueNoise(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, seed) - 0.5) * 0.28;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - ox) / 66, dy = (y + 0.5 - oy) / 46;
      const a = Math.atan2(dy, dx), d = Math.hypot(dx, dy);
      if (d > radius(a)) continue;
      // 위에서 빛: 위쪽 왼쪽이 밝음, 면 나눔은 큰 잡음 단계로
      const facet = Math.floor(valueNoise(x / 22, y / 18, seed + 1) * 4) / 4;
      const l = 0.45 - dx * 0.2 - dy * 0.42 + (facet - 0.5) * 0.35 + (valueNoise(x / 4, y / 4, seed + 2) - 0.5) * 0.12;
      p.px(x, y, tone(STONE, l, x, y));
      // 면 경계: 잡음 단계가 바뀌는 곳에 어두운 선
      const f2 = Math.floor(valueNoise((x + 1) / 22, (y + 1) / 18, seed + 1) * 4) / 4;
      if (f2 !== facet) p.px(x, y, STONE[1]);
    }
  // 이끼
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(R.range(20, 70)), y = Math.floor(R.range(70, 100));
    if (p.get(x, y) && valueNoise(x / 5, y / 5, seed + 4) > 0.55) p.px(x, y, i % 3 ? C("#4f7d38") : C("#5c8c41"));
  }
  p.outline(INK);
  // 결: 위에서 아래로 내려가는 꺾인 선 (x는 y의 함수)
  const crack = [];
  let x = ox + R.range(-18, 18);
  for (let y = 6; y < h - 6; y += 6) {
    crack.push([x, y]);
    x += R.range(-7, 7);
  }
  return { spr: p.done(), crack, ox, oy, w, h };
}

function crackX(crack, y) {
  for (let i = 0; i < crack.length - 1; i++) {
    const [x0, y0] = crack[i], [x1, y1] = crack[i + 1];
    if (y >= y0 && y <= y1) return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
  }
  return y < crack[0][1] ? crack[0][0] : crack[crack.length - 1][0];
}

function split(rock) {
  const { spr, crack } = rock;
  const L = { w: spr.w, h: spr.h, data: new Uint32Array(spr.data.length) }, Rt = { w: spr.w, h: spr.h, data: new Uint32Array(spr.data.length) };
  for (let y = 0; y < spr.h; y++) {
    const cx = crackX(crack, y);
    for (let x = 0; x < spr.w; x++) {
      const c = spr.data[y * spr.w + x];
      if (!c) continue;
      (x < cx ? L : Rt).data[y * spr.w + x] = c;
    }
  }
  return [L, Rt];
}

export class RockScene {
  constructor(game, idx, onDone) {
    this.game = game;
    this.idx = idx;
    this.onDone = onDone;
    this.modal = true;
    const seed = (hash(game.state.seed, game.state.day, idx) * 1e9) | 0;
    this.rock = makeRock(seed);
    const R = new Rand(seed + 9);
    // 칠 자리 6곳: 결 위 2곳, 결 밖 4곳
    const pts = [];
    const onCrack = (ty) => [this.rock.ox - this.rock.w / 2 + crackX(this.rock.crack, ty) + CX - this.rock.ox, ty - this.rock.oy + CY];
    pts.push({ ...xy(onCrack(R.range(26, 44))), good: true });
    pts.push({ ...xy(onCrack(R.range(62, 82))), good: true });
    let tries = 0;
    while (pts.length < 6 && tries++ < 200) {
      const a = R.range(0, Math.PI * 2), d = R.range(0.25, 0.78);
      const x = CX + Math.cos(a) * 58 * d, y = CY + Math.sin(a) * 38 * d;
      const ty = y - CY + this.rock.oy, cxx = crackX(this.rock.crack, ty) + CX - this.rock.ox;
      if (Math.abs(x - cxx) < 14) continue;
      if (pts.some((q) => Math.hypot(q.x - x, q.y - y) < 18)) continue;
      pts.push({ x, y, good: false });
    }
    this.pts = pts.sort((a, b) => a.x - b.x || a.y - b.y);
    this.sel = 0;
    this.phase = "aim";
    this.t = 0;
    this.fx = [];
    this.pick = upscale(PICK_FRAMES[0], 3);
    this.pickFrames = PICK_FRAMES.map((f) => upscale(f, 3));
  }

  update(game, dt, input) {
    this.t += dt;
    for (const f of this.fx) f.update(dt);
    this.fx = this.fx.filter((f) => !f.done());
    if (this.phase === "aim") {
      const n = this.pts.length;
      if (input.hit("left") || input.hit("up")) (this.sel = (this.sel + n - 1) % n), sfx("cursor");
      if (input.hit("right") || input.hit("down")) (this.sel = (this.sel + 1) % n), sfx("cursor");
      const pt = input.pointer;
      let near = -1;
      if (pt.moved || pt.pressed || pt.released) {
        let bd = 16;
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
    if (this.phase === "swing" && this.t > 0.28) {
      this.phase = "hit";
      this.t = 0;
      sfx("pick");
      game.shake = 0.25;
      if (target.good) {
        this.fx.push(createFx(bluntHit, { x: target.x, y: target.y + 6, seed: 3 }));
      } else {
        this.fx.push(createFx(poof, { x: target.x, y: target.y + 10, seed: 5, palette: ["#2b2622", "#4a433d", "#6b625a", "#8e857a", "#b3aa9e", "#d6cfc4", "#f2ede6"] }));
        sfx("poof");
      }
      this.good = target.good;
    }
    if (this.phase === "hit" && this.t > (this.good ? 0.45 : 0.6)) {
      this.phase = "open";
      this.t = 0;
      if (this.good) {
        this.halves = split(this.rock);
        sfx("crack");
        this.fx.push(createFx(poof, { x: CX, y: CY + 40, seed: 8, palette: ["#2b2622", "#4a433d", "#6b625a", "#8e857a", "#b3aa9e", "#d6cfc4", "#f2ede6"] }));
      }
      this.fx.push(createFx(burst, { x: CX, y: CY + 26, seed: 4, palette: ["#2a1a08", "#5a3c14", "#8e6428", "#c49446", "#e6c278", "#f6e2b0", "#fff6e2", "#ffffff"] }));
      sfx("pop");
    }
    if (this.phase === "open" && this.t > 1.0) {
      this.phase = "done";
      this.t = 0;
    }
    if (this.phase === "done" && (input.hit("ok") || input.pointer.released || input.hit("cancel") || this.t > 2.2)) {
      this.dead = true;
      this.onDone(this.good ? "L" : "S");
    }
  }

  draw(game, frame, p) {
    game.screen.dim(0.35);
    // 바닥 그늘
    p.reset().place(0, 0);
    for (let x = -60; x <= 60; x++) for (let y = -6; y <= 6; y++) if ((x / 60) ** 2 + (y / 6) ** 2 <= 1) p.dot(CX + x, CY + 46 + y, 0xff141016, 0.55);
    const rx = CX - this.rock.ox, ry = CY - this.rock.oy;
    let shakeX = 0;
    if (this.phase === "hit" && this.t < 0.2) shakeX = Math.round(Math.sin(this.t * 90) * 2);
    if (this.phase === "open" || this.phase === "done") {
      if (this.good) {
        const k = Math.min(1, (this.phase === "done" ? 1 : this.t / 0.5)), dx = Math.round(14 * k * (2 - k));
        blit(frame, this.halves[0], rx - dx, ry + Math.round(k * 2));
        blit(frame, this.halves[1], rx + dx, ry + Math.round(k * 3));
      } else {
        // 잘게 부서짐: 바위가 흐려지고 낮아짐
        const k = Math.min(1, this.phase === "done" ? 1 : this.t / 0.6);
        blit(frame, this.rock.spr, rx, ry + Math.round(k * 4), 1 - k * 0.55);
      }
    } else blit(frame, this.rock.spr, rx + shakeX, ry);

    // 결 선 (치기 전에는 은은하게, 맞으면 빛나게)
    if (this.phase === "aim" || this.phase === "swing" || (this.phase === "hit" && !this.good)) {
      for (let i = 0; i < this.rock.crack.length - 1; i++) {
        const [x0, y0] = this.rock.crack[i], [x1, y1] = this.rock.crack[i + 1];
        const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
        for (let s = 0; s <= n; s++) {
          const x = rx + x0 + ((x1 - x0) * s) / n + shakeX, y = ry + y0 + ((y1 - y0) * s) / n;
          p.dot(x, y, 0xff28231f);
          p.dot(x + 1, y, 0xffb2bec9, 0.6);
        }
      }
    }
    if (this.phase === "hit" && this.good) {
      const k = Math.min(1, this.t / 0.35);
      const last = Math.floor(k * (this.rock.crack.length - 1));
      for (let i = 0; i < last; i++) {
        const [x0, y0] = this.rock.crack[i], [x1, y1] = this.rock.crack[i + 1];
        p.glowLine(rx + x0, ry + y0, rx + x1, ry + y1, 4, 0xffa8e0ff, 0.6);
        p.line(rx + x0, ry + y0, rx + x1, ry + y1, 0xfff0faff);
      }
    }

    // 칠 자리 표시
    if (this.phase === "aim") {
      this.pts.forEach((q, i) => {
        const on = i === this.sel, pulse = on ? 1 + Math.sin(this.t * 8) * 0.5 : 0;
        const r = on ? 4.5 + pulse : 2.5;
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2;
          p.dot(q.x + Math.cos(ang) * r, q.y + Math.sin(ang) * r, on ? 0xff6ad8ff : 0xffe6ecf2, on ? 1 : 0.65);
        }
        p.dot(q.x, q.y, on ? 0xff6ad8ff : 0xffe6ecf2);
      });
    }
    // 곡괭이
    const target = this.pts[this.sel];
    if (this.phase === "aim") blit(frame, this.pickFrames[0], target.x + 6, target.y - 28 + Math.round(Math.sin(this.t * 4) * 1.5));
    if (this.phase === "swing") {
      const fi = this.t < 0.1 ? 0 : this.t < 0.2 ? 1 : 2;
      blit(frame, this.pickFrames[fi], target.x + 2 - fi * 4, target.y - 24 + fi * 6);
    }
    if (this.phase === "hit" && this.t < 0.2) blit(frame, this.pickFrames[2], target.x - 6, target.y - 12);

    // 원석이 튀어나와 떨어짐
    if (this.phase === "open" || this.phase === "done") {
      const big = this.good, spr = roughSprite(big, 48);
      const k = Math.min(1, this.phase === "done" ? 1 : this.t / 0.7);
      const y = CY + 10 - Math.sin(k * Math.PI) * 34 + (1 - k) * 0;
      const sc = big ? 1 : 0.8;
      blit(frame, spr, CX - 24, y - 24 + (big ? 0 : 6));
      void sc;
    }
    for (const f of this.fx) f.draw(frame);

    // 안내 글
    if (this.phase === "aim") {
      box(frame, 60, 6, 200, 22);
      text(frame, "결을 따라 치면 큰 원석이 나와요", 160, 11, UI.text, { align: "center" });
      text(frame, "←→ 고르기 · Z 치기 · X 그만두기", 160, H - 14, UI.dim, { font: "small", align: "center" });
    }
    if (this.phase === "done") {
      box(frame, 70, H - 32, 180, 24);
      text(frame, this.good ? "큰 원석을 얻었다!" : "작은 원석을 얻었다.", 160, H - 26, this.good ? UI.gold : UI.text, { align: "center" });
    }
  }
}

function xy([x, y]) {
  return { x, y };
}
