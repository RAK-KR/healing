// 광물 목록 (시험판 10개). 한 줄이 수집품 하나입니다.
//   rarity: 0 흔함, 1 드묾, 2 귀함, 3 아주 귀함
//   price: 별 1개 기준 판매값 (별 2개 ×1.5, 별 3개 ×2)
//   shape: 그림 모양 틀 (js/gfx/items/minerals.js)
//   ramp: 색 단계 (어두운 색 → 밝은 색)
//   cut: true면 연마대에서 깎아야 전시·판매할 수 있음
//   where / cond / weight: 어디서, 어떤 조건에서, 얼마나 자주 나오는지
//     cond.afterRain: 비 온 다음 날만 / cond.phases: 그 때만 / cond.weather: 그 날씨만
//   hint: 빈 진열장 이름표에 적히는 힌트 / intro: 자세히 볼 때 나오는 소개 한 줄
// 시험판에서는 모두 바위 언덕에서 나옵니다. 본편에서는 동굴 등으로 나뉩니다.

export const RARITY = [
  { name: "흔함", beam: ["#1c1c26", "#3a3a4a", "#66667a", "#9a9aae", "#c8c8d8", "#e6e6f0", "#f6f6fb", "#ffffff"] },
  { name: "드묾", beam: ["#06142c", "#0c2a5a", "#16498e", "#2470c4", "#3f9ae8", "#7cc4ff", "#c8e8ff", "#ffffff"] },
  { name: "귀함", beam: ["#140a24", "#2c1250", "#4b1d86", "#7330c0", "#a050f0", "#c890ff", "#ecd4ff", "#ffffff"] },
  { name: "아주 귀함", beam: ["#2a1405", "#5c3008", "#9a5a0e", "#d48e18", "#f5b92c", "#ffde5e", "#fff4bc", "#ffffff"] },
];

export const MINERALS = [
  {
    id: "quartz", name: "석영", rarity: 0, price: 18, shape: "prisms",
    ramp: ["#3e3a4c", "#5e5a72", "#85819a", "#aeabc0", "#d2d0de", "#eeedf4"],
    where: "hill", cond: {}, weight: 30,
    hint: "언제나 · 바위 언덕",
    intro: "가장 흔한 광물. 맑은 육각 기둥으로 자랍니다.",
  },
  {
    id: "feldspar", name: "장석", rarity: 0, price: 14, shape: "block",
    ramp: ["#4f3730", "#6e4d42", "#8f685a", "#ae8878", "#caa898", "#e2cabc"],
    where: "hill", cond: {}, weight: 30,
    hint: "언제나 · 바위 언덕",
    intro: "땅속 바위를 이루는 가장 흔한 광물 가운데 하나.",
  },
  {
    id: "pyrite", name: "황철석", rarity: 0, price: 26, shape: "cubes",
    ramp: ["#3a2c10", "#5c4818", "#806a26", "#a68c3a", "#c8ae5a", "#e4d08e"],
    where: "hill", cond: {}, weight: 24,
    hint: "언제나 · 바위 언덕",
    intro: "금처럼 반짝이지만 금이 아닌 네모난 결정.",
  },
  {
    id: "calcite", name: "방해석", rarity: 0, price: 22, shape: "rhomb",
    ramp: ["#4a3018", "#6a4624", "#8c6234", "#ae844c", "#ccaa72", "#e6d0a2"],
    where: "hill", cond: {}, weight: 24,
    hint: "언제나 · 바위 언덕",
    intro: "비스듬한 상자 모양. 뒤에 있는 글씨가 두 겹으로 보입니다.",
  },
  {
    id: "malachite", name: "공작석", rarity: 1, price: 90, shape: "banded",
    ramp: ["#0f2e24", "#174a3a", "#226a52", "#33896a", "#58aa88", "#94cdb2"],
    where: "hill", cond: { afterRain: true }, weight: 14,
    hint: "비 온 다음 날 · 바위 언덕",
    intro: "초록 물결 무늬가 겹겹이 감긴 돌.",
  },
  {
    id: "rosequartz", name: "장미석영", rarity: 1, price: 75, shape: "chunk",
    ramp: ["#55283a", "#774058", "#9a5e78", "#bc8298", "#d8a8ba", "#ecd0da"],
    where: "hill", cond: {}, weight: 10,
    hint: "언제든 드물게 · 바위 언덕",
    intro: "분홍빛이 은은하게 비치는 석영.",
  },
  {
    id: "fluorite", name: "형석", rarity: 1, price: 110, shape: "octa",
    ramp: ["#231640", "#382660", "#523e86", "#6d62a8", "#9396c6", "#c4cfe4"],
    where: "hill", cond: { phases: ["저녁", "밤"] }, weight: 14,
    hint: "저녁이나 밤 · 바위 언덕",
    intro: "어두워지면 더 잘 보이는 보라와 하늘색 결정.",
  },
  {
    id: "amethyst", name: "자수정", rarity: 2, price: 420, shape: "gem", cut: true,
    ramp: ["#200d34", "#391a5a", "#572c84", "#7a48aa", "#a073c8", "#cfb0e4"],
    where: "hill", cond: {}, weight: 6,
    hint: "드물게 · 바위 언덕 · 깎아야 전시",
    intro: "보랏빛 보석. 깎으면 빛이 안에서 퍼집니다.",
  },
  {
    id: "garnet", name: "석류석", rarity: 2, price: 380, shape: "gem", cut: true,
    ramp: ["#2e0810", "#52101e", "#7c1b2c", "#a62f3c", "#c8605e", "#e4a49c"],
    where: "hill", cond: { weather: "cloud" }, weight: 10,
    hint: "흐린 날 · 바위 언덕 · 깎아야 전시",
    intro: "석류 알처럼 붉은 보석.",
  },
  {
    id: "topaz", name: "토파즈", rarity: 3, price: 1800, shape: "gem", cut: true,
    ramp: ["#3c1f04", "#6a3c0a", "#9c6214", "#c68a28", "#e2b252", "#f2d898"],
    where: "hill", cond: { weather: "sun", phases: ["아침"] }, weight: 5,
    hint: "맑은 날 아침 · 바위 언덕 · 깎아야 전시",
    intro: "아침 햇빛을 그대로 굳힌 듯한 노란 보석.",
  },
];

export const MINERAL_BY_ID = Object.fromEntries(MINERALS.map((m) => [m.id, m]));

/** 별 개수에 따른 판매값. */
export function priceOf(item) {
  const m = MINERAL_BY_ID[item.m];
  if (!m) return 0;
  if (item.t === "raw") return Math.round(m.price * 0.4);
  return Math.round(m.price * [1, 1, 1.5, 2][item.stars || 1]);
}
