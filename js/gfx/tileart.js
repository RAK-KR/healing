// 바닥 그림. 지도 전체 바닥을 처음에 한 장으로 그려 두고, 매 프레임 카메라만큼 잘라서 씁니다.
// 도트 느낌: 그라데이션 대신 4×4 디더링으로 색을 나누고, 지형마다 테두리·풀 둔덕·흙 턱을 둡니다.
// 색은 너무 밝지 않게, 차분한 자연색으로.
import { hash, valueNoise } from "../core/rng.js";
import { C, shade } from "./sprite.js";

export const T = 16;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dither = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
/** 0..1 값을 색 단계 목록에서 디더링으로 고름. */
function band(list, v, x, y) {
  const n = list.length - 1, f = Math.max(0, Math.min(n, v * n));
  const i = Math.floor(f);
  return list[i + (f - i > dither(x, y) && i < n ? 1 : 0)];
}

const P = {
  // 바다 (얕은 곳 → 깊은 곳)
  water: [C("#7cbac2"), C("#5c9fb3"), C("#46849f"), C("#386f8c"), C("#2e5f7c")],
  foam: C("#d3e9e6"), foam2: C("#a7d2d4"), crest: C("#77b4c6"), crestDark: C("#27506b"),
  // 모래
  sand: [C("#c9ad7c"), C("#d6bc8a"), C("#e0c99b")], sandDot: C("#b89a6b"), sandWet: [C("#b39670"), C("#bfa27a")],
  ripple: C("#c3a675"), pebble: C("#9c8a74"), pebbleHi: C("#c8b8a0"), shell: C("#e2c3b6"), shellDark: C("#bf9c8e"),
  // 풀
  grass: [C("#4f7d38"), C("#5c8c41"), C("#6a9b4a"), C("#79aa55")], grassTip: C("#90bf64"),
  grassEdge: C("#456f32"), grassLip: C("#36592a"),
  bank: [C("#5e4630"), C("#77593b"), C("#8e6c47")], bankShadow: C("#a88c60"),
  flower: [C("#d88aa0"), C("#e9e1d2"), C("#a593cc"), C("#e3bd62")], flowerCore: C("#e8c75c"), stem: C("#456f32"),
  // 흙길
  path: [C("#a6875c"), C("#b4956a"), C("#c2a479")], pathEdge: C("#8e7150"), pathStone: C("#8c7a64"), pathStoneHi: C("#c9b89c"),
  // 바위 언덕
  rock: [C("#8e877d"), C("#9b9389"), C("#a8a095")], rockLine: C("#6f6961"), rockHi: C("#c2bbaf"),
  rockStone: [C("#8a837a"), C("#a69e93"), C("#bdb5a9"), C("#d2cbbf")], rockShadow: C("#7b746b"), rockEdge: C("#5f5a53"),
  // 나무다리
  plank: [C("#8f6844"), C("#835e3c")], plankLine: C("#5e4129"), plankHi: C("#a8805a"), post: C("#4f3826"), postHi: C("#6b4d33"),
};

const CODE = { "~": 0, "-": 0, ".": 1, ",": 2, '"': 3, ":": 4, "^": 5, "=": 6 };

export function buildIsland(grid) {
  const tw = grid[0].length, th = grid.length, W = tw * T, H = th * T;
  const at = (tx, ty) => (tx < 0 || ty < 0 || tx >= tw || ty >= th ? "~" : grid[ty][tx]);

  // 1) 점마다 지형: 가까운 칸 네 개의 무게로 골라 둥근 계단 모양 경계
  const kind = new Uint8Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const base = at(Math.floor(x / T), Math.floor(y / T));
      if (base === "=") {
        kind[y * W + x] = 6;
        continue;
      }
      const u = x / T - 0.5 + 0.03, v = y / T - 0.5 + 0.03;
      const x0 = Math.floor(u), y0 = Math.floor(v), fu = u - x0, fv = v - y0;
      const su = fu * fu * (3 - 2 * fu), sv = fv * fv * (3 - 2 * fv);
      const wts = [0, 0, 0, 0, 0, 0, 0];
      const add = (tx, ty, w) => {
        let ch = at(tx, ty);
        if (ch === "=") ch = "~";
        wts[CODE[ch]] += w;
      };
      add(x0, y0, (1 - su) * (1 - sv));
      add(x0 + 1, y0, su * (1 - sv));
      add(x0, y0 + 1, (1 - su) * sv);
      add(x0 + 1, y0 + 1, su * sv);
      const g2 = wts[2] + wts[3];
      let best = 0, bw = wts[0];
      if (wts[1] > bw) (best = 1), (bw = wts[1]);
      if (g2 > bw) (best = wts[3] > wts[2] ? 3 : 2), (bw = g2);
      if (wts[4] + 0.1 > bw) (best = 4), (bw = wts[4] + 0.1);
      if (wts[5] > bw) (best = 5), (bw = wts[5]);
      kind[y * W + x] = best;
    }
  const K = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : kind[y * W + x]);
  const isGrass = (k) => k === 2 || k === 3;
  const low = (k) => k === 1 || k === 5; // 풀보다 낮은 땅 (풀 둔덕 아래로 흙 턱이 보임)

  // 2) 거리
  const dWater = bfs(W, H, (i) => kind[i] !== 0 && kind[i] !== 6, 40);
  const dLand = bfs(W, H, (i) => kind[i] === 0, 8);

  // 3) 바탕색 (디더링)
  const g = new Uint32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x, k = kind[i];
      let c;
      if (k === 0 || k === 6) {
        const d = dWater[i];
        if (d <= 1) c = P.foam;
        else if (d <= 3) c = (x + y) % 2 ? P.foam2 : P.water[0];
        else {
          const v = Math.min(1, (d - 3) / 28 + (valueNoise(x / 16, y / 10, 21) - 0.5) * 0.22);
          c = band(P.water, v, x, y);
        }
      } else if (k === 1) {
        const dl = dLand[i];
        if (dl <= 2) c = P.sandWet[0];
        else if (dl <= 4) c = band([P.sandWet[1], P.sand[1]], (dl - 2) / 2.5, x, y);
        else {
          const n = valueNoise(x / 9, y / 7, 5) * 0.7 + valueNoise(x / 3, y / 3, 6) * 0.3;
          c = band(P.sand, n, x, y);
          // 바람 물결 무늬
          const r = Math.sin((y + valueNoise(x / 14, y / 14, 7) * 9) * 0.85 + x * 0.05);
          if (r > 0.93) c = P.ripple;
          if (hash(x, y, 1) < 0.02) c = P.sandDot;
        }
      } else if (isGrass(k)) {
        const n = valueNoise(x / 11, y / 9, 2) * 0.65 + valueNoise(x / 4, y / 4, 3) * 0.35;
        c = band(P.grass, 0.15 + n * 0.8, x, y);
        if (hash(x, y, 4) < 0.015) c = P.grass[0];
      } else if (k === 4) {
        const n = valueNoise(x / 6, y / 6, 8) * 0.7 + hash(x, y, 9) * 0.3;
        c = band(P.path, n, x, y);
      } else if (k === 5) {
        const n = valueNoise(x / 10, y / 8, 10) * 0.7 + valueNoise(x / 3, y / 3, 11) * 0.3;
        c = band(P.rock, n, x, y);
        if (hash(x, y, 12) < 0.02) c = P.rockLine;
      }
      g[i] = c;
    }

  // 4) 경계: 풀 둘레, 풀 둔덕 아래 흙 턱, 흙길·바위 테두리
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x, k = kind[i];
      if (isGrass(k)) {
        const s = K(x, y + 1);
        if (!isGrass(s) && s !== 4) g[i] = P.grassLip;
        else if (!isGrass(K(x, y - 1)) && K(x, y - 1) !== 4) g[i] = P.grassEdge;
        else if ((!isGrass(K(x + 1, y)) && K(x + 1, y) !== 4) || (!isGrass(K(x - 1, y)) && K(x - 1, y) !== 4)) g[i] = P.grassEdge;
        else if (!isGrass(K(x, y + 2)) && K(x, y + 2) !== 4 && (x + y) % 2) g[i] = P.grassEdge;
      } else if (low(k)) {
        // 풀 둔덕 바로 아래: 흙 턱 3줄 + 그늘
        if (isGrass(K(x, y - 1))) g[i] = P.bank[0];
        else if (isGrass(K(x, y - 2))) g[i] = hash(x, y, 13) < 0.25 ? P.bank[0] : P.bank[1];
        else if (isGrass(K(x, y - 3))) g[i] = (x + y) % 3 === 0 ? P.bank[1] : P.bank[2];
        else if (isGrass(K(x, y - 4))) g[i] = k === 1 ? P.bankShadow : P.rockShadow;
        else if (k === 5) {
          if (K(x, y + 1) !== 5 && !isGrass(K(x, y + 1))) g[i] = P.rockEdge;
          else if ((K(x + 1, y) !== 5 && !isGrass(K(x + 1, y))) || (K(x - 1, y) !== 5 && !isGrass(K(x - 1, y)))) g[i] = P.rockLine;
        }
      } else if (k === 4) {
        if (K(x + 1, y) !== 4 || K(x - 1, y) !== 4 || K(x, y - 1) !== 4 || K(x, y + 1) !== 4) g[i] = P.pathEdge;
        else if (isGrass(K(x, y - 2)) && (x + y) % 2) g[i] = P.pathEdge;
      }
    }

  // 5) 무늬
  const inK = (x, y, f) => x >= 0 && y >= 0 && x < W && y < H && f(kind[y * W + x]);
  const put = (x, y, c, f) => {
    if (inK(x, y, f)) g[y * W + x] = c;
  };
  const inner = (x, y, f, r) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (!inK(x + dx, y + dy, f)) return false;
    return true;
  };
  // 풀 포기와 꽃
  for (let cy = 0; cy < H; cy += 5)
    for (let cx = 0; cx < W; cx += 5) {
      const h1 = hash(cx, cy, 20), x = cx + Math.floor(hash(cx, cy, 21) * 4), y = cy + Math.floor(hash(cx, cy, 22) * 4);
      const k = K(x, y);
      if (!isGrass(k) || !inner(x, y, isGrass, 3)) continue;
      if (k === 3 && h1 < 0.5) {
        const fc = P.flower[Math.floor(hash(cx, cy, 23) * P.flower.length)];
        put(x, y + 1, P.stem, isGrass);
        put(x, y + 2, P.stem, isGrass);
        put(x - 1, y + 2, P.grass[3], isGrass);
        put(x, y - 1, fc, isGrass); put(x - 1, y, fc, isGrass); put(x + 1, y, fc, isGrass); put(x, y + 1, shade(fc, 0.8), isGrass);
        put(x, y, P.flowerCore, isGrass);
      } else if (h1 < 0.42) {
        // 풀 포기: 진한 뿌리 + 밝은 잎끝, 크기 세 가지
        const s = h1 < 0.1 ? 3 : h1 < 0.25 ? 2 : 1;
        for (let b = -s; b <= s; b += 2) {
          put(x + b, y, P.grass[0], isGrass);
          put(x + b, y - 1, P.grass[1], isGrass);
          if (s > 1) put(x + b + (b < 0 ? -1 : b > 0 ? 1 : 0), y - 2, P.grassTip, isGrass);
          else put(x + b, y - 2, P.grassTip, isGrass);
        }
      } else if (h1 < 0.5) {
        put(x, y, P.grass[0], isGrass);
        put(x + 1, y, P.grass[0], isGrass);
      }
    }
  // 흙길 조약돌
  for (let cy = 0; cy < H; cy += 5)
    for (let cx = 0; cx < W; cx += 5) {
      const x = cx + Math.floor(hash(cx, cy, 25) * 4), y = cy + Math.floor(hash(cx, cy, 26) * 4);
      if (hash(cx, cy, 27) > 0.3 || !inner(x, y, (q) => q === 4, 1)) continue;
      const f = (q) => q === 4;
      put(x, y, P.pathStone, f); put(x + 1, y, P.pathStone, f); put(x, y - 1, P.pathStoneHi, f); put(x + 1, y + 1, P.pathEdge, f);
    }
  // 모래 조약돌·조개
  for (let cy = 0; cy < H; cy += 7)
    for (let cx = 0; cx < W; cx += 7) {
      const h1 = hash(cx, cy, 28), x = cx + Math.floor(hash(cx, cy, 29) * 5), y = cy + Math.floor(hash(cx, cy, 30) * 5);
      const f = (q) => q === 1;
      if (!inner(x, y, f, 2) || dLand[y * W + x] < 4) continue;
      if (h1 < 0.05) {
        put(x, y, P.shell, f); put(x + 1, y, P.shell, f); put(x + 2, y, P.shellDark, f); put(x, y - 1, C("#efd9cf"), f); put(x + 1, y - 1, P.shell, f); put(x + 1, y + 1, P.sandDot, f);
      } else if (h1 < 0.14) {
        put(x, y, P.pebble, f); put(x + 1, y, P.pebble, f); put(x, y - 1, P.pebbleHi, f); put(x, y + 1, P.sandDot, f); put(x + 1, y + 1, P.sandDot, f);
      }
    }
  // 바위 언덕 돌멩이: 그늘 + 테두리 + 4단 명암
  const isRock = (q) => q === 5;
  for (let cy = 0; cy < H; cy += 8)
    for (let cx = 0; cx < W; cx += 8) {
      const h1 = hash(cx, cy, 60);
      if (h1 > 0.3) continue;
      const x = cx + 2 + Math.floor(hash(cx, cy, 61) * 4), y = cy + 2 + Math.floor(hash(cx, cy, 62) * 4);
      if (!inner(x, y, isRock, 4)) continue;
      const rx = h1 < 0.08 ? 3.6 : h1 < 0.2 ? 2.7 : 2.0, ry = rx * 0.7;
      const pts = [];
      for (let yy = Math.floor(y - ry - 1); yy <= y + ry + 1; yy++)
        for (let xx = Math.floor(x - rx - 1); xx <= x + rx + 1; xx++) {
          const u = (xx + 0.5 - x) / rx, v = (yy + 0.5 - y) / ry;
          if (u * u + v * v <= 1) pts.push([xx, yy, u, v]);
        }
      const set = new Set(pts.map(([a, b]) => a + "," + b));
      for (const [xx, yy] of pts) {
        put(xx + 1, yy + 1, P.rockShadow, isRock);
        put(xx + 1, yy + 2, P.rockShadow, isRock);
      }
      for (const [xx, yy, u, v] of pts) {
        const l = -u * 0.45 - v * 0.8;
        g[yy * W + xx] = l > 0.55 ? P.rockStone[3] : l > 0.05 ? P.rockStone[2] : l > -0.45 ? P.rockStone[1] : P.rockStone[0];
      }
      for (const [xx, yy] of pts)
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!set.has(xx + dx + "," + (yy + dy))) put(xx + dx, yy + dy, P.rockEdge, isRock);
    }
  // 바위 언덕 금
  for (let cy = 0; cy < H; cy += 11)
    for (let cx = 0; cx < W; cx += 11) {
      if (hash(cx, cy, 70) > 0.3) continue;
      let x = cx + Math.floor(hash(cx, cy, 71) * 7), y = cy + Math.floor(hash(cx, cy, 72) * 7);
      if (!inner(x, y, isRock, 5)) continue;
      for (let s2 = 0; s2 < 6; s2++) {
        const c0 = g[y * W + x];
        if (c0 === P.rock[0] || c0 === P.rock[1] || c0 === P.rock[2]) {
          g[y * W + x] = P.rockLine;
          if (inK(x + 1, y, isRock) && g[y * W + x + 1] !== P.rockLine) g[y * W + x + 1] = P.rockHi;
        }
        y += 1;
        if (hash(x, y, 73) < 0.45) x += hash(x, y, 74) < 0.5 ? -1 : 1;
      }
    }
  // 바다 물결 (위 밝은 줄 + 아래 그늘 한 줄)
  for (let cy = 0; cy < H; cy += 11)
    for (let cx = (cy / 11) % 2 ? 9 : 0; cx < W; cx += 18) {
      const x = cx + Math.floor(hash(cx, cy, 30) * 8), y = cy + Math.floor(hash(cx, cy, 31) * 5);
      if (!inK(x, y, (q) => q === 0) || dWater[y * W + x] < 9) continue;
      const len = 3 + Math.floor(hash(cx, cy, 32) * 4), f = (q) => q === 0;
      for (let dx = 0; dx < len; dx++) {
        const yy = y + (dx === 0 || dx === len - 1 ? 1 : 0);
        put(x + dx, yy, P.crest, f);
        if (dWater[y * W + x] > 18) put(x + dx, yy + 1, P.crestDark, f);
      }
    }

  // 6) 나무다리
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (kind[y * W + x] === 6) g[y * W + x] = plank(x, y, K);

  // 거품·반짝임 자리 (매 프레임 움직임)
  const foam = [], sparkle = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (kind[i] !== 0) continue;
      const d = dWater[i];
      if (d >= 2 && d <= 5) foam.push(x, y, d);
      else if (d > 10 && hash(x, y, 40) < 0.004) sparkle.push(x, y);
    }
  return { w: W, h: H, tw, th, ground: g, kind, dist: dWater, foam: Int16Array.from(foam), sparkle: Int16Array.from(sparkle) };
}

function bfs(W, H, isSeed, max) {
  const dist = new Uint8Array(W * H).fill(255), q = new Int32Array(W * H);
  let qh = 0, qt = 0;
  for (let i = 0; i < W * H; i++) if (isSeed(i)) (dist[i] = 0), (q[qt++] = i);
  while (qh < qt) {
    const i = q[qh++], d = dist[i];
    if (d >= max) continue;
    const x = i % W, y = (i / W) | 0;
    if (x > 0 && dist[i - 1] > d + 1) (dist[i - 1] = d + 1), (q[qt++] = i - 1);
    if (x < W - 1 && dist[i + 1] > d + 1) (dist[i + 1] = d + 1), (q[qt++] = i + 1);
    if (y > 0 && dist[i - W] > d + 1) (dist[i - W] = d + 1), (q[qt++] = i - W);
    if (y < H - 1 && dist[i + W] > d + 1) (dist[i + W] = d + 1), (q[qt++] = i + W);
  }
  return dist;
}

function plank(x, y, K) {
  const edgeL = K(x - 1, y) !== 6, edgeR = K(x + 1, y) !== 6;
  if (edgeL || edgeR) return y % 10 < 2 ? P.postHi : P.post;
  const row = Math.floor(y / 5);
  if (y % 5 === 4) return P.plankLine;
  if (y % 5 === 0) return P.plankHi;
  if ((x + row * 7) % 13 === 0) return P.plankLine;
  if (hash(x, y, 80) < 0.06) return P.plankLine;
  return P.plank[row % 2];
}

// ---- 실내 바닥 (박물관) ----
const IN = {
  top: [C("#2b2024"), C("#3a2a2c"), C("#4a3636")],
  paper: [C("#5d6b5c"), C("#66755f"), C("#718066")], paperLine: C("#56634f"), molding: C("#a8916e"), moldingDark: C("#6e5a44"),
  wains: [C("#4f3826"), C("#674a32"), C("#7a5a3c")], wainsHi: C("#8e6c47"),
  floor: [C("#6e5038"), C("#7d5b3f"), C("#8a6648"), C("#987352")], floorLine: C("#4f3826"),
  rug: [C("#5e2a2e"), C("#71353a"), C("#843f44")], rugGold: C("#b8913c"), rugGoldDark: C("#8a6a2a"), rugIn: C("#3e4f5e"),
};

/** 실내 바닥. grid 글자: W 벽 윗면, w 벽 앞면(벽지+징두리), . 나무 바닥, r 깔개, D 문 */
export function buildInterior(grid) {
  const tw = grid[0].length, th = grid.length, W = tw * T, H = th * T;
  const g = new Uint32Array(W * H);
  const at = (tx, ty) => (tx < 0 || ty < 0 || tx >= tw || ty >= th ? "W" : grid[ty][tx]);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const tx = Math.floor(x / T), ty = Math.floor(y / T), ch = grid[ty][tx], lx = x % T, ly = y % T, r = hash(x, y, 5);
      let c;
      if (ch === "W") {
        // 벽 윗면: 짙은 나무 + 안쪽 테두리
        c = band(IN.top, 0.5 + (valueNoise(x / 6, y / 6, 3) - 0.5) * 0.6, x, y);
        const inner = (at(tx + 1, ty) !== "W" && lx >= 13) || (at(tx - 1, ty) !== "W" && lx <= 2) || (at(tx, ty + 1) !== "W" && at(tx, ty + 1) !== "w" && ly >= 13);
        if (inner) c = IN.top[2];
        if ((at(tx + 1, ty) !== "W" && lx === 15) || (at(tx - 1, ty) !== "W" && lx === 0)) c = IN.moldingDark;
      } else if (ch === "w") {
        if (ly <= 1) c = ly === 0 ? IN.moldingDark : IN.molding;
        else if (ly >= 10) {
          // 징두리 나무판
          c = band(IN.wains, 0.55 - (ly - 10) * 0.08, x, y);
          if (ly === 10) c = IN.wainsHi;
          if (ly === 15) c = IN.wains[0];
          if (x % 16 === 0 || x % 16 === 15) c = IN.wains[0];
        } else {
          // 벽지: 세로 줄무늬 + 작은 꽃무늬
          c = band(IN.paper, 0.5 + (x % 8 < 4 ? 0.15 : -0.15), x, y);
          if (x % 8 === 0) c = IN.paperLine;
          if ((x + 4) % 8 === 0 && (ly === 5)) c = IN.paper[2];
          if (ly === 9) c = IN.paperLine;
        }
      } else if (ch === "D") {
        c = ly < 3 ? IN.moldingDark : C("#1d1820");
        if (ly >= 10 && lx > 1 && lx < 14) c = C("#3e4f5e");
      } else {
        // 나무 바닥: 가로 널 (3px 높이 줄), 엇갈린 이음매
        const row = Math.floor(y / 4), seam = (row * 13) % 24;
        const v = 0.45 + (hash(Math.floor((x + seam) / 24), row, 7) - 0.5) * 0.45 + (valueNoise(x / 9, y / 3, 8) - 0.5) * 0.2;
        c = band(IN.floor, v, x, y);
        if (y % 4 === 3) c = IN.floorLine;
        if ((x + seam) % 24 === 0) c = IN.floorLine;
        if (r < 0.01) c = IN.floor[0];
        if (ch === "r") {
          const L = at(tx - 1, ty) === "r", R = at(tx + 1, ty) === "r", U = at(tx, ty - 1) === "r", Dn = at(tx, ty + 1) === "r";
          const dl = L ? 99 : lx, dr = R ? 99 : 15 - lx, du = U ? 99 : ly, dd = Dn ? 99 : 15 - ly, d = Math.min(dl, dr, du, dd);
          c = band(IN.rug, 0.5 + (valueNoise(x / 3, y / 3, 9) - 0.5) * 0.4, x, y);
          if (d === 0) c = IN.rugGoldDark;
          else if (d === 1) c = IN.rugGold;
          else if (d === 3) c = (x + y) % 2 ? IN.rugGold : IN.rug[0];
          // 가운데 마름모 무늬
          const mx = (x % 16) - 7.5, my = (y % 16) - 7.5;
          if (d > 4 && Math.abs(Math.abs(mx) + Math.abs(my) - 4) < 0.6) c = IN.rugGold;
          if (d > 4 && Math.abs(mx) + Math.abs(my) < 2) c = IN.rugIn;
        }
        // 벽 바로 아래 그늘
        if (at(tx, ty - 1) === "w" && ly < 4) c = shade(c, 0.7 + ly * 0.07);
        if (at(tx - 1, ty) === "W" && lx < 2) c = shade(c, 0.75);
      }
      g[y * W + x] = c;
    }
  return { w: W, h: H, tw, th, ground: g, kind: null, dist: null, foam: new Int16Array(0), sparkle: new Int16Array(0) };
}
