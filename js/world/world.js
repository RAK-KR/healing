// 지도 한 장(섬, 박물관 안): 바닥 그림, 물건 목록, 부딪힘 판정, 그리기.
import { buildIsland, buildInterior, T } from "../gfx/tileart.js";
import * as props from "../gfx/props.js";
import { blit, blitRegion } from "../core/screen.js";
import { ISLAND } from "../../data/island.js";
import { MUSEUM_GRID, CASE_SLOTS } from "../../data/interiors.js";
import { hash } from "../core/rng.js";

/**
 * 물건 하나:
 *  { kind, x, y (발밑 기준 위치), spr, dx, dy (그림 왼쪽 위까지 거리), box (부딪힘 사각형, 없으면 통과),
 *    shadow:[w,h], act:{ label, id } (마주 보고 Z로 조사), lights:[[x,y,r,color,k]] (밤에 켜짐) }
 */
export class World {
  constructor(id) {
    this.id = id;
    this.objects = [];
    this.triggers = [];
    if (id === "island") this.buildIsland();
    else this.buildMuseum();
  }

  buildIsland() {
    const m = buildIsland(ISLAND.grid);
    Object.assign(this, { w: m.w, h: m.h, ground: m.ground, kind: m.kind, dist: m.dist, foam: m.foam, sparkle: m.sparkle, outdoor: true });
    const add = (o) => (this.objects.push(o), o);
    ISLAND.trees.forEach(([tx, ty], i) => {
      const x = tx * T + 8, y = ty * T + 14;
      add({ kind: "tree", x, y, spr: props.tree(i % 4), dx: -17, dy: -40, box: { x: x - 5, y: y - 5, w: 10, h: 6 }, shadow: [26, 8] });
    });
    ISLAND.bushes.forEach(([tx, ty], i) => {
      const x = tx * T + 8, y = ty * T + 13;
      add({ kind: "bush", x, y, spr: props.bush(i % 3), dx: -10, dy: -15, box: { x: x - 7, y: y - 5, w: 14, h: 6 }, shadow: [18, 6] });
    });
    ISLAND.rocks.forEach((r, i) => {
      const x = r.x * T + 8, y = r.y * T + 13;
      add({ kind: "rock", idx: i, x, y, spr: null, dx: -13, dy: -20, box: { x: x - 9, y: y - 7, w: 18, h: 8 }, shadow: [24, 7], act: { label: "바위 깨기", id: "rock" } });
    });
    // 박물관
    {
      const mx = ISLAND.museum.x * T, my = ISLAND.museum.y * T;
      const baseY = my + 5 * T; // 벽 아래쪽
      add({ kind: "museum", x: mx + 56, y: baseY, spr: props.museum(), dx: -58, dy: -82, box: { x: mx + 2, y: baseY - 48, w: 108, h: 47 }, sign: "박물관",
        lights: props.MUSEUM_WINDOWS.map(([wx, wy, ww, wh]) => [mx - 2 + wx + ww / 2, baseY - 82 + wy + wh / 2, 26, 0xffb8e6ff, 0.55]) });
      this.doorZone = { x: mx + 44, y: baseY - 2, w: 24, h: 10, to: "museum" };
      this.doorFront = { x: mx + 56, y: baseY + 10 };
      // 가로등 두 개
      for (const lx of [mx + 30, mx + 82]) add({ kind: "lamp", x: lx, y: baseY + 14, spr: props.lamp(), dx: -5, dy: -25, box: { x: lx - 3, y: baseY + 11, w: 6, h: 4 }, shadow: [10, 4], lights: [[lx, baseY - 6, 34, 0xff6fc8ff, 0.75]] });
    }
    // 텐트
    {
      const x = ISLAND.tent.x * T + 26, y = (ISLAND.tent.y + 2) * T - 1;
      add({ kind: "tent", x, y, spr: props.tent(), dx: -27, dy: -42, box: { x: x - 24, y: y - 20, w: 48, h: 19 }, shadow: [50, 8],
        act: { label: "쉬기", id: "tent", zone: { x: x - 10, y: y - 2, w: 20, h: 14 } }, lights: [[x + 16, y - 13, 26, 0xff5ab4ff, 0.7]] });
    }
    // 판매함, 게시판
    {
      const x = ISLAND.sellbox.x * T + 8, y = ISLAND.sellbox.y * T + 14;
      add({ kind: "sellbox", x, y, spr: props.sellbox(), dx: -10, dy: -21, box: { x: x - 8, y: y - 6, w: 16, h: 7 }, shadow: [18, 5], act: { label: "판매함", id: "sellbox" } });
    }
    {
      const x = ISLAND.board.x * T + 8, y = ISLAND.board.y * T + 14;
      add({ kind: "board", x, y, spr: props.board(), dx: -11, dy: -25, box: { x: x - 9, y: y - 4, w: 18, h: 5 }, shadow: [20, 5], act: { label: "게시판", id: "board" } });
    }
    // 배 (물 위 장식)
    add({ kind: "boat", x: ISLAND.boat.x * T, y: ISLAND.boat.y * T + 18, spr: props.boat(), dx: -18, dy: -19, bob: true });
    this.start = { x: ISLAND.start.x * T, y: ISLAND.start.y * T };
  }

  buildMuseum() {
    const m = buildInterior(MUSEUM_GRID);
    Object.assign(this, { w: m.w, h: m.h, ground: m.ground, kind: null, foam: m.foam, sparkle: m.sparkle, outdoor: false, grid: MUSEUM_GRID });
    const add = (o) => (this.objects.push(o), o);
    // 감정대, 연마대
    add({ kind: "desk", x: 3 * T + 3, y: 4 * T + 10, spr: props.desk("appraise"), dx: -19, dy: -27, box: { x: 3 * T - 15, y: 4 * T - 2, w: 36, h: 12 }, shadow: [36, 6], act: { label: "감정대", id: "appraise" } });
    add({ kind: "desk", x: 3 * T + 3, y: 7 * T + 10, spr: props.desk("polish"), dx: -19, dy: -27, box: { x: 3 * T - 15, y: 7 * T - 2, w: 36, h: 12 }, shadow: [36, 6], act: { label: "연마대", id: "polish" } });
    // 진열장 10개
    CASE_SLOTS.forEach(([tx, ty], i) => {
      const x = tx * T + 8, y = ty * T + 14;
      add({ kind: "case", slot: i, x, y, spr: null, dx: -10, dy: -29, box: { x: x - 8, y: y - 6, w: 16, h: 7 }, shadow: [20, 5], act: { label: "진열장", id: "case" } });
    });
    // 화분 (구석) — 식물이라 생물 금지와 무관
    for (const [tx, ty] of [[1, 2], [18, 2], [1, 9], [6, 9]])
      add({ kind: "plant", x: tx * T + 8, y: ty * T + 13, spr: props.pottedPlant(tx + ty), dx: -8, dy: -22, box: { x: tx * T + 2, y: ty * T + 8, w: 12, h: 6 }, shadow: [14, 4] });
    // 벽 장식
    this.wallArt = [[2 * T + 8, 0, 0], [4 * T + 4, 0, 1], [16 * T + 4, 0, 0]];
    this.lamps = [[1 * T + 8, 2 * T + 2], [8 * T + 8, 2 * T + 2], [18 * T + 8, 2 * T + 2]];
    this.doorZone = { x: 8 * T, y: 10 * T - 4, w: 2 * T, h: 10, to: "island" };
    this.start = { x: 9 * T, y: 9 * T + 10 };
  }

  /** 픽셀 위치가 막혔는지. */
  solidAt(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return true;
    if (this.outdoor) {
      const k = this.kind[Math.floor(y) * this.w + Math.floor(x)];
      if (k === 0) return true;
    } else {
      const ch = this.grid[Math.floor(y / T)][Math.floor(x / T)];
      if (ch === "W" || ch === "w") return true;
      if (ch === "D") return false;
    }
    for (const o of this.objects) {
      const b = o.box;
      if (b && x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return true;
    }
    return false;
  }

  /** 사각형(발 크기)이 막혔는지. */
  blocked(x, y, hw = 4, hh = 3) {
    return this.solidAt(x - hw, y - hh) || this.solidAt(x + hw, y - hh) || this.solidAt(x - hw, y) || this.solidAt(x + hw, y) || this.solidAt(x, y);
  }

  /** 바닥 + 물결 애니메이션. */
  drawGround(frame, cx, cy, t) {
    blitRegion(frame, this.ground, this.w, this.h, cx, cy);
    if (!this.outdoor) return;
    const C = frame.color, fw = frame.w, fh = frame.h;
    // 파도 거품: 물가에서 밀려왔다 빠지는 흰 줄
    const F = this.foam, wave = (Math.sin(t * 1.3) + 1) / 2;
    const reach = 2 + wave * 3.2;
    for (let i = 0; i < F.length; i += 3) {
      const x = F[i] - cx, y = F[i + 1] - cy;
      if (x < 0 || y < 0 || x >= fw || y >= fh) continue;
      const d = F[i + 2];
      if (d <= reach && d > reach - 1.4) C[y * fw + x] = 0xffe6ecd3 + 0; // 밝은 거품 줄
      else if (d < reach - 1.4 && (x + y + Math.floor(t * 4)) % 3 === 0) C[y * fw + x] = 0xffd4d2a7;
    }
    // 반짝임
    const S = this.sparkle;
    for (let i = 0; i < S.length; i += 2) {
      const x = S[i] - cx, y = S[i + 1] - cy;
      if (x < 1 || y < 1 || x >= fw - 1 || y >= fh - 1) continue;
      const ph = (t * 0.8 + hash(S[i], S[i + 1], 3) * 5) % 5;
      if (ph < 0.35) {
        const c = 0xffe6ecd3;
        C[y * fw + x] = c;
        if (ph > 0.1 && ph < 0.25) {
          C[y * fw + x - 1] = 0xffc6b48b;
          C[y * fw + x + 1] = 0xffc6b48b;
        }
      }
    }
  }
}

export { T };
