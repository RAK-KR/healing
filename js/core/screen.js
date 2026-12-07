// 320×180 화면 버퍼. pixelfx frame 하나에 전부 그리고, 마지막에 한 번 캔버스에 찍습니다.
import { createFrame, clearFrame, composite, painterFor } from "../vendor/pixelfx/core/index.js";

export const W = 320, H = 180;

export class Screen {
  constructor(canvas) {
    this.canvas = canvas;
    canvas.width = W;
    canvas.height = H;
    this.ctx = canvas.getContext("2d");
    this.frame = createFrame(W, H);
    this.img = this.ctx.createImageData(W, H);
    this.bg = 0xff1a1420;
  }
  begin() {
    clearFrame(this.frame);
    return painterFor(this.frame);
  }
  /** 지금까지 그린 색에 빛깔을 곱함 (아침·저녁·밤 색감). 빛 버퍼는 건드리지 않아서 등불은 그대로 밝음. */
  tint(r, g, b) {
    if (r === 1 && g === 1 && b === 1) return;
    const C = this.frame.color, n = C.length;
    for (let i = 0; i < n; i++) {
      const c = C[i];
      if (!c) continue;
      C[i] = (c & 0xff000000) | ((((c >>> 16) & 255) * b) << 16) | ((((c >>> 8) & 255) * g) << 8) | ((c & 255) * r);
    }
  }
  /** 화면 전체를 어둡게 (확대 화면 뒤 배경용). */
  dim(k) {
    this.tint(k, k, k);
    this.frame.light.fill(0);
  }
  present(ox = 0, oy = 0) {
    composite(this.frame, this.img.data, this.bg, 1);
    if (ox || oy) {
      this.ctx.fillStyle = "#120e14";
      this.ctx.fillRect(0, 0, W, H);
    }
    this.ctx.putImageData(this.img, ox, oy);
  }
}

// ---- 스프라이트: { w, h, data: Uint32Array } (알파 포함) ----

export function makeSprite(w, h) {
  return { w, h, data: new Uint32Array(w * h) };
}

/** 스프라이트를 화면 frame에 찍음. 알파 255는 그대로, 반투명은 섞음. */
export function blit(frame, spr, x, y, alpha = 1, flip = false) {
  x = Math.round(x);
  y = Math.round(y);
  const fw = frame.w, fh = frame.h, C = frame.color, D = spr.data, sw = spr.w;
  const x0 = Math.max(0, -x), y0 = Math.max(0, -y), x1 = Math.min(sw, fw - x), y1 = Math.min(spr.h, fh - y);
  for (let sy = y0; sy < y1; sy++) {
    const row = (y + sy) * fw + x, srow = sy * sw;
    for (let sx = x0; sx < x1; sx++) {
      const c = D[srow + (flip ? sw - 1 - sx : sx)];
      const a = c >>> 24;
      if (!a) continue;
      if (a === 255 && alpha >= 1) {
        C[row + sx] = c;
      } else {
        const k = (a / 255) * alpha, d = C[row + sx];
        const r = (c & 255) * k + (d & 255) * (1 - k);
        const g = ((c >>> 8) & 255) * k + ((d >>> 8) & 255) * (1 - k);
        const b = ((c >>> 16) & 255) * k + ((d >>> 16) & 255) * (1 - k);
        C[row + sx] = 0xff000000 | (b << 16) | (g << 8) | r;
      }
    }
  }
}

/** 큰 바탕 그림(지도 바닥)에서 카메라 위치만큼 잘라 화면에 깔기. */
export function blitRegion(frame, src, srcW, srcH, cx, cy) {
  const C = frame.color, fw = frame.w;
  for (let y = 0; y < frame.h; y++) {
    const sy = y + cy;
    if (sy < 0 || sy >= srcH) continue;
    const sx0 = Math.max(0, cx), sx1 = Math.min(srcW, cx + fw);
    if (sx1 <= sx0) continue;
    C.set(src.subarray(sy * srcW + sx0, sy * srcW + sx1), y * fw + (sx0 - cx));
  }
}

/** 단색 사각형 (반투명 가능). */
export function fillRect(frame, x, y, w, h, c, a = 1) {
  x = Math.round(x);
  y = Math.round(y);
  const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(frame.w, x + w), y1 = Math.min(frame.h, y + h);
  const C = frame.color, fw = frame.w;
  const cr = c & 255, cg = (c >>> 8) & 255, cb = (c >>> 16) & 255;
  for (let yy = y0; yy < y1; yy++)
    for (let xx = x0; xx < x1; xx++) {
      const i = yy * fw + xx;
      if (a >= 1) {
        C[i] = c | 0xff000000;
        continue;
      }
      const d = C[i];
      const r = cr * a + (d & 255) * (1 - a), g = cg * a + ((d >>> 8) & 255) * (1 - a), b = cb * a + ((d >>> 16) & 255) * (1 - a);
      C[i] = 0xff000000 | (b << 16) | (g << 8) | r;
    }
}

/** 둥근 모서리 창 (UI 상자). */
export function panel(frame, x, y, w, h, fill, edge, a = 1) {
  fillRect(frame, x + 2, y, w - 4, h, fill, a);
  fillRect(frame, x, y + 2, 2, h - 4, fill, a);
  fillRect(frame, x + w - 2, y + 2, 2, h - 4, fill, a);
  fillRect(frame, x + 1, y + 1, 1, 1, fill, a);
  fillRect(frame, x + w - 2, y + 1, 1, 1, fill, a);
  fillRect(frame, x + 1, y + h - 2, 1, 1, fill, a);
  fillRect(frame, x + w - 2, y + h - 2, 1, 1, fill, a);
  if (edge == null) return;
  fillRect(frame, x + 2, y, w - 4, 1, edge);
  fillRect(frame, x + 2, y + h - 1, w - 4, 1, edge);
  fillRect(frame, x, y + 2, 1, h - 4, edge);
  fillRect(frame, x + w - 1, y + 2, 1, h - 4, edge);
  fillRect(frame, x + 1, y + 1, 1, 1, edge);
  fillRect(frame, x + w - 2, y + 1, 1, 1, edge);
  fillRect(frame, x + 1, y + h - 2, 1, 1, edge);
  fillRect(frame, x + w - 2, y + h - 2, 1, 1, edge);
}

export { painterFor };
