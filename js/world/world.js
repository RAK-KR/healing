// 지도 한 장(섬, 박물관 본관, 화석관): 바닥 그림, 물건 목록, 문, 부딪힘 판정, 물결 그리기.
import { buildIsland, buildInterior, T } from "../gfx/tileart.js";
import * as props from "../gfx/props.js";
import { blitRegion } from "../core/screen.js";
import { ISLAND } from "../../data/island.js";
import { MUSEUM_GRID, MINERAL_CASES, FOSSIL_GRID, FOSSIL_CASES, STANDS } from "../../data/interiors.js";
import { MINERALS } from "../../data/minerals.js";
import { FOSSILS, SKELETONS } from "../../data/fossils.js";
import { hash } from "../core/rng.js";

const SMALL_FOSSILS = FOSSILS.filter((f) => !f.skeleton);

/**
 * 물건 하나:
 *  { kind, x, y (발밑 기준 위치), spr, dx, dy (그림 왼쪽 위까지 거리), box (부딪힘 사각형, 없으면 통과),
 *    shadow:[w,h], act:{ label, id } (마주 보고 Z로 조사), lights:[[x,y,r,color,k]] (밤에 켜짐) }
 * 문: { x, y, w, h, to, key (그쪽으로 걸어가면 들어감), spawn:{x,y,dir}, need (열리는 조건 이름) }
 */
export class World {
  constructor(id) {
    this.id = id;
    this.objects = [];
    this.doors = [];
    if (id === "island") this.buildIsland();
    else if (id === "museum") this.buildMuseum();
    else this.buildFossil();
  }

  add(o) {
    this.objects.push(o);
    return o;
  }

  buildIsland() {
    const m = buildIsland(ISLAND.grid);
    Object.assign(this, { w: m.w, h: m.h, ground: m.ground, kind: m.kind, dist: m.dist, foam: m.foam, sparkle: m.sparkle, outdoor: true });
    const add = (o) => this.add(o);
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
    ISLAND.strata.forEach(([tx, ty], i) => {
      const x = tx * T + 16, y = ty * T + 14;
      add({ kind: "strata", idx: i, x, y, spr: null, dx: -17, dy: -29, box: { x: x - 14, y: y - 10, w: 28, h: 11 }, shadow: [32, 6], act: { label: "지층 바위", id: "strata" } });
    });
    // 박물관
    {
      const mx = ISLAND.museum.x * T, my = ISLAND.museum.y * T;
      const baseY = my + 5 * T;
      add({ kind: "museum", x: mx + 56, y: baseY, spr: props.museum(), dx: -58, dy: -82, box: { x: mx + 2, y: baseY - 48, w: 108, h: 47 }, sign: "박물관",
        lights: props.MUSEUM_WINDOWS.map(([wx, wy, ww, wh]) => [mx - 2 + wx + ww / 2, baseY - 82 + wy + wh / 2, 26, 0xffb8e6ff, 0.55]) });
      this.doors.push({ x: mx + 44, y: baseY - 2, w: 24, h: 10, to: "museum", key: "up", spawn: { x: 9 * T, y: 9 * T + 10, dir: "up" } });
      this.doorFront = { x: mx + 56, y: baseY + 10 };
      for (const lx of [mx + 30, mx + 82]) add({ kind: "lamp", x: lx, y: baseY + 14, spr: props.lamp(), dx: -5, dy: -25, box: { x: lx - 3, y: baseY + 11, w: 6, h: 4 }, shadow: [10, 4], lights: [[lx, baseY - 6, 34, 0xff6fc8ff, 0.75]] });
    }
    {
      const x = ISLAND.tent.x * T + 26, y = (ISLAND.tent.y + 2) * T - 1;
      add({ kind: "tent", x, y, spr: props.tent(), dx: -27, dy: -42, box: { x: x - 24, y: y - 20, w: 48, h: 19 }, shadow: [50, 8],
        act: { label: "쉬기", id: "tent", zone: { x: x - 10, y: y - 2, w: 20, h: 14 } }, lights: [[x + 16, y - 13, 26, 0xff5ab4ff, 0.7]] });
    }
    {
      const x = ISLAND.sellbox.x * T + 8, y = ISLAND.sellbox.y * T + 14;
      add({ kind: "sellbox", x, y, spr: props.sellbox(), dx: -10, dy: -21, box: { x: x - 8, y: y - 6, w: 16, h: 7 }, shadow: [18, 5], act: { label: "판매함", id: "sellbox" } });
    }
    {
      const x = ISLAND.board.x * T + 8, y = ISLAND.board.y * T + 14;
      add({ kind: "board", x, y, spr: props.board(), dx: -11, dy: -25, box: { x: x - 9, y: y - 4, w: 18, h: 5 }, shadow: [20, 5], act: { label: "게시판", id: "board" } });
    }
    add({ kind: "boat", x: ISLAND.boat.x * T, y: ISLAND.boat.y * T + 18, spr: props.boat(), dx: -18, dy: -19, bob: true });
    this.start = { x: ISLAND.start.x * T, y: ISLAND.start.y * T };
    // 화석 자국 후보: 풀밭 칸 중 길·물건에서 떨어진 곳
    this.markSpots = [];
    const g = ISLAND.grid;
    for (let ty = 2; ty < g.length - 2; ty++)
      for (let tx = 2; tx < g[0].length - 2; tx++) {
        if (g[ty][tx] !== "," && g[ty][tx] !== '"') continue;
        let ok = true;
        for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1 && ok; dx++) if (!",\"".includes(g[ty + dy][tx + dx])) ok = false;
        const px = tx * T + 8, py = ty * T + 10;
        for (const o of this.objects) {
          const b = o.box;
          if (b && px > b.x - 14 && px < b.x + b.w + 14 && py > b.y - 14 && py < b.y + b.h + 20) ok = false;
        }
        if (ok) this.markSpots.push([tx, ty]);
      }
  }

  /** 그날의 화석 자국을 물건으로 붙임. marks: [{x,y,dug}] (칸 좌표) */
  setMarks(marks) {
    this.objects = this.objects.filter((o) => o.kind !== "mark");
    marks.forEach((m, i) => {
      if (m.dug) return;
      const x = m.x * T + 8, y = m.y * T + 9;
      this.add({ kind: "mark", idx: i, x, y: y - 6, spr: props.fossilMark(i % 3), dx: -8, dy: 0, flat: true, box: { x: x - 6, y: y - 3, w: 12, h: 6 }, act: { label: "땅 파기", id: "mark" } });
    });
  }

  buildMuseum() {
    const m = buildInterior(MUSEUM_GRID);
    Object.assign(this, { w: m.w, h: m.h, ground: m.ground, kind: null, foam: m.foam, sparkle: m.sparkle, outdoor: false, grid: MUSEUM_GRID });
    const add = (o) => this.add(o);
    add({ kind: "desk", x: 3 * T + 3, y: 4 * T + 10, spr: props.desk("appraise"), dx: -19, dy: -27, box: { x: 3 * T - 15, y: 4 * T - 2, w: 36, h: 12 }, shadow: [36, 6], act: { label: "감정대", id: "appraise" } });
    add({ kind: "desk", x: 3 * T + 3, y: 7 * T + 10, spr: props.desk("polish"), dx: -19, dy: -27, box: { x: 3 * T - 15, y: 7 * T - 2, w: 36, h: 12 }, shadow: [36, 6], act: { label: "연마대", id: "polish" } });
    add({ kind: "locker", x: 6 * T + 8, y: 2 * T + 13, spr: props.locker(), dx: -11, dy: -27, box: { x: 6 * T, y: 2 * T + 6, w: 16, h: 8 }, shadow: [20, 4], act: { label: "보관함", id: "locker" } });
    add({ kind: "chest", x: 6 * T + 8, y: 9 * T + 12, spr: props.chest(), dx: -11, dy: -17, box: { x: 6 * T - 1, y: 9 * T + 6, w: 18, h: 7 }, shadow: [20, 4], act: { label: "창고", id: "storage" } });
    MINERAL_CASES.forEach(([tx, ty], i) => {
      const x = tx * T + 8, y = ty * T + 14;
      add({ kind: "case", cid: MINERALS[i] && MINERALS[i].id, x, y, spr: null, dx: -10, dy: -29, box: { x: x - 8, y: y - 6, w: 16, h: 7 }, shadow: [20, 5], act: { label: "진열장", id: "case" } });
    });
    add({ kind: "notice", x: 28 * T + 8, y: 4 * T + 6, spr: props.noticeBoard(), dx: -11, dy: -25, box: { x: 28 * T, y: 4 * T, w: 16, h: 7 }, shadow: [20, 4], act: { label: "증축 게시판", id: "expand" } });
    add({ kind: "repay", x: 28 * T + 8, y: 8 * T + 6, spr: props.repayBox(), dx: -9, dy: -19, box: { x: 28 * T + 1, y: 8 * T, w: 14, h: 7 }, shadow: [18, 4], act: { label: "상환함", id: "repay" } });
    for (const [tx, ty] of [[1, 2], [1, 9], [10, 2]])
      add({ kind: "plant", x: tx * T + 8, y: ty * T + 13, spr: props.pottedPlant(tx + ty), dx: -8, dy: -22, box: { x: tx * T + 2, y: ty * T + 8, w: 12, h: 6 }, shadow: [14, 4] });
    // 화석관으로 가는 문 (짓기 전에는 가림막)
    this.barrier = add({ kind: "barrier", x: 29 * T + 7, y: 7 * T, spr: props.barrier(), dx: -7, dy: -34, box: { x: 29 * T - 2, y: 5 * T, w: 18, h: 32 }, act: { label: "공사 예정", id: "expand" }, needOff: "fossil" });
    this.doors.push({ x: 29 * T + 6, y: 5 * T, w: 10, h: 2 * T, to: "fossil", key: "right", need: "fossil", spawn: { x: 1 * T + 10, y: 6 * T + 2, dir: "right" } });
    this.doors.push({ x: 8 * T, y: 10 * T - 4, w: 2 * T, h: 10, to: "island", key: "down", spawn: "front" });
    this.wallArt = [[2 * T + 8, 0, 0], [4 * T + 4, 0, 1], [24 * T + 4, 0, 0], [20 * T + 4, 0, 1]];
    this.windows = [[6 * T + 8, 1], [8 * T + 8, 1], [26 * T, 1]];
    this.plaques = [{ x: 19 * T, hall: "mineral" }];
    this.lamps = [[1 * T + 8, 2 * T + 2], [10 * T + 8, 2 * T + 2], [19 * T + 8, 2 * T + 2], [28 * T + 8, 2 * T + 2]];
    this.start = { x: 9 * T, y: 9 * T + 10 };
  }

  buildFossil() {
    const m = buildInterior(FOSSIL_GRID);
    Object.assign(this, { w: m.w, h: m.h, ground: m.ground, kind: null, foam: m.foam, sparkle: m.sparkle, outdoor: false, grid: FOSSIL_GRID });
    const add = (o) => this.add(o);
    FOSSIL_CASES.forEach(([tx, ty], i) => {
      const x = tx * T + 8, y = ty * T + 14;
      add({ kind: "case", cid: SMALL_FOSSILS[i] && SMALL_FOSSILS[i].id, x, y, spr: null, dx: -10, dy: -29, box: { x: x - 8, y: y - 6, w: 16, h: 7 }, shadow: [20, 5], act: { label: "진열장", id: "case" } });
    });
    STANDS.forEach(([tx, ty], i) => {
      const x = tx * T, y = ty * T + 10;
      add({ kind: "stand", sk: SKELETONS[i].id, x, y, spr: null, dx: -34, dy: -16, box: { x: x - 30, y: y - 10, w: 60, h: 12 }, shadow: [64, 6], act: { label: "큰 뼈대", id: "stand" } });
    });
    for (const [tx, ty] of [[1, 2], [18, 2], [18, 9], [1, 9]])
      add({ kind: "plant", x: tx * T + 8, y: ty * T + 13, spr: props.pottedPlant(tx * 3 + ty), dx: -8, dy: -22, box: { x: tx * T + 2, y: ty * T + 8, w: 12, h: 6 }, shadow: [14, 4] });
    this.doors.push({ x: 0, y: 5 * T, w: 8, h: 2 * T, to: "museum", key: "left", spawn: { x: 28 * T + 4, y: 6 * T + 2, dir: "left" } });
    this.wallArt = [[3 * T, 0, 1], [15 * T, 0, 0]];
    this.windows = [[7 * T, 1], [11 * T, 1]];
    this.plaques = [{ x: 10 * T, hall: "fossil" }];
    this.lamps = [[4 * T + 8, 2 * T + 2], [10 * T, 2 * T + 2], [15 * T + 8, 2 * T + 2]];
    this.start = { x: 2 * T, y: 6 * T + 2 };
  }

  /** 픽셀 위치가 막혔는지. state를 주면 공사 가림막 같은 조건부 물건도 봄. */
  solidAt(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return true;
    if (this.outdoor) {
      if (this.kind[Math.floor(y) * this.w + Math.floor(x)] === 0) return true;
    } else {
      const ch = this.grid[Math.floor(y / T)][Math.floor(x / T)];
      if (ch === "W" || ch === "w") return true;
    }
    for (const o of this.objects) {
      const b = o.box;
      if (!b || o.hidden) continue;
      if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return true;
    }
    return false;
  }
  blocked(x, y, hw = 4, hh = 3) {
    return this.solidAt(x - hw, y - hh) || this.solidAt(x + hw, y - hh) || this.solidAt(x - hw, y) || this.solidAt(x + hw, y) || this.solidAt(x, y);
  }

  drawGround(frame, cx, cy, t) {
    blitRegion(frame, this.ground, this.w, this.h, cx, cy);
    if (!this.outdoor) return;
    const C = frame.color, fw = frame.w, fh = frame.h;
    const F = this.foam, wave = (Math.sin(t * 1.3) + 1) / 2;
    const reach = 2 + wave * 3.2;
    for (let i = 0; i < F.length; i += 3) {
      const x = F[i] - cx, y = F[i + 1] - cy;
      if (x < 0 || y < 0 || x >= fw || y >= fh) continue;
      const d = F[i + 2];
      if (d <= reach && d > reach - 1.4) C[y * fw + x] = 0xffe6ecd3;
      else if (d < reach - 1.4 && (x + y + Math.floor(t * 4)) % 3 === 0) C[y * fw + x] = 0xffd4d2a7;
    }
    const S = this.sparkle;
    for (let i = 0; i < S.length; i += 2) {
      const x = S[i] - cx, y = S[i + 1] - cy;
      if (x < 1 || y < 1 || x >= fw - 1 || y >= fh - 1) continue;
      const ph = (t * 0.8 + hash(S[i], S[i + 1], 3) * 5) % 5;
      if (ph < 0.35) {
        C[y * fw + x] = 0xffe6ecd3;
        if (ph > 0.1 && ph < 0.25) {
          C[y * fw + x - 1] = 0xffc6b48b;
          C[y * fw + x + 1] = 0xffc6b48b;
        }
      }
    }
  }
}

export { T, SMALL_FOSSILS };
