// 화석 그림. 작은 화석은 돌판 위에 볼록하게 새겨진 모양, 큰 뼈대 조각은 뼈만.
// 16칸 기준 좌표로 그리고 k배로 키워 작은 아이콘(16)과 확대 그림(48)을 함께 만듭니다.
import { Pix, C, tone, INK, mixc, shade } from "../sprite.js";
import { hash, valueNoise } from "../../core/rng.js";
import { FOSSIL_BY_ID } from "../../../data/fossils.js";

const cache = {};
const SLAB = [C("#4a4036"), C("#5e5244"), C("#736553"), C("#8a7a64"), C("#a29178")];
const BONE = [C("#6e5a42"), C("#8f7856"), C("#b09a74"), C("#cdb994"), C("#e4d6b6"), C("#f4ead2")];
const DIRT = [C("#3e3128"), C("#54443a"), C("#6b5a4c"), C("#857262"), C("#9e8a76")];

/** 굵은 선 (점 사이를 원으로 채움). l: 밝기(0..1), 위쪽이 밝게 */
function stroke(p, k, pts, wd, ramp, l0 = 0.6, emboss = true) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * k * 2));
    for (let s = 0; s <= n; s++) {
      const cx = (x0 + ((x1 - x0) * s) / n) * k, cy = (y0 + ((y1 - y0) * s) / n) * k, r = (wd * k) / 2;
      for (let y = Math.floor(cy - r); y <= cy + r; y++)
        for (let x = Math.floor(cx - r); x <= cx + r; x++) {
          const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
          if (dx * dx + dy * dy > r * r + 0.3) continue;
          const l = emboss ? l0 - dy / (r + 0.5) * 0.25 - dx / (r + 0.5) * 0.1 : l0;
          p.px(x, y, tone(ramp, Math.max(0, Math.min(1, l)), x, y));
        }
    }
  }
}
function ellipse(p, k, cx, cy, rx, ry, ramp, fn) {
  p.ellipse(cx * k, cy * k, rx * k, ry * k, 0, (x, y, u, v) => tone(ramp, Math.max(0, Math.min(1, fn ? fn(u, v, x, y) : 0.62 - u * 0.15 - v * 0.3)), x, y));
}
/** 돌판 바탕 */
function slab(p, k, seed) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, r = 0.88 + hash(seed, i, 2) * 0.16;
    pts.push([(8 + Math.cos(a) * 6.6 * r) * k, (8.8 + Math.sin(a) * 5.6 * r) * k]);
  }
  p.poly(pts, 0, (x, y) => {
    const u = (x + 0.5) / k - 8, v = (y + 0.5) / k - 8.8;
    return tone(SLAB, 0.55 - u * 0.03 - v * 0.06 + (valueNoise(x / (1.5 * k), y / (1.5 * k), seed) - 0.5) * 0.35, x, y);
  });
}

function draw(f, S) {
  const k = S / 16, p = new Pix(S, S), seed = f.id.length * 31 + f.id.charCodeAt(0);
  const B = BONE;
  switch (f.shape) {
    case "ammonite": {
      slab(p, k, seed);
      const pts = [];
      for (let t = 0; t < 3.3; t += 0.05) {
        const r = 0.6 + t * 1.45, a = t * Math.PI * 2;
        pts.push([8 + Math.cos(a) * r, 8.6 + Math.sin(a) * r * 0.92]);
      }
      stroke(p, k, pts, 1.5, B, 0.65);
      // 마디 줄
      for (let t = 0.6; t < 3.3; t += 0.18) {
        const r = 0.6 + t * 1.45, a = t * Math.PI * 2;
        p.px((8 + Math.cos(a) * r) * k, (8.6 + Math.sin(a) * r * 0.92) * k, B[1]);
      }
      break;
    }
    case "trilobite": {
      slab(p, k, seed);
      ellipse(p, k, 8, 9.2, 3.8, 5, B);
      ellipse(p, k, 8, 5.2, 4.2, 2.2, B, (u, v) => 0.75 - v * 0.3);
      for (let y = 6.8; y < 13.6; y += 1.1) for (let x = 4.6; x < 11.4; x += 0.5) p.over(x * k, y * k, B[1]);
      for (let y = 6; y < 14; y += 0.5) {
        p.over(6.6 * k, y * k, B[0]);
        p.over(9.4 * k, y * k, B[0]);
      }
      p.over(6.8 * k, 4.8 * k, C("#3a2e24"));
      p.over(9.2 * k, 4.8 * k, C("#3a2e24"));
      break;
    }
    case "urchin": {
      slab(p, k, seed);
      ellipse(p, k, 8, 8.8, 5, 4.6, B);
      for (let a = 0; a < 5; a++) {
        const ang = (a / 5) * Math.PI * 2 - Math.PI / 2;
        for (let r = 0.6; r < 4; r += 0.6) p.over((8 + Math.cos(ang) * r) * k, (8.8 + Math.sin(ang) * r * 0.92) * k, B[1]);
      }
      p.over(8 * k, 8.8 * k, B[0]);
      break;
    }
    case "shell": {
      slab(p, k, seed);
      p.poly([[8 * k, 13 * k], [2.8 * k, 6.5 * k], [5 * k, 3.8 * k], [8 * k, 3 * k], [11 * k, 3.8 * k], [13.2 * k, 6.5 * k]], 0, (x, y) => tone(B, 0.7 - ((y + 0.5) / k - 8) * 0.05, x, y));
      for (let a = -4; a <= 4; a++) {
        const ex = 8 + a * 1.25, ey = 3.6 + Math.abs(a) * 0.45;
        for (let s = 0; s < 1; s += 0.06) p.over((8 + (ex - 8) * s) * k, (13 + (ey - 13) * s) * k, B[1]);
      }
      p.rect(6.5 * k, 12.6 * k, 3 * k, 1 * k, B[2]);
      break;
    }
    case "fern": {
      slab(p, k, seed);
      const stem = [];
      for (let t = 0; t <= 1; t += 0.1) stem.push([5 + t * 6, 13.4 - t * 10 + Math.sin(t * 3) * 0.8]);
      stroke(p, k, stem, 0.7, B, 0.5, false);
      for (let i = 1; i < stem.length - 1; i++) {
        const [x, y] = stem[i], len = 2.6 * (1 - i / stem.length) + 0.8;
        stroke(p, k, [[x, y], [x - len, y - 0.9]], 0.7, B, 0.75, false);
        stroke(p, k, [[x, y], [x + len * 0.8, y - 1.2]], 0.7, B, 0.65, false);
      }
      break;
    }
    case "leaf": {
      slab(p, k, seed);
      const pts = [];
      for (let t = 0; t <= 1; t += 0.05) pts.push([(8 + Math.sin(t * Math.PI) * 3.6 - 0.5) * k, (3 + t * 10) * k]);
      for (let t = 1; t >= 0; t -= 0.05) pts.push([(8 - Math.sin(t * Math.PI) * 3.6 - 0.5) * k, (3 + t * 10) * k]);
      p.poly(pts, 0, (x, y) => tone(B, 0.55 - ((x + 0.5) / k - 7.5) * 0.05, x, y));
      for (let y = 3.5; y < 13.5; y += 0.3) p.over(7.5 * k, y * k, B[1]);
      for (let y = 5; y < 12.5; y += 1.6)
        for (let s = 0; s < 2.6; s += 0.25) {
          p.over((7.5 - s) * k, (y + s * 0.6) * k, B[1]);
          p.over((7.5 + s) * k, (y + s * 0.6) * k, B[1]);
        }
      break;
    }
    case "coral": {
      slab(p, k, seed);
      const branch = (x, y, a, len, d) => {
        const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
        stroke(p, k, [[x, y], [x2, y2]], 1.2 - d * 0.25, B, 0.68);
        if (d < 2) {
          branch(x2, y2, a - 0.5, len * 0.7, d + 1);
          branch(x2, y2, a + 0.45, len * 0.7, d + 1);
        }
      };
      branch(8, 13.4, -Math.PI / 2, 3.8, 0);
      break;
    }
    case "crinoid": {
      slab(p, k, seed);
      for (let y = 13.4; y > 7; y -= 0.9) ellipse(p, k, 8 + (13.4 - y) * 0.15, y, 0.9, 0.45, B, (u, v) => 0.7 - v * 0.4);
      for (let a = -2; a <= 2; a++) {
        const pts = [];
        for (let t = 0; t <= 1; t += 0.2) pts.push([9 + a * t * 1.6, 6.8 - t * 3.8 + Math.abs(a) * t * t * 1.2]);
        stroke(p, k, pts, 0.9, B, 0.7);
      }
      break;
    }
    case "wood": {
      // 나무 줄기 단면: 나이테
      const W2 = [C("#4a3424"), C("#674a32"), C("#82603f"), C("#9c7a52"), C("#b89870"), C("#d4b890")];
      p.ellipse(8 * k, 8.8 * k, 6.4 * k, 5.6 * k, 0, (x, y, u, v) => {
        const d = Math.hypot(u, v) + valueNoise(x / (2 * k), y / (2 * k), 3) * 0.12;
        if (d > 0.86) return tone(W2, 0.25, x, y);
        return tone(W2, (Math.floor(d * 7) % 2 ? 0.75 : 0.5) - v * 0.12, x, y);
      });
      for (let i = 0; i < 4; i++) p.over((8 + i * 0.7) * k, (8.8 - i * 0.6) * k, W2[0]);
      break;
    }
    case "footprint": {
      slab(p, k, seed);
      // 움푹 파인 세 발가락
      const toe = (a, len) => {
        const pts = [];
        for (let t = 0; t <= 1; t += 0.2) pts.push([8 + Math.cos(a) * len * t, 10.5 + Math.sin(a) * len * t]);
        stroke(p, k, pts, 1.6 - 0.5, SLAB, 0.12, false);
      };
      toe(-Math.PI / 2, 6.5);
      toe(-Math.PI / 2 - 0.62, 5.2);
      toe(-Math.PI / 2 + 0.62, 5.2);
      ellipse(p, k, 8, 11, 1.8, 1.4, SLAB, () => 0.1);
      break;
    }
    case "egg": {
      const E = [C("#5e5244"), C("#7d6c58"), C("#a08c72"), C("#c4b094"), C("#ddcdb0"), C("#efe4cc")];
      p.ellipse(8 * k, 9 * k, 4.6 * k, 5.8 * k, 0, (x, y, u, v) => tone(E, 0.68 - u * 0.25 - v * 0.35 + (hash(x, y, 4) - 0.5) * 0.12, x, y));
      // 깨진 금
      const crack = [[4, 8.4], [5.6, 7.4], [6.8, 8.6], [8.4, 7.2], [9.6, 8.8], [11.2, 7.8], [12.6, 8.6]];
      for (let i = 0; i < crack.length - 1; i++) {
        const [x0, y0] = crack[i], [x1, y1] = crack[i + 1];
        for (let s = 0; s <= 1; s += 0.1) p.over((x0 + (x1 - x0) * s) * k, (y0 + (y1 - y0) * s) * k, E[0]);
      }
      break;
    }
    case "amber": {
      const A = [C("#4a2204"), C("#7a3c08"), C("#a85a10"), C("#d4821e"), C("#eaa844"), C("#f6d28a")];
      const pts = [];
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2, r = 0.85 + hash(seed, i, 3) * 0.2;
        pts.push([(8 + Math.cos(a) * 6 * r) * k, (8.8 + Math.sin(a) * 5.2 * r) * k]);
      }
      p.poly(pts, 0, (x, y) => tone(A, 0.6 - ((x + 0.5) / k - 8) * 0.04 - ((y + 0.5) / k - 8.8) * 0.06, x, y));
      // 안에 든 나뭇잎 (어둡게 비침)
      for (let t = 0; t <= 1; t += 0.04) {
        const x = 6 + t * 4.5, y = 11 - t * 4.5, w = Math.sin(t * Math.PI) * 1.4;
        for (let s = -w; s <= w; s += 0.4) p.over((x + s * 0.7) * k, (y + s * 0.7) * k, A[1]);
      }
      p.over(5 * k, 5 * k, C("#fff4d8"));
      p.over(5.5 * k, 5 * k, A[5]);
      break;
    }
    case "bone":
      drawBone(p, k, f.skeleton, f.part);
      break;
  }
  p.outline(INK);
  return p.done();
}

/** 큰 뼈대 조각 (뼈 색, 돌판 없음) */
function drawBone(p, k, sk, part) {
  const B = BONE, st = (pts, w, l = 0.7) => stroke(p, k, pts, w, B, l);
  if (sk === "horn") {
    if (part === "head") {
      ellipse(p, k, 10, 7, 4.6, 4.2, B, (u, v) => 0.62 - u * 0.2 - v * 0.3); // 목 방패
      ellipse(p, k, 7, 9.6, 3.6, 2.8, B); // 머리
      st([[5, 8], [2.4, 5.2]], 1.1, 0.85); // 뿔
      st([[7.6, 7.8], [5.6, 4.2]], 1.1, 0.85);
      st([[4, 11], [1.6, 10.6]], 1, 0.8); // 부리 뿔
      p.over(6.6 * k, 9.2 * k, C("#3a2e24"));
      for (let a = 0; a < 6; a++) p.over((10 + Math.cos(a) * 3.6) * k, (7 + Math.sin(a) * 3.2) * k, B[1]);
    } else if (part === "body") {
      st([[2, 7], [14, 7.4]], 1.6, 0.75); // 등뼈
      for (let x = 4; x <= 12; x += 1.6) st([[x, 7.6], [x - 0.6, 12.6]], 0.9, 0.6); // 갈비뼈
      st([[3, 13], [3, 15]], 1.2, 0.55);
      st([[12.5, 13], [12.5, 15]], 1.2, 0.55);
    } else {
      const pts = [];
      for (let t = 0; t <= 1; t += 0.1) pts.push([14 - t * 12, 7 + t * t * 4]);
      pts.forEach(([x, y], i) => ellipse(p, k, x, y, 1.2 - i * 0.06, 0.9 - i * 0.04, B, (u, v) => 0.7 - v * 0.35));
    }
  } else if (sk === "mammoth") {
    if (part === "head") {
      ellipse(p, k, 9, 6.4, 4.4, 4.2, B, (u, v) => 0.65 - u * 0.2 - v * 0.3);
      const tusk = [];
      for (let t = 0; t <= 1; t += 0.1) tusk.push([7 - t * 4.6, 9 + Math.sin(t * Math.PI) * 4.2 - t * 3.6]);
      stroke(p, k, tusk, 1.3, [C("#8f7856"), C("#c4b08a"), C("#e8dcc0"), C("#f8f0de")], 0.7);
      p.over(9.2 * k, 6 * k, C("#3a2e24"));
    } else if (part === "body") {
      st([[2, 6], [8, 4.6], [14, 6]], 1.6, 0.78);
      for (let x = 4; x <= 12; x += 1.5) st([[x, 6], [x + (x - 8) * 0.15, 12]], 0.9, 0.6);
    } else {
      st([[4, 2], [4.4, 8], [3.8, 14]], 1.5, 0.72);
      st([[11, 2], [11.4, 8], [12, 14]], 1.5, 0.66);
      ellipse(p, k, 4.4, 8, 1.3, 1, B);
      ellipse(p, k, 11.4, 8, 1.3, 1, B);
    }
  } else {
    if (part === "head") {
      st([[2, 9], [9, 8.2]], 1.4, 0.78); // 긴 부리
      ellipse(p, k, 10.4, 8, 2.6, 2.2, B);
      st([[11, 6.6], [14.6, 3]], 1.2, 0.85); // 볏
      p.over(10.8 * k, 7.6 * k, C("#3a2e24"));
    } else if (part === "wing") {
      st([[2, 13], [7, 7], [14, 2]], 1.1, 0.8); // 긴 손가락뼈
      st([[2, 13], [9, 11]], 1, 0.7);
      st([[7, 7], [10, 9.6]], 0.8, 0.65);
    } else {
      st([[3, 8], [13, 8]], 1.3, 0.75);
      for (let x = 5; x <= 11; x += 1.5) st([[x, 8.4], [x, 11.4]], 0.7, 0.6);
      st([[4, 9], [2.4, 13.4]], 0.9, 0.6);
      st([[12, 9], [13.6, 13.4]], 0.9, 0.6);
    }
  }
}

export function fossilSprite(id, size = 16) {
  const key = id + ":" + size;
  return cache[key] || (cache[key] = draw(FOSSIL_BY_ID[id], size));
}

/** 털기 전 화석 덩어리: 흙덩이 사이로 뼈 조각이 살짝 보임 */
export function fossilRoughSprite(size = 16) {
  const key = "frough:" + size;
  if (cache[key]) return cache[key];
  const k = size / 16, p = new Pix(size, size);
  const pts = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2, r = 0.85 + hash(i, 9, 4) * 0.25;
    pts.push([(8 + Math.cos(a) * 6.4 * r) * k, (9.4 + Math.sin(a) * 5 * r) * k]);
  }
  p.poly(pts, 0, (x, y) => tone(DIRT, 0.55 - ((y + 0.5) / k - 9) * 0.07 + (valueNoise(x / (1.5 * k), y / (1.5 * k), 7) - 0.5) * 0.5, x, y));
  stroke(p, k, [[5.4, 8.6], [9.4, 7.2]], 1.2, BONE, 0.8);
  p.over(11 * k, 11 * k, BONE[3]);
  p.outline(INK);
  return (cache[key] = p.done());
}

/** 털기 화면에서 쓰는 큰 그림 (흙이 덮이기 전 모습) */
export function fossilBig(id) {
  return fossilSprite(id, 48);
}
export { mixc, shade };
