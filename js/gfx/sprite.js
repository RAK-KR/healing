// 코드로 픽셀 그림을 그리는 작은 도구 모음. 그림 파일 없이 모든 그림을 여기서 만듭니다.
import { hex, rgb } from "../vendor/pixelfx/core/index.js";
import { makeSprite } from "../core/screen.js";

export const C = (h) => hex(h);

/** 색을 k배 밝게/어둡게. */
export function shade(c, k) {
  const r = Math.min(255, (c & 255) * k), g = Math.min(255, ((c >>> 8) & 255) * k), b = Math.min(255, ((c >>> 16) & 255) * k);
  return rgb(r, g, b);
}
/** 두 색 섞기. */
export function mixc(a, b, t) {
  return rgb((a & 255) + ((b & 255) - (a & 255)) * t, ((a >>> 8) & 255) + (((b >>> 8) & 255) - ((a >>> 8) & 255)) * t, ((a >>> 16) & 255) + (((b >>> 16) & 255) - ((a >>> 16) & 255)) * t);
}
export function withAlpha(c, a) {
  return ((Math.round(a * 255) & 255) << 24) | (c & 0xffffff);
}

export class Pix {
  constructor(w, h) {
    this.s = makeSprite(w, h);
    this.w = w;
    this.h = h;
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.s.data[y * this.w + x];
  }
  px(x, y, c) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.s.data[y * this.w + x] = c;
  }
  /** 이미 칠한 곳에만 칠함. */
  over(x, y, c) {
    if (this.get(Math.floor(x), Math.floor(y))) this.px(x, y, c);
  }
  rect(x, y, w, h, c) {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.px(xx, yy, c);
  }
  /** 채운 타원. fn(x,y,u,v)이 있으면 색을 점마다 정함 (u,v는 -1..1). */
  ellipse(cx, cy, rx, ry, c, fn = null) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry;
        if (u * u + v * v <= 1) this.px(x, y, fn ? fn(x, y, u, v) : c);
      }
  }
  /** 채운 다각형 (점 목록). */
  poly(pts, c, fn = null) {
    let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity;
    for (const [x, y] of pts) {
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
    }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++)
      for (let x = Math.floor(minX); x <= Math.ceil(maxX); x++)
        if (inside(pts, x + 0.5, y + 0.5)) this.px(x, y, fn ? fn(x, y) : c);
  }
  line(x0, y0, x1, y1, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.px(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
  }
  /** 칠한 부분 둘레에 1px 테두리. c가 함수면 안쪽 색을 받아 테두리 색을 정함. */
  outline(c, diag = false) {
    const d = this.s.data, w = this.w, h = this.h, src = d.slice();
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[y * w + x]);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (src[y * w + x]) continue;
        let n = at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1);
        if (!n && diag) n = at(x - 1, y - 1) || at(x + 1, y - 1) || at(x - 1, y + 1) || at(x + 1, y + 1);
        if (n) d[y * w + x] = typeof c === "function" ? c(n) : c;
      }
    return this;
  }
  /** 바깥 테두리 대신, 칠한 부분 가장자리 1px을 어둡게. */
  rim(k = 0.7) {
    const d = this.s.data, w = this.w, h = this.h, src = d.slice();
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[y * w + x]);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c = src[y * w + x];
        if (!c) continue;
        if (!at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1)) d[y * w + x] = shade(c, k) | 0xff000000;
      }
    return this;
  }
  done() {
    return this.s;
  }
}

export function inside(pts, x, y) {
  let ins = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}

/** 스프라이트를 정수배로 키움 (확대 보기용). */
export function upscale(spr, k) {
  const out = makeSprite(spr.w * k, spr.h * k);
  for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) out.data[y * out.w + x] = spr.data[Math.floor(y / k) * spr.w + Math.floor(x / k)];
  return out;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** 0..1 밝기 값을 색 단계 목록에서 4×4 디더링으로 고름 (도트 그림 명암용). */
export function tone(list, v, x, y) {
  const n = list.length - 1, f = Math.max(0, Math.min(n, v * n)), i = Math.floor(f);
  const th = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  return list[i + (f - i > th && i < n ? 1 : 0)];
}
/** 공통 테두리 색 (진한 보라 갈색). */
export const INK = hex("#2b2430");
