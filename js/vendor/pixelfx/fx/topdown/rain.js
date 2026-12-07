// HEALING 탑다운용 비. pixelfx 효과 형식(meta + draw)을 따릅니다.
// 원본 weather/rain 은 옆에서 본 장면(바닥이 화면 아래)이라, 위에서 내려다보는 화면에 맞게 새로 만들었습니다:
// 빗줄기는 비스듬히 떨어지는 짧은 선, 떨어진 자리마다 작은 물방울 고리가 퍼집니다.
import { fit, rand, clamp } from "../../core/index.js";

export const meta = {
  name: "Top-down rain",
  desc: "Rain seen from above: short slanted streaks fall and land anywhere on the screen, each landing in a small ring that spreads and fades.",
  tags: ["weather", "rain", "topdown", "loop"],
  size: [320, 180],
  origin: [0, 0],
  duration: 4,
  loop: true,
  fps: 30,
  bg: "ground",
  options: { palette: ["#3a5a72", "#5d84a0", "#8fb2c8", "#b4cfdf", "#dcebf3"], count: 170, seed: 5, heavy: 0 },
};

const LIFE = 0.55; // 빗방울 하나가 떨어지는 시간
const RING = 0.45; // 고리가 퍼지는 시간

export function draw(p, t, o) {
  const C = fit(o.palette, 5), n = Math.round(o.count * (1 + o.heavy)), T = meta.duration;
  const slant = 0.35 + o.heavy * 0.35;
  for (let i = 0; i < n; i++) {
    // 방울마다 시작 시각이 다르고, 한 바퀴(T)마다 자리가 바뀜
    const off = rand(i, 1, o.seed) * T;
    const tt = (t + off) % T;
    const cyc = Math.floor((t + off) / T);
    const period = LIFE + RING;
    const k = tt % period, rep = Math.floor(tt / period);
    const sx = rand(i, cyc * 7 + rep, o.seed + 2) * 340 - 10, sy = rand(i, cyc * 7 + rep, o.seed + 3) * 200 - 10;
    if (k < LIFE) {
      // 떨어지는 빗줄기: 위에서 내려오며 끝점(sx, sy)으로
      const u = k / LIFE, len = 6 + o.heavy * 4;
      const hx = sx - (1 - u) * 26 * slant, hy = sy - (1 - u) * 26;
      for (let s = 0; s < len; s++) {
        const a = s < 3 ? 1 : clamp(1 - (s - 3) / (len - 3)) * 0.8;
        p.dot(hx - s * slant, hy - s, s < 2 ? C[4] : s < 4 ? C[3] : C[2], a);
      }
    } else {
      // 물방울 고리
      const u = (k - LIFE) / RING, r = 1 + u * 3.5, a = u < 0.5 ? 1 : (1 - u) * 1.6;
      for (let q = 0; q < 10; q++) {
        const ang = (q / 10) * Math.PI * 2;
        p.dot(sx + Math.cos(ang) * r, sy + Math.sin(ang) * r * 0.55, C[3], a);
      }
      if (u < 0.25) p.dot(sx, sy, C[4], 0.8);
    }
  }
}
