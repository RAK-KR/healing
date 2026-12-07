// 광물 그림. 모양 틀(shape)마다 면(다각형) 목록을 만들고, 면마다 밝기를 정해 색 단계로 칠합니다.
// 같은 틀로 작은 아이콘(16px)과 확대 그림(48px)을 함께 만듭니다.
import { Pix, C, tone, INK, mixc } from "../sprite.js";
import { hash, valueNoise } from "../../core/rng.js";
import { MINERAL_BY_ID } from "../../../data/minerals.js";
import { fossilSprite, fossilRoughSprite } from "./fossils.js";

const cache = {};

/** 면 목록: [{ pts:[[x,y]...] (16칸 기준 좌표), l: 밝기 0..1, ramp?: 다른 색 단계 }] */
function shapeFaces(shape, seed) {
  const R = (i) => hash(seed, i, 7);
  switch (shape) {
    case "prisms": {
      // 육각 기둥 세 개: 왼쪽 면 밝게, 오른쪽 면 어둡게, 뾰족한 끝
      const faces = [{ pts: [[2, 15], [14, 15], [13, 12], [3, 12]], l: 0.25, rock: true }];
      const cr = [[5.2, 12.5, 2.0, 9, -0.25], [9.5, 12.5, 2.4, 11, 0.08], [12, 13, 1.6, 7, 0.35]];
      for (const [x, b, w, h, lean] of cr) {
        const tx = x + lean * h, ty = b - h;
        faces.push({ pts: [[x - w, b], [x, b + 0.6], [x + lean * (h - 2), ty + 2], [tx - w * 0.6, ty + 2.2]], l: 0.82 });
        faces.push({ pts: [[x, b + 0.6], [x + w, b], [tx + w * 0.6, ty + 2.2], [x + lean * (h - 2), ty + 2]], l: 0.45 });
        faces.push({ pts: [[tx - w * 0.6, ty + 2.2], [x + lean * (h - 2), ty + 2], [tx, ty]], l: 1.0 });
        faces.push({ pts: [[x + lean * (h - 2), ty + 2], [tx + w * 0.6, ty + 2.2], [tx, ty]], l: 0.65 });
      }
      return faces;
    }
    case "block":
      return [
        { pts: [[2, 7], [9, 4], [14, 6], [7, 9.5]], l: 0.95 },
        { pts: [[2, 7], [7, 9.5], [7, 15], [2, 12.5]], l: 0.62 },
        { pts: [[7, 9.5], [14, 6], [14, 11.5], [7, 15]], l: 0.38 },
        { pts: [[9, 5.5], [11.5, 4.6], [12.5, 5.2], [10, 6.2]], l: 1.0 },
      ];
    case "cubes": {
      const faces = [];
      const cube = (x, y, s, l0) => {
        faces.push({ pts: [[x, y], [x + s, y - s / 2], [x + 2 * s, y], [x + s, y + s / 2]], l: 0.95 * l0 });
        faces.push({ pts: [[x, y], [x + s, y + s / 2], [x + s, y + 1.5 * s], [x, y + s]], l: 0.62 * l0 });
        faces.push({ pts: [[x + s, y + s / 2], [x + 2 * s, y], [x + 2 * s, y + s], [x + s, y + 1.5 * s]], l: 0.36 * l0 });
      };
      cube(1.5, 9, 3.5, 0.95);
      cube(7.5, 10, 3, 0.9);
      cube(4.5, 4.5, 3.6, 1.05);
      return faces;
    }
    case "rhomb":
      return [
        { pts: [[3, 6], [9, 3], [14, 5], [8, 8]], l: 0.95 },
        { pts: [[3, 6], [8, 8], [6, 15], [1.5, 12.5]], l: 0.6 },
        { pts: [[8, 8], [14, 5], [12.5, 12], [6, 15]], l: 0.38 },
      ];
    case "banded":
      return [{ pts: blob(8, 9, 6.5, 5.6, seed, 14), l: 0.6, banded: true }];
    case "chunk": {
      const pts = blob(8, 9, 6.2, 6, seed, 9);
      const faces = [];
      const cx = 7 + R(1), cy = 8 + R(2);
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const mx = (a[0] + b[0]) / 2 - cx, my = (a[1] + b[1]) / 2 - cy;
        faces.push({ pts: [[cx, cy], a, b], l: 0.62 - mx * 0.05 - my * 0.07 + (R(i + 10) - 0.5) * 0.2 });
      }
      return faces;
    }
    case "octa":
      return [
        { pts: [[8, 1.5], [3, 8.5], [8, 9.5]], l: 0.95 },
        { pts: [[8, 1.5], [8, 9.5], [13, 8.5]], l: 0.62 },
        { pts: [[3, 8.5], [8, 15], [8, 9.5]], l: 0.55, alt: true },
        { pts: [[8, 9.5], [8, 15], [13, 8.5]], l: 0.3, alt: true },
      ];
    case "gem": {
      // 위에서 본 브릴리언트 컷: 바깥 팔각형, 안쪽 테이블, 그 사이 삼각 면
      const faces = [], O = [], I = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 8;
        O.push([8 + Math.cos(a) * 6.6, 8.5 + Math.sin(a) * 6.2]);
        I.push([8 + Math.cos(a) * 3.3, 8.5 + Math.sin(a) * 3.1]);
      }
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8, a = ((i + 0.5) / 8) * Math.PI * 2 - Math.PI / 8;
        const l = 0.55 - Math.cos(a) * 0.18 - Math.sin(a) * 0.28;
        faces.push({ pts: [O[i], O[j], I[j], I[i]], l: l + (i % 2 ? 0.12 : -0.05) });
      }
      faces.push({ pts: I, l: 0.8, table: true });
      return faces;
    }
    case "raw": {
      // 깎기 전 보석 원석: 뭉툭한 결정 덩어리
      const pts = blob(8, 9, 6, 5.6, seed, 7);
      const faces = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        faces.push({ pts: [[8 + R(3) * 1.5, 8.5], a, b], l: 0.5 + (R(i + 30) - 0.5) * 0.45 });
      }
      return faces;
    }
  }
  return [{ pts: blob(8, 9, 6, 5, seed, 8), l: 0.6 }];
}

function blob(cx, cy, rx, ry, seed, n) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, r = 0.82 + hash(seed, i, 3) * 0.3;
    pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
  }
  return pts;
}

function render(shape, ramp, S, seed, opts = {}) {
  const k = S / 16, p = new Pix(S, S);
  const RAMP = ramp.map(C);
  const rock = [C("#4a443f"), C("#5e5750"), C("#776f66"), C("#8e877d")];
  const faces = shapeFaces(shape, seed);
  for (const f of faces) {
    const pts = f.pts.map(([x, y]) => [x * k, y * k]);
    let list = f.rock ? rock : RAMP;
    if (f.alt && opts.alt) list = opts.alt.map(C);
    p.poly(pts, 0, (x, y) => {
      let l = f.l;
      if (f.banded) {
        // 동심원 띠 무늬
        const d = Math.hypot((x + 0.5) / k - 8, ((y + 0.5) / k - 9) * 1.15) + valueNoise(x / (2 * k), y / (2 * k), seed) * 1.2;
        l = Math.floor(d * 1.3) % 2 ? 0.75 : 0.35;
        l += 0.25 - ((x + 0.5) / k - 8) * 0.03 - ((y + 0.5) / k - 9) * 0.05;
      }
      if (S > 16) l += (valueNoise(x / 4, y / 4, seed + 9) - 0.5) * 0.12;
      return tone(list, Math.max(0, Math.min(1, l)), x, y);
    });
  }
  // 면 경계선 (큰 그림에서만, 밝은 면에는 밝은 선)
  if (S > 16)
    for (const f of faces) {
      if (f.banded || f.rock) continue;
      const pts = f.pts.map(([x, y]) => [x * k, y * k]);
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
        for (let s = 0; s <= n; s++) {
          const x = Math.floor(a[0] + ((b[0] - a[0]) * s) / n), y = Math.floor(a[1] + ((b[1] - a[1]) * s) / n);
          const c = p.get(x, y);
          if (c) p.px(x, y, mixc(c, f.l > 0.7 ? RAMP[RAMP.length - 1] : RAMP[0], 0.35) | 0xff000000);
        }
      }
    }
  // 반짝이는 점
  const glints = S > 16 ? [[0.35, 0.3], [0.6, 0.55]] : [[0.4, 0.35]];
  for (const [gx, gy] of glints) {
    const x = Math.floor(gx * S + hash(seed, gx * 10, 1) * 3), y = Math.floor(gy * S + hash(seed, gy * 10, 2) * 3);
    if (p.get(x, y)) {
      p.px(x, y, C("#ffffff"));
      if (S > 16) {
        p.over(x + 1, y, RAMP[RAMP.length - 1]);
        p.over(x - 1, y, RAMP[RAMP.length - 1]);
        p.over(x, y - 1, RAMP[RAMP.length - 1]);
        p.over(x, y + 1, RAMP[RAMP.length - 1]);
      }
    }
  }
  p.outline(INK);
  return p.done();
}

/** 광물(감정·깎기를 마친 것) 그림. size 16 또는 48. */
export function mineralSprite(id, size = 16, stars = 1) {
  const key = id + ":" + size;
  if (cache[key]) return cache[key];
  const m = MINERAL_BY_ID[id];
  const opts = id === "fluorite" ? { alt: ["#173c44", "#215a5e", "#2f7a76", "#4e9c90", "#7fc0b0", "#c2e6d8"] } : {};
  return (cache[key] = render(m.shape, m.ramp, size, id.length * 13 + 5, opts));
}

/** 깎기 전 보석 원석 그림. */
export function rawGemSprite(id, size = 16) {
  const key = "raw:" + id + ":" + size;
  if (cache[key]) return cache[key];
  const m = MINERAL_BY_ID[id];
  return (cache[key] = render("raw", m.ramp, size, id.length * 7 + 3));
}

/** 감정 전 원석(흙 덩어리). sz: "L" 큰 / "M" 보통 / "S" 작은 (옛 저장의 true/false도 받음) */
export function roughSprite(sz, size = 16) {
  if (sz === true) sz = "L";
  if (sz === false) sz = "S";
  const key = "rough:" + sz + ":" + size;
  if (cache[key]) return cache[key];
  const big = sz === "L";
  const S = size, k = S / 16, p = new Pix(S, S);
  const dirt = [C("#3e3128"), C("#54443a"), C("#6b5a4c"), C("#857262"), C("#9e8a76")];
  const r = sz === "L" ? 6.8 : sz === "M" ? 5.7 : 4.6;
  const pts = blob(8, 9.5, r, r * 0.85, big ? 3 : sz === "M" ? 5 : 4, 11).map(([x, y]) => [x * k, y * k]);
  p.poly(pts, 0, (x, y) => {
    const u = (x + 0.5) / k - 8, v = (y + 0.5) / k - 9.5;
    const l = 0.6 - u * 0.05 - v * 0.09 + (valueNoise(x / (1.5 * k), y / (1.5 * k), 5) - 0.5) * 0.5;
    return tone(dirt, l, x, y);
  });
  // 흙 사이로 살짝 비치는 결정 조각
  const glimpse = [C("#9fb4c4"), C("#d2dde6")];
  for (let i = 0; i < (big ? 3 : 2); i++) {
    const x = Math.floor((5 + hash(i, big ? 1 : 2, 9) * 6) * k), y = Math.floor((6 + hash(i, big ? 3 : 4, 9) * 5) * k);
    if (p.get(x, y)) {
      p.px(x, y, glimpse[1]);
      for (let s = 1; s < k; s++) p.over(x + s, y, glimpse[0]);
      p.over(x, y + 1, glimpse[0]);
    }
  }
  p.outline(INK);
  return (cache[key] = p.done());
}

/** 가방·진열장에 쓰는 물건 그림. */
export function itemSprite(item, size = 16) {
  if (item.t === "rough") return roughSprite(item.size, size);
  if (item.t === "raw") return rawGemSprite(item.m, size);
  if (item.t === "frough") return fossilRoughSprite(size);
  if (!MINERAL_BY_ID[item.m]) return fossilSprite(item.m, size);
  return mineralSprite(item.m, size, item.stars);
}
