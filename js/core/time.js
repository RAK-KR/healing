// 하루·때·계절·날씨. 현실 시간과는 연결하지 않고, 게임을 켜 둔 동안에만 흐릅니다.
import { hash } from "./rng.js";

/** 게임 하루가 실제 몇 초인지 (16분). 바꾸고 싶으면 이 숫자만 고치면 됩니다. */
export const DAY_SECONDS = 960;
/** 하루는 아침 6시에 시작해서 다음 날 아침 6시에 끝납니다. */
export const START_HOUR = 6;

export const PHASES = ["아침", "낮", "저녁", "밤"];
export const SEASONS = ["봄", "여름", "가을", "겨울"];
export const DAYS_PER_SEASON = 7;

/** 하루 안에서 흐른 초(0..DAY_SECONDS) → 시:분 */
export function clockOf(sec) {
  const mins = Math.floor((sec / DAY_SECONDS) * 24 * 60) + START_HOUR * 60;
  const h = Math.floor(mins / 60) % 24, m = mins % 60;
  return { h, m, text: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` };
}
export function phaseIndex(sec) {
  return Math.min(3, Math.floor((sec / DAY_SECONDS) * 4));
}
export const phaseName = (sec) => PHASES[phaseIndex(sec)];
export const seasonOf = (day) => SEASONS[Math.floor((day - 1) / DAYS_PER_SEASON) % 4];

// ---- 날씨 ----
export const WEATHERS = { sun: "맑음", cloud: "흐림", rain: "비" };

/** 그날 날씨는 저장 시드와 날짜로 정해집니다 (다시 불러와도 같음). 첫날은 늘 맑음. */
export function weatherOf(seed, day) {
  if (day <= 1) return "sun";
  const r = hash(seed, day, 77);
  // 봄 기준 확률: 맑음 55%, 흐림 25%, 비 20%
  return r < 0.55 ? "sun" : r < 0.8 ? "cloud" : "rain";
}

// ---- 시간대 색감 (곱하는 값) ----
// 하루 흐름: 06시 아침(살짝 따뜻) → 12시 낮(그대로) → 18시 저녁(노을) → 00시 밤(어두운 푸른빛) → 다음 아침
const KEYS = [
  [0.0, [1.0, 0.94, 0.88]],
  [0.12, [1.0, 1.0, 0.98]],
  [0.5, [1.0, 1.0, 1.0]],
  [0.62, [1.0, 0.86, 0.74]],
  [0.72, [0.62, 0.6, 0.78]],
  [0.8, [0.4, 0.44, 0.66]],
  [0.94, [0.4, 0.44, 0.66]],
  [1.0, [0.86, 0.8, 0.82]],
];
export function tintOf(sec, weather) {
  const u = sec / DAY_SECONDS;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= u) i++;
  const [u0, a] = KEYS[i], [u1, b] = KEYS[i + 1];
  const k = Math.min(1, Math.max(0, (u - u0) / (u1 - u0)));
  let t = a.map((v, j) => v + (b[j] - v) * k);
  if (weather === "rain") t = t.map((v, j) => v * [0.78, 0.82, 0.9][j]);
  else if (weather === "cloud") t = t.map((v, j) => v * [0.92, 0.93, 0.96][j]);
  return t;
}
/** 0(낮)..1(한밤): 등불을 얼마나 밝힐지. */
export function darkness(sec) {
  const u = sec / DAY_SECONDS;
  if (u < 0.6) return u < 0.05 ? 0.3 * (1 - u / 0.05) : 0;
  if (u < 0.78) return (u - 0.6) / 0.18;
  if (u < 0.95) return 1;
  return 1 - (u - 0.95) / 0.05 * 0.7;
}
