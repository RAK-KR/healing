// 한글 도트 글자. Galmuri 글꼴을 캔버스에 그린 뒤 반투명 부분을 잘라 내서 또렷한 픽셀 글자로 씁니다.
// 같은 글자열은 한 번만 만들고 다시 씁니다.

const FONTS = {
  big: { family: "Galmuri11", size: 12, h: 13, top: 2 },
  small: { family: "Galmuri9", size: 10, h: 11, top: 2 },
};
const cache = new Map();
const hasDom = typeof document !== "undefined";
let cvs = null, ctx = null;

export async function loadFonts() {
  if (!hasDom || !document.fonts) return;
  await Promise.all([document.fonts.load("12px Galmuri11", "가A1"), document.fonts.load("10px Galmuri9", "가A1")]);
}

function glyphs(str, font) {
  const key = font + "\u0001" + str;
  let g = cache.get(key);
  if (g) return g;
  const F = FONTS[font];
  if (!hasDom) {
    g = { w: str.length * (F.size - 4), h: F.h, m: null };
    cache.set(key, g);
    return g;
  }
  if (!cvs) {
    cvs = document.createElement("canvas");
    ctx = cvs.getContext("2d", { willReadFrequently: true });
  }
  ctx.font = `${F.size}px ${F.family}`;
  const w = Math.max(1, Math.ceil(ctx.measureText(str).width));
  const h = F.h + 5;
  if (cvs.width < w + 2 || cvs.height < h) {
    cvs.width = Math.max(cvs.width, w + 2);
    cvs.height = Math.max(cvs.height, h);
  }
  ctx.clearRect(0, 0, cvs.width, cvs.height);
  ctx.font = `${F.size}px ${F.family}`;
  ctx.textBaseline = "top";
  ctx.fillStyle = "#fff";
  ctx.fillText(str, 0, F.top);
  const d = ctx.getImageData(0, 0, w, h).data;
  const m = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) m[i] = d[i * 4 + 3] >= 110 ? 1 : 0;
  g = { w, h, m, off: F.top - 1 };
  if (cache.size > 1500) cache.clear();
  cache.set(key, g);
  return g;
}

export function textWidth(str, font = "big") {
  return glyphs(String(str), font).w;
}
export function lineHeight(font = "big") {
  return FONTS[font].h;
}

/** 글자를 frame에 찍음. shadow 색을 주면 오른쪽 아래로 1px 그림자. align: left|center|right */
export function drawText(frame, str, x, y, color, { font = "big", shadow = null, align = "left", alpha = 1, scale = 1 } = {}) {
  str = String(str);
  if (!str) return 0;
  const g = glyphs(str, font);
  if (align === "center") x -= (g.w * scale) / 2;
  else if (align === "right") x -= g.w * scale;
  x = Math.round(x);
  y = Math.round(y - (g.off || 0) * scale);
  if (!g.m) return g.w * scale;
  if (shadow != null) stamp(frame, g, x + scale, y + scale, shadow, alpha, scale);
  stamp(frame, g, x, y, color, alpha, scale);
  return g.w * scale;
}

function stamp(frame, g, x, y, c, alpha, scale = 1) {
  const C = frame.color, fw = frame.w, fh = frame.h;
  const cr = c & 255, cg = (c >>> 8) & 255, cb = (c >>> 16) & 255;
  for (let yy = 0; yy < g.h * scale; yy++) {
    const fy = y + yy;
    if (fy < 0 || fy >= fh) continue;
    for (let xx = 0; xx < g.w * scale; xx++) {
      if (!g.m[Math.floor(yy / scale) * g.w + Math.floor(xx / scale)]) continue;
      const fx = x + xx;
      if (fx < 0 || fx >= fw) continue;
      const i = fy * fw + fx;
      if (alpha >= 1) C[i] = c | 0xff000000;
      else {
        const d = C[i];
        C[i] = 0xff000000 | ((cb * alpha + ((d >>> 16) & 255) * (1 - alpha)) << 16) | ((cg * alpha + ((d >>> 8) & 255) * (1 - alpha)) << 8) | (cr * alpha + (d & 255) * (1 - alpha));
      }
    }
  }
}

/** 줄바꿈: 띄어쓰기에서 먼저 끊고, 한 낱말이 너무 길면 글자 단위로 끊음. "\n"은 강제 줄바꿈. */
export function wrap(str, maxW, font = "big") {
  const out = [];
  for (const para of String(str).split("\n")) {
    const words = para.split(" ");
    let line = "";
    for (const w of words) {
      const t = line ? line + " " + w : w;
      if (textWidth(t, font) <= maxW) {
        line = t;
        continue;
      }
      if (line) out.push(line);
      if (textWidth(w, font) <= maxW) {
        line = w;
        continue;
      }
      line = "";
      for (const ch of w) {
        if (textWidth(line + ch, font) > maxW) {
          out.push(line);
          line = ch;
        } else line += ch;
      }
    }
    out.push(line);
  }
  return out;
}
