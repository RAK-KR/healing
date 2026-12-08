// 섬과 박물관의 물건 그림: 나무, 덤불, 바위, 박물관, 텐트, 판매함, 게시판, 배, 진열장, 감정대, 연마대.
// 바닥과 같은 차분한 색, 4×4 디더링 명암, 진한 테두리. 처음 한 번 그려서 저장해 두고 씁니다.
import { Pix, C, shade, mixc, tone, INK } from "./sprite.js";
import { hash, valueNoise } from "../core/rng.js";

const OUT = INK;
const cache = {};
const once = (k, f) => cache[k] || (cache[k] = f());

const LEAF = [C("#24452a"), C("#2f5a2f"), C("#3e7034"), C("#4f863d"), C("#66a04b"), C("#86b962")];
const BARK = [C("#3a2a1f"), C("#4f3826"), C("#674a32"), C("#82603f")];
const STONE = [C("#5b554e"), C("#6f6860"), C("#867e74"), C("#9e968b"), C("#b8b0a4"), C("#d2cbbf")];

// ---- 나무: 울퉁불퉁한 잎 덩어리 + 껍질 무늬 줄기 + 뿌리 ----
export function tree(variant = 0) {
  return once("tree" + variant, () => {
    const W = 34, H = 42, p = new Pix(W, H);
    // 줄기와 뿌리
    for (let y = 24; y < 39; y++) {
      const half = y > 35 ? 4 + (y - 35) * 0.8 : 3;
      for (let x = Math.floor(17 - half); x < 17 + half; x++) {
        const u = (x + 0.5 - 17) / half;
        p.px(x, y, tone(BARK, 0.75 - u * 0.55 + (hash(x, y, 9) - 0.5) * 0.15, x, y));
      }
    }
    for (let y = 26; y < 37; y += 3) p.px(15 + (y % 2), y, BARK[0]);
    p.px(18, 29, BARK[0]);
    p.px(18, 30, BARK[0]);
    // 잎: 작은 공 여러 개를 겹쳐 울퉁불퉁한 덩어리
    const R = (i) => hash(i, variant, 1);
    const balls = [[17, 15, 12, 10]];
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + R(i) * 0.4;
      balls.push([17 + Math.cos(a) * 10.5, 14 + Math.sin(a) * 8.5, 4.2 + R(i + 20) * 2, 3.8 + R(i + 40) * 1.6]);
    }
    balls.push([12, 9, 5, 4], [21, 8, 5, 4], [17, 5, 5, 4]);
    for (const [cx, cy, rx, ry] of balls)
      p.ellipse(cx, cy, rx, ry, 0, (x, y) => {
        // 빛은 왼쪽 위에서: 덩어리 전체 기준 + 공마다 작은 볼록함
        const gu = (x + 0.5 - 17) / 16, gv = (y + 0.5 - 14) / 13;
        const lu = (x + 0.5 - cx) / rx, lv = (y + 0.5 - cy) / ry;
        const l = 0.55 - gu * 0.35 - gv * 0.55 - lu * 0.12 - lv * 0.18 + (valueNoise(x / 3, y / 3, variant) - 0.5) * 0.25;
        return tone(LEAF, l, x, y);
      });
    // 잎 결: 밝은 곳에 짧은 잎 모양 점
    for (let i = 0; i < 26; i++) {
      const x = 4 + Math.floor(hash(i, variant, 3) * 26), y = 3 + Math.floor(hash(i, variant, 4) * 22);
      const c = p.get(x, y);
      if (c === LEAF[3] || c === LEAF[4]) {
        p.px(x, y, LEAF[5]);
        p.over(x - 1, y + 1, LEAF[4]);
      } else if (c === LEAF[2]) {
        p.px(x, y, LEAF[1]);
        p.over(x + 1, y - 1, LEAF[1]);
      }
    }
    // 열매 대신 하얀 꽃망울 몇 개 (나무마다 다름)
    if (variant % 3 === 1)
      for (let i = 0; i < 5; i++) {
        const x = 6 + Math.floor(hash(i, variant, 7) * 22), y = 5 + Math.floor(hash(i, variant, 8) * 16);
        if (p.get(x, y)) p.px(x, y, C("#e9dfcf"));
      }
    p.outline(OUT);
    return p.done();
  });
}

export function bush(variant = 0) {
  return once("bush" + variant, () => {
    const p = new Pix(20, 16);
    for (const [cx, cy, rx, ry] of [[10, 9, 8.5, 6], [5, 10, 4.5, 4], [15, 10, 4.5, 4], [9, 5, 4.5, 3.5]])
      p.ellipse(cx, cy, rx, ry, 0, (x, y) => tone(LEAF, 0.6 - (x - 10) / 18 - (y - 8) / 9 + (valueNoise(x / 2.5, y / 2.5, 4 + variant) - 0.5) * 0.3, x, y));
    for (let i = 0; i < 4; i++) {
      const x = 4 + Math.floor(hash(i, variant, 5) * 12), y = 4 + Math.floor(hash(i, variant, 6) * 7);
      if (p.get(x, y)) p.px(x, y, i % 2 ? C("#d88aa0") : C("#e9dfcf"));
    }
    p.outline(OUT);
    return p.done();
  });
}

// ---- 바위: fresh=결이 보이는 바위, broken=부서진 돌무더기 ----
const HARDSTONE = [C("#2c3038"), C("#3a3f4a"), C("#4a505e"), C("#5d6474"), C("#757d8e"), C("#959cab")];
// 바위: 윗면(밝음)과 앞면(어두움)이 나뉜 땅에 박힌 덩어리.
// 바닥은 평평하게 묻혀 있고, 바닥 줄은 가장 어둡고, 그림자와 부스러기를 그림 안에 같이 그려서 떠 보이지 않게 함.
// 기준점(o.y)은 그림의 BASE 줄.
export const BOULDER_BASE = 21;
const SHADOW_C = (a) => ((a & 255) << 24) | (C("#1d1820") & 0xffffff);
export function boulder(seed = 0, hard = false) {
  return once("boulder" + seed + hard, () => {
    const W = 32, H = 26, B = BOULDER_BASE, p = new Pix(W, H);
    const S = hard ? HARDSTONE : STONE;
    const j = (i, k = 1.5) => (hash(seed, i, 21) - 0.5) * 2 * k;
    // 윤곽: 아래는 거의 평평 (땅에 묻힘)
    const pts = [[4, B + 0.5], [3 + j(1), 16 + j(2)], [5 + j(3), 10 + j(4)], [9 + j(5), 5.5 + j(6)], [14 + j(7), 3.5 + j(8, 1)],
      [20 + j(9), 4.5 + j(10, 1)], [25 + j(11), 8 + j(12)], [28 + j(13, 1), 13 + j(14)], [27.5, 19], [26, B + 0.5]];
    const ridge = (x) => 11.5 + Math.sin(x * 0.45 + seed) * 1.2 + (x - 16) * 0.08;
    p.poly(pts, 0, (x, y) => {
      const n = (valueNoise(x / 3, y / 3, seed + 3) - 0.5) * 0.22;
      if (y < ridge(x)) {
        // 윗면: 왼쪽 위가 밝음
        return tone(S, 0.92 - (x - 4) / 40 - (y - 3) / 30 + n, x, y);
      }
      // 앞면: 아래로 갈수록 어두움, 오른쪽이 더 어두움
      return tone(S, 0.5 - (y - ridge(x)) / 18 - (x - 4) / 60 + n, x, y);
    });
    // 윗면과 앞면 사이 모서리: 밝은 선
    for (let x = 4; x < 28; x++) {
      const y = Math.round(ridge(x));
      if (p.get(x, y) && p.get(x, y - 1)) p.px(x, y - 1, S[Math.min(S.length - 1, x < 16 ? 5 : 4)]);
    }
    // 앞면 세로 틈 두 줄
    for (const [fx, k] of [[10 + Math.floor(hash(seed, 31) * 4), 32], [20 + Math.floor(hash(seed, 33) * 4), 34]]) {
      let x = fx;
      for (let y = Math.round(ridge(fx)) + 1; y < B; y++) {
        if (p.get(x, y)) p.px(x, y, S[0]);
        if (hash(seed, y, k) < 0.3) x += hash(seed, y, k + 1) < 0.5 ? -1 : 1;
      }
    }
    // 결: 윗면에서 시작해 앞면까지 내려가는 금 + 옆에 밝은 선
    let x = 11 + Math.floor(hash(seed, 4) * 8), y = 5;
    while (y < B - 1) {
      if (p.get(x, y) && p.get(x, y + 1)) {
        p.px(x, y, S[0]);
        if (p.get(x + 1, y)) p.px(x + 1, y, S[Math.min(5, S.length - 1)]);
      }
      y++;
      if (hash(seed, y, 5) < 0.45) x += hash(seed, y, 6) < 0.5 ? -1 : 1;
    }
    // 바닥에 닿는 줄: 가장 어둡게 (땅에 박힌 느낌)
    for (let x = 0; x < W; x++) {
      if (p.get(x, B)) p.px(x, B, S[0]);
      if (p.get(x, B - 1) && hash(x, seed, 7) < 0.5) p.px(x, B - 1, S[0]);
    }
    if (hard)
      for (let i = 0; i < 7; i++) {
        const mx = 6 + Math.floor(hash(seed, i, 13) * 20), my = 6 + Math.floor(hash(seed, i, 14) * 13);
        if (p.get(mx, my)) p.px(mx, my, C("#c6d4e6"));
      }
    else
      for (let i = 0; i < 6; i++) {
        // 이끼: 앞면 아래쪽 그늘에
        const mx = 5 + Math.floor(hash(seed, i, 11) * 8), my = 16 + Math.floor(hash(seed, i, 12) * 4);
        if (p.get(mx, my)) p.px(mx, my, i % 2 ? LEAF[2] : LEAF[1]);
      }
    p.outline(OUT);
    groundSkirt(p, seed, 16, B, 15, hard ? HARDSTONE : STONE);
    return anchor(p.done(), 16, B);
  });
}
// 그림 안의 기준점(발밑). render.js가 있으면 o.dx/o.dy 대신 씀.
function anchor(spr, ax, ay) {
  spr.ax = ax;
  spr.ay = ay;
  return spr;
}
// 물건 바닥 둘레: 그림자(오른쪽 아래로 조금 길게).
function groundSkirt(p, seed, cx, base, rx, S) {
  const W = p.w, H = p.h;
  for (let y = base - 2; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (p.get(x, y)) continue;
      const u = (x + 0.5 - cx - 2) / (rx + 2), v = (y + 0.5 - base - 1) / 3.2;
      const d = u * u + v * v;
      if (d <= 1) p.px(x, y, SHADOW_C(d < 0.45 ? 120 : 80));
    }
}
export function rubble(seed = 0) {
  return once("rubble" + seed, () => {
    const p = new Pix(26, 14);
    const stones = [[6, 9, 3.6, 2.6], [13, 10, 4.2, 2.9], [20, 9, 3.2, 2.3], [10, 6, 2.6, 2], [17, 5, 2.2, 1.7]];
    for (const [x, y, rx, ry] of stones)
      p.ellipse(x + hash(seed, x) * 1.5, y, rx, ry, 0, (xx, yy, u, v) => tone(STONE, 0.6 - u * 0.25 - v * 0.45, xx, yy));
    p.outline(OUT);
    return anchor(p.done(), 13, 20);
  });
}

// ---- 박물관 (바깥): 7×5칸 + 지붕 높이 ----
export function museum() {
  return once("museum", () => {
    const W = 116, H = 92, p = new Pix(W, H), ox = 2;
    const wall = [C("#a8916e"), C("#bca787"), C("#ccb898"), C("#dccaa9")];
    const roof = [C("#2f4559"), C("#3d5873"), C("#4f7090"), C("#61839f"), C("#7d9db5")];
    const col = [C("#9f9484"), C("#b8ad9d"), C("#d0c6b6"), C("#e6ddcf")];
    // 지붕: 비늘 기와
    p.poly([[ox + 2, 32], [ox + 56, 4], [ox + 110, 32]], roof[2], (x, y) => {
      const row = Math.floor((y - 4) / 4), off = row % 2 ? 3 : 0, lx = (x + off) % 6, ly = (y - 4) % 4;
      let v = 0.55 - (y - 4) / 60;
      if (ly === 3) v -= 0.35;
      else if (lx === 0) v -= 0.2;
      else if (ly === 0) v += 0.15;
      return tone(roof, v, x, y);
    });
    p.rect(ox, 30, 112, 6, roof[1]);
    p.rect(ox, 30, 112, 1, roof[3]);
    p.rect(ox, 35, 112, 1, roof[0]);
    // 박공 가운데 둥근 창
    p.ellipse(ox + 56, 20, 7, 7, 0, (x, y, u, v) => (u * u + v * v > 0.6 ? col[2] : tone([C("#6f86a0"), C("#9ab3c9"), C("#c9d8e4")], 0.6 - u * 0.4 - v * 0.4, x, y)));
    p.line(ox + 56, 14, ox + 56, 26, col[1]);
    p.line(ox + 50, 20, ox + 62, 20, col[1]);
    // 벽: 돌 블록
    for (let y = 36; y < 82; y++)
      for (let x = ox + 6; x < ox + 106; x++) {
        const row = Math.floor((y - 36) / 6), off = row % 2 ? 7 : 0, lx = (x + off) % 14, ly = (y - 36) % 6;
        let v = 0.6 + (hash(Math.floor((x + off) / 14), row, 3) - 0.5) * 0.2;
        if (ly === 5 || lx === 0) v = 0.05;
        else if (ly === 0) v += 0.2;
        p.px(x, y, tone(wall, v, x, y));
      }
    // 기둥 4개
    for (const cx of [ox + 13, ox + 35, ox + 77, ox + 99]) {
      for (let y = 38; y < 80; y++)
        for (let x = cx - 4; x < cx + 4; x++) p.px(x, y, tone(col, 0.85 - (x - cx + 4) / 9 + (x === cx ? 0.1 : 0), x, y));
      for (let y = 38; y < 80; y += 7) p.px(cx + 1, y, col[1]);
      p.rect(cx - 6, 36, 12, 3, col[3]);
      p.rect(cx - 6, 38, 12, 1, col[1]);
      p.rect(cx - 6, 79, 12, 3, col[1]);
      p.rect(cx - 6, 79, 12, 1, col[2]);
    }
    // 창문 (밤에 빛남 → windows() 위치를 같이 내보냄)
    for (const wx of [ox + 20, ox + 82]) {
      p.ellipse(wx + 5, 48, 6, 4, C("#3d3446"));
      p.rect(wx - 1, 48, 12, 17, C("#3d3446"));
      p.rect(wx, 48, 10, 16, C("#55708c"));
      p.ellipse(wx + 5, 48, 5, 3, C("#55708c"));
      for (let y = 46; y < 64; y++) for (let x = wx; x < wx + 10; x++) if (p.get(x, y) === C("#55708c") && (x - wx) + (y - 46) * 0.3 < 4) p.px(x, y, C("#7f9bb5"));
      p.rect(wx + 4, 45, 2, 19, C("#3d3446"));
      p.rect(wx, 55, 10, 1, C("#3d3446"));
      p.rect(wx - 2, 64, 14, 2, col[2]);
    }
    // 문 (아치 + 두 짝 나무문)
    const dw = [C("#4a3224"), C("#5e4130"), C("#76543c"), C("#8e6a4c")];
    p.rect(ox + 45, 56, 22, 26, C("#3d3446"));
    p.ellipse(ox + 56, 56, 11, 8, C("#3d3446"));
    for (let y = 50; y < 82; y++)
      for (let x = ox + 47; x < ox + 65; x++) {
        const u = (x + 0.5 - (ox + 56)) / 9, v = (y + 0.5 - 57) / 6.5;
        if (y < 57 && u * u + v * v > 1) continue;
        const board = Math.floor((x - ox - 47) / 3);
        p.px(x, y, tone(dw, 0.55 + (board % 2 ? -0.12 : 0.08) - (x - ox - 47) / 60, x, y));
      }
    p.rect(ox + 55, 50, 2, 32, dw[0]);
    p.px(ox + 53, 68, C("#d9b55a"));
    p.px(ox + 58, 68, C("#d9b55a"));
    // 간판
    p.rect(ox + 38, 38, 36, 11, C("#2f4559"));
    p.rect(ox + 39, 39, 34, 9, C("#3d5873"));
    p.rect(ox + 39, 39, 34, 1, C("#4f7090"));
    // 계단
    p.rect(ox + 40, 82, 32, 3, col[2]);
    p.rect(ox + 40, 82, 32, 1, col[3]);
    p.rect(ox + 37, 85, 38, 3, col[1]);
    p.rect(ox + 37, 85, 38, 1, col[2]);
    // 벽 아래 화단 (꽃은 식물)
    for (const bx of [ox + 18, ox + 80]) {
      p.rect(bx, 76, 16, 5, C("#6b4a32"));
      for (let x = bx + 1; x < bx + 15; x++) p.px(x, 75 - (x % 3 === 0 ? 1 : 0), x % 4 ? LEAF[3] : LEAF[4]);
      p.px(bx + 3, 73, C("#d88aa0"));
      p.px(bx + 8, 74, C("#e9dfcf"));
      p.px(bx + 12, 73, C("#d88aa0"));
    }
    p.outline(OUT);
    return p.done();
  });
}
export const MUSEUM_WINDOWS = [[22, 46, 10, 18], [84, 46, 10, 18]];

// ---- 텐트 (숙소) ----
export function tent() {
  return once("tent", () => {
    const p = new Pix(54, 44);
    const cv = [C("#6e3a34"), C("#8c4c40"), C("#a8644f"), C("#c07f63"), C("#d79b80")];
    p.poly([[3, 40], [27, 4], [51, 40]], cv[2], (x, y) => {
      const s = (x - 27) / Math.max(1, y - 4);
      let v = 0.62 - s * 0.55 - (y - 4) / 120;
      if ((y - 4) % 8 === 7) v -= 0.25;
      return tone(cv, v, x, y);
    });
    // 크림색 줄무늬
    for (let y = 12; y < 40; y += 8) for (let x = 0; x < 54; x++) if (p.get(x, y)) p.px(x, y, mixc(p.get(x, y), C("#e3cfae"), 0.65));
    // 입구 (열린 천)
    p.poly([[19, 40], [27, 17], [35, 40]], C("#2e2228"));
    p.poly([[27, 17], [35, 40], [31, 40]], C("#a8644f"));
    p.poly([[27, 17], [19, 40], [22, 40]], C("#8c4c40"));
    // 말뚝과 줄
    p.line(0, 41, 6, 36, C("#9c8a74"));
    p.line(53, 41, 48, 36, C("#9c8a74"));
    // 깃발
    p.line(27, 4, 27, 0, OUT);
    p.rect(28, 0, 5, 3, C("#d9b55a"));
    // 초롱
    p.rect(41, 27, 4, 6, C("#e3b35a"));
    p.rect(41, 27, 4, 1, C("#4a3224"));
    p.px(42, 26, OUT);
    p.outline(OUT);
    return p.done();
  });
}

// ---- 판매함 ----
export function sellbox() {
  return once("sellbox", () => {
    const p = new Pix(20, 22);
    const w = [C("#4f3826"), C("#674a32"), C("#82603f"), C("#9c7650")];
    for (let y = 7; y < 21; y++) for (let x = 1; x < 19; x++) p.px(x, y, tone(w, 0.65 - (x - 1) / 40 - (y - 7) / 30 + ((x - 1) % 6 === 5 ? -0.3 : 0), x, y));
    p.rect(0, 3, 20, 5, w[2]);
    p.rect(0, 3, 20, 1, w[3]);
    p.rect(0, 7, 20, 1, w[0]);
    p.rect(5, 5, 10, 1, C("#1d1820"));
    // 놋쇠 동전 장식
    p.ellipse(10, 13.5, 3.5, 3.5, 0, (x, y, u, v) => tone([C("#8a6a2a"), C("#b8913c"), C("#ddb95c"), C("#f2dc94")], 0.6 - u * 0.4 - v * 0.5, x, y));
    p.px(10, 13, C("#8a6a2a"));
    p.rect(1, 19, 18, 2, w[0]);
    p.outline(OUT);
    return p.done();
  });
}

// ---- 게시판 ----
export function board() {
  return once("board", () => {
    const p = new Pix(22, 26);
    p.rect(3, 14, 3, 12, BARK[2]);
    p.rect(16, 14, 3, 12, BARK[2]);
    p.rect(3, 14, 1, 12, BARK[3]);
    p.rect(0, 1, 22, 15, BARK[2]);
    p.rect(1, 2, 20, 13, C("#a88a62"));
    for (let y = 2; y < 15; y++) for (let x = 1; x < 21; x++) if (hash(x, y, 3) < 0.12) p.px(x, y, C("#977a54"));
    p.rect(3, 4, 6, 8, C("#e8dcc4"));
    for (let y = 6; y < 11; y += 2) p.rect(4, y, 4, 1, C("#a89a84"));
    p.rect(11, 3, 7, 6, C("#c3d3dc"));
    p.ellipse(14.5, 6, 2, 2, C("#d9b55a"));
    p.rect(11, 10, 7, 3, C("#e3cfae"));
    p.px(5, 4, C("#b85a5a"));
    p.px(14, 3, C("#b85a5a"));
    p.rect(0, 0, 22, 1, BARK[3]);
    p.outline(OUT);
    return p.done();
  });
}

// ---- 작은 배 ----
export function boat() {
  return once("boat", () => {
    const p = new Pix(36, 20);
    const hull = [C("#6e3a34"), C("#8c4c40"), C("#a8644f"), C("#c07f63")];
    p.poly([[1, 9], [35, 9], [30, 18], [6, 18]], hull[2], (x, y) => tone(hull, 0.85 - (y - 9) / 10, x, y));
    p.rect(1, 8, 34, 2, C("#d8c8a8"));
    p.rect(1, 13, 34, 1, C("#d8c8a8"));
    p.rect(10, 3, 15, 6, C("#cdbd9c"));
    p.rect(10, 3, 15, 1, C("#e3d6bb"));
    p.rect(12, 5, 3, 3, C("#55708c"));
    p.rect(18, 5, 3, 3, C("#55708c"));
    p.outline(OUT);
    return p.done();
  });
}

// ---- 박물관 안: 진열장 ----
export function caseSprite(lit) {
  return once("case" + lit, () => {
    const p = new Pix(20, 30);
    const wood = [C("#3a2a1f"), C("#4f3826"), C("#674a32"), C("#82603f")];
    for (let y = 17; y < 29; y++) for (let x = 2; x < 18; x++) p.px(x, y, tone(wood, 0.7 - (y - 17) / 18 - (x - 2) / 50, x, y));
    p.rect(2, 17, 16, 1, wood[3]);
    p.rect(6, 20, 8, 5, lit ? C("#e3cfae") : C("#bfae8e")); // 이름표
    p.rect(7, 22, 6, 1, C("#8e7a5c"));
    // 유리 상자
    const gl = lit ? [C("#8aa4b4"), C("#b4ccd8"), C("#d8e6ec")] : [C("#6d8190"), C("#8ea2b0"), C("#b0c0ca")];
    for (let y = 2; y < 17; y++) for (let x = 2; x < 18; x++) p.px(x, y, tone(gl, 0.55 - (x - 2) / 40 + ((x - y) % 9 === 0 ? 0.4 : 0), x, y));
    p.rect(3, 3, 1, 13, gl[2]);
    p.rect(2, 1, 16, 1, wood[3]);
    p.rect(2, 16, 16, 1, wood[1]);
    p.outline(OUT);
    return p.done();
  });
}

export function desk(kind) {
  return once("desk" + kind, () => {
    const p = new Pix(38, 28);
    const top = kind === "appraise" ? [C("#2f4559"), C("#3d5873"), C("#4f7090"), C("#61839f")] : [C("#3e5a32"), C("#4f6f3e"), C("#64864c"), C("#7a9c5e")];
    const wood = [C("#3a2a1f"), C("#4f3826"), C("#674a32"), C("#82603f")];
    for (let y = 11; y < 27; y++) for (let x = 1; x < 37; x++) p.px(x, y, tone(wood, 0.62 - (y - 11) / 30 + ((x - 1) % 9 === 8 ? -0.3 : 0), x, y));
    p.rect(4, 14, 13, 8, wood[3]);
    p.rect(21, 14, 13, 8, wood[3]);
    p.rect(9, 17, 3, 1, C("#d9b55a"));
    p.rect(26, 17, 3, 1, C("#d9b55a"));
    p.rect(0, 7, 38, 5, top[2]);
    p.rect(0, 7, 38, 1, top[3]);
    p.rect(0, 11, 38, 1, top[0]);
    if (kind === "appraise") {
      // 돋보기와 붓
      p.ellipse(12, 4.5, 4, 3, 0, (x, y, u, v) => (u * u + v * v > 0.55 ? C("#b8913c") : C("#c9d8e4")));
      p.rect(16, 5, 5, 1, BARK[2]);
      p.rect(26, 2, 1, 5, BARK[3]);
      p.rect(25, 0, 3, 3, C("#e3cfae"));
    } else {
      // 숫돌 바퀴
      p.ellipse(19, 3.5, 6, 4, 0, (x, y, u, v) => (u * u + v * v < 0.2 ? STONE[1] : tone(STONE, 0.7 - u * 0.3 - v * 0.4, x, y)));
      p.rect(18, 7, 2, 1, BARK[1]);
    }
    p.outline(OUT);
    return p.done();
  });
}

/** 바닥 그림자 (반투명 타원). */
export function shadowSprite(w, h) {
  return once("shadow" + w + "x" + h, () => {
    const p = new Pix(w, h);
    const c = ((95 & 255) << 24) | (C("#1d1820") & 0xffffff);
    p.ellipse(w / 2, h / 2, w / 2, h / 2, c);
    return p.done();
  });
}

export { mixc, shade };

// ---- 가로등 ----
export function lamp() {
  return once("lamp", () => {
    const p = new Pix(10, 26);
    const iron = [C("#2b2430"), C("#3d3446"), C("#55506a")];
    p.rect(4, 8, 2, 16, iron[1]);
    p.rect(4, 8, 1, 16, iron[2]);
    p.rect(2, 23, 6, 3, iron[1]);
    p.rect(2, 1, 6, 7, iron[0]);
    p.rect(3, 2, 4, 5, C("#e3b35a"));
    p.rect(3, 2, 2, 2, C("#f2dc94"));
    p.rect(1, 0, 8, 2, iron[1]);
    p.outline(OUT);
    return p.done();
  });
}

// ---- 박물관 벽 장식: 액자, 창문 ----
export function frameArt(seed) {
  return once("frame" + seed, () => {
    const p = new Pix(16, 12);
    p.rect(0, 0, 16, 12, C("#b8913c"));
    p.rect(1, 1, 14, 10, C("#8a6a2a"));
    // 그림: 바다와 섬 풍경
    for (let y = 2; y < 10; y++)
      for (let x = 2; x < 14; x++) {
        let c = y < 5 ? C("#9ab3c9") : y < 7 ? C("#46849f") : C("#c9ad7c");
        if (seed % 2 && y >= 4 && y < 7 && Math.abs(x - 9) < 3 - (y - 4)) c = C("#5c8c41");
        if (!(seed % 2) && y >= 3 && y < 7 && Math.abs(x - 6) <= (y - 3)) c = C("#8e877d");
        p.px(x, y, c);
      }
    p.outline(OUT);
    return p.done();
  });
}

// ---- 박물관 안 소품: 현판, 벽 창문, 화분 ----
export function plaqueSprite() {
  return once("plaque2", () => {
    const p = new Pix(60, 12);
    p.rect(0, 0, 60, 12, C("#6e5a44"));
    p.rect(1, 1, 58, 10, C("#3d2c22"));
    p.rect(1, 1, 58, 1, C("#4f3a2c"));
    p.rect(0, 0, 60, 1, C("#a8916e"));
    p.outline(OUT);
    return p.done();
  });
}
export function wallWindow() {
  return once("wwin", () => {
    const p = new Pix(16, 9);
    p.rect(0, 0, 16, 9, C("#6e5a44"));
    for (let y = 1; y < 8; y++) for (let x = 1; x < 15; x++) p.px(x, y, tone([C("#55708c"), C("#7f9bb5"), C("#a9c0d2")], 0.75 - y / 12 + (x < 6 ? 0.15 : 0), x, y));
    p.rect(7, 1, 2, 7, C("#6e5a44"));
    p.rect(0, 8, 16, 1, C("#a8916e"));
    p.outline(OUT);
    return p.done();
  });
}
export function pottedPlant(v = 0) {
  return once("plant" + v, () => {
    const p = new Pix(16, 24);
    // 화분
    for (let y = 15; y < 23; y++) for (let x = 3; x < 13; x++) if (x >= 3 + (y - 15) * 0.25 && x < 13 - (y - 15) * 0.25) p.px(x, y, tone([C("#6e3a34"), C("#8c4c40"), C("#a8644f")], 0.7 - (x - 3) / 14, x, y));
    p.rect(2, 14, 12, 2, C("#a8644f"));
    p.rect(2, 14, 12, 1, C("#c07f63"));
    // 잎: 위로 뻗은 길쭉한 잎 여러 장
    const leaves = 5 + (v % 3);
    for (let i = 0; i < leaves; i++) {
      const a = -Math.PI / 2 + (i / (leaves - 1) - 0.5) * 2.2, len = 9 + hash(i, v, 2) * 4;
      for (let s = 0; s < len; s++) {
        const x = 8 + Math.cos(a) * s * 0.75, y = 14 + Math.sin(a) * s * 0.95 + (s / len) ** 2 * 3;
        p.px(x, y, s < len * 0.3 ? LEAF[2] : tone(LEAF, 0.45 + (Math.cos(a) < 0 ? 0.25 : 0) - s / len * 0.1, Math.round(x), Math.round(y)));
        if (s > 2 && s < len - 2) p.px(x + 1, y, LEAF[3]);
      }
    }
    p.outline(OUT);
    return p.done();
  });
}

// ---- 지층 바위: 줄무늬 층이 쌓인 큰 바위 ----
const STRATA = [[C("#66503e"), C("#7c624c"), C("#92785e")], [C("#8a7a64"), C("#a2917a"), C("#b8a890")], [C("#5e5a52"), C("#75706a"), C("#8c8780")], [C("#86664e"), C("#9a7a5e"), C("#ae8e70")]];
// 지층 바위: 언덕에 박힌 낮은 바위 턱. 윗면은 돌, 앞면에 지층 줄무늬. 아래로 갈수록 넓어지고 밑에 부스러기.
// 기준점(o.y)은 그림의 STRATA_BASE 줄.
export const STRATA_BASE = 27;
export function strataWall(seed = 0, used = false) {
  return once("strata" + seed + used, () => {
    const W = 44, H = 32, B = STRATA_BASE, p = new Pix(W, H);
    const j = (i, k = 1.5) => (hash(seed, i, 51) - 0.5) * 2 * k;
    // 들쭉날쭉한 각진 윗선 (꺾은선). 양옆은 비스듬히 내려와 아래가 넓음.
    const ridge = [[2, B - 2], [5, 15 + j(1)], [9, 10 + j(2)], [13, 11 + j(3)], [18, 6 + j(4)], [23, 4 + j(5, 1)], [27, 7 + j(6)], [31, 6 + j(7)], [36, 11 + j(8)], [39, 14 + j(9)], [42, B - 2]];
    const topAt = (x) => {
      for (let i = 1; i < ridge.length; i++) {
        const [x0, y0] = ridge[i - 1], [x1, y1] = ridge[i];
        if (x <= x1) return Math.round(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
      }
      return B;
    };
    for (let x = 2; x <= 42; x++) {
      const t = topAt(x);
      for (let y = t; y <= B; y++) {
        let c;
        if (y < t + 3) {
          // 윗면: 얇은 돌 띠 (왼쪽 위가 밝음)
          c = tone(STONE, 0.9 - (x - 2) / 70 - (y - t) * 0.14 + (hash(x, y, seed) - 0.5) * 0.18, x, y);
        } else {
          // 앞면: 비스듬히 기운 지층 줄무늬
          const wav = y - (x - 22) * 0.28 + Math.sin(x * 0.3 + seed) * 0.8;
          const layer = ((Math.floor(wav / 3.5) % STRATA.length) + STRATA.length) % STRATA.length;
          const ly = ((wav % 3.5) + 3.5) % 3.5;
          let v = 0.7 - (x - 2) / 70 - (y - t) / 50;
          if (ly < 0.9) v += 0.22;
          if (ly > 2.7) v -= 0.3;
          c = tone(STRATA[layer], Math.max(0, Math.min(1, v)), x, y);
        }
        p.px(x, y, c);
      }
      // 윗면과 앞면이 만나는 모서리
      p.px(x, t + 3, STRATA[0][x < 22 ? 1 : 0]);
    }
    // 갈라진 틈 하나 (비스듬히)
    {
      let x = 16 + Math.floor(hash(seed, 61) * 10);
      for (let y = topAt(x) + 4; y < B - 2; y++) {
        if (hash(seed, y, 63) < 0.45) x += hash(seed, y, 64) < 0.6 ? 1 : -1;
        if (p.get(x, y)) p.px(x, y, C("#3a2e24"));
        if (y > 18 && hash(seed, y, 65) < 0.2) break;
      }
    }
    // 이끼 조금 (윗면)
    for (let i = 0; i < 6; i++) {
      const mx = 6 + Math.floor(hash(seed, i, 70) * 32), t = topAt(mx);
      p.px(mx, t + 1, i % 2 ? LEAF[2] : LEAF[1]);
      if (i % 3 === 0) p.px(mx + 1, t + 1, LEAF[2]);
    }
    // 바닥 줄 어둡게 (땅에 박힘)
    for (let x = 0; x < W; x++) {
      if (p.get(x, B)) p.px(x, B, C("#3a2e24"));
      if (p.get(x, B - 1) && hash(x, seed, 66) < 0.5) p.px(x, B - 1, C("#4a3a2c"));
    }
    if (!used) {
      // 화석이 살짝 보이는 자리
      const fx = 13 + Math.floor(hash(seed, 67) * 12), fy = 16 + Math.floor(hash(seed, 68) * 4);
      p.px(fx, fy, C("#e4d6b6")); p.px(fx + 1, fy, C("#e4d6b6")); p.px(fx + 2, fy + 1, C("#cdb994")); p.px(fx + 1, fy + 1, C("#b8a27c"));
      p.px(fx + 9, fy + 4, C("#e4d6b6"));
    } else {
      // 오늘 깬 자리: 움푹 파인 구멍
      p.ellipse(22, 18, 5, 3, 0, (x, y, u, v) => (v < -0.2 ? C("#2b2018") : C("#3e3024")));
    }
    p.outline(OUT);
    groundSkirt(p, seed + 7, 22, B, 19, STONE);
    return anchor(p.done(), 22, B);
  });
}

// ---- 화석 자국: 흙이 살짝 부푼 자리 + 갈라진 별 모양 금 + 하얀 뼈 끝 ----
export function fossilMark(v = 0) {
  return once("mark" + v, () => {
    const p = new Pix(18, 13);
    const soil = [C("#4a3424"), C("#5e4430"), C("#77583e"), C("#8e6c4c")];
    p.ellipse(9, 7, 8, 5, 0, (x, y, u, vv) => tone(soil, 0.65 - vv * 0.35 - u * 0.1 + (hash(x, y, v) - 0.5) * 0.25, x, y));
    const dark = C("#2b1e14");
    for (let a = 0; a < 5; a++) {
      const ang = (a / 5) * Math.PI * 2 + v, len = 3.5 + hash(a, v, 1) * 2.5;
      for (let s = 0; s < len; s += 0.5) p.px(9 + Math.cos(ang) * s, 7 + Math.sin(ang) * s * 0.65, dark);
    }
    p.px(5 + v, 5, C("#e4d6b6"));
    p.px(6 + v, 5, C("#cdb994"));
    p.outline(C("#3e5a2c"));
    return p.done();
  });
}

// ---- 큰 뼈대 받침대 ----
export function standSprite(done) {
  return once("stand" + done, () => {
    const p = new Pix(68, 18);
    const top = done ? [C("#5d6474"), C("#757d8e"), C("#959cab")] : [C("#4a3f36"), C("#5e5244"), C("#736553")];
    for (let y = 0; y < 18; y++)
      for (let x = 0; x < 68; x++) {
        const inTop = y < 8 && ((x - 34) / 34) ** 2 + ((y - 4) / 4) ** 2 <= 1;
        if (inTop) p.px(x, y, tone(top, 0.7 - (y / 8) * 0.4, x, y));
        else if (y >= 4 && x >= 3 && x < 65) p.px(x, y, tone([C("#3a2a1f"), C("#4f3826"), C("#674a32")], 0.6 - (y - 4) / 20 + ((x - 3) % 12 === 11 ? -0.3 : 0), x, y));
      }
    p.rect(28, 12, 12, 3, C("#b8913c"));
    p.outline(OUT);
    return p.done();
  });
}

// ---- 박물관 보관함(벽장), 창고 상자, 증축 게시판, 상환함, 공사 가림막 ----
export function locker() {
  return once("locker", () => {
    const p = new Pix(22, 28);
    const w = [C("#3a2a1f"), C("#4f3826"), C("#674a32"), C("#82603f")];
    for (let y = 1; y < 27; y++) for (let x = 1; x < 21; x++) p.px(x, y, tone(w, 0.62 - y / 60 + (x === 10 || x === 11 ? -0.4 : 0), x, y));
    p.rect(1, 1, 20, 1, w[3]);
    p.rect(8, 13, 2, 3, C("#d9b55a"));
    p.rect(12, 13, 2, 3, C("#d9b55a"));
    p.rect(3, 4, 6, 6, C("#55708c"));
    p.rect(13, 4, 6, 6, C("#55708c"));
    p.px(4, 5, C("#a9c0d2"));
    p.px(14, 5, C("#a9c0d2"));
    p.outline(OUT);
    return p.done();
  });
}
export function chest() {
  return once("chest", () => {
    const p = new Pix(22, 18);
    const w = [C("#4f3826"), C("#674a32"), C("#82603f"), C("#9c7650")];
    for (let y = 6; y < 17; y++) for (let x = 1; x < 21; x++) p.px(x, y, tone(w, 0.6 - (y - 6) / 24, x, y));
    p.ellipse(11, 6, 10, 4, 0, (x, y, u, v) => tone(w, 0.8 - v * 0.3, x, y));
    p.rect(1, 6, 20, 1, C("#2b2430"));
    for (const x of [4, 17]) p.rect(x, 2, 2, 15, C("#8a7a64"));
    p.rect(9, 7, 4, 4, C("#d9b55a"));
    p.px(10, 9, C("#2b2430"));
    p.outline(OUT);
    return p.done();
  });
}
export function noticeBoard() {
  return once("noticeBoard", () => {
    const p = new Pix(22, 26);
    p.rect(4, 15, 2, 11, BARK[2]);
    p.rect(16, 15, 2, 11, BARK[2]);
    p.rect(0, 0, 22, 16, BARK[2]);
    p.rect(1, 1, 20, 14, C("#c9b89c"));
    // 건물 그림
    p.rect(5, 6, 12, 7, C("#bca787"));
    for (let i = 0; i < 6; i++) p.rect(5 + i, 5 - Math.floor(i / 2), 12 - i * 2, 1, C("#3d5873"));
    p.rect(10, 9, 2, 4, C("#5e4130"));
    p.outline(OUT);
    return p.done();
  });
}
export function repayBox() {
  return once("repayBox", () => {
    const p = new Pix(18, 20);
    for (let y = 5; y < 19; y++) for (let x = 1; x < 17; x++) p.px(x, y, tone([C("#2f4559"), C("#3d5873"), C("#4f7090"), C("#61839f")], 0.65 - (x - 1) / 40 - (y - 5) / 30, x, y));
    p.rect(0, 3, 18, 3, C("#61839f"));
    p.rect(4, 4, 10, 1, C("#1d1820"));
    p.ellipse(9, 12, 3, 3, C("#d9b55a"));
    p.px(9, 12, C("#8a6a2a"));
    p.outline(OUT);
    return p.done();
  });
}
export function barrier() {
  return once("barrier", () => {
    const p = new Pix(14, 34);
    for (let y = 0; y < 34; y++) for (let x = 2; x < 12; x++) p.px(x, y, ((y + x) >> 2) % 2 ? C("#d9b55a") : C("#3a2e24"));
    p.rect(0, 0, 14, 2, BARK[2]);
    p.rect(0, 32, 14, 2, BARK[2]);
    p.outline(OUT);
    return p.done();
  });
}
