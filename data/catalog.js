// 모든 수집품을 한곳에서 찾기 + 판매값 + 도구·증축 표.
import { MINERALS, RARITY } from "./minerals.js";
import { FOSSILS, SKELETONS } from "./fossils.js";

export const ALL = [...MINERALS, ...FOSSILS];
export const BY_ID = Object.fromEntries(ALL.map((x) => [x.id, x]));
export const HALLS = {
  mineral: { name: "광물관", list: MINERALS },
  fossil: { name: "화석관", list: FOSSILS },
};
export { RARITY, MINERALS, FOSSILS, SKELETONS };

/** 판매값. 별 2개 ×1.5, 별 3개 ×2. 깎기 전 보석·털기 전 화석은 40%. */
export function priceOf(item) {
  const m = BY_ID[item.m];
  if (!m) return 0;
  if (item.t === "raw" || item.t === "frough") return Math.round(m.price * 0.4);
  if (item.t === "rough") return 0;
  return Math.round(m.price * [1, 1, 1.5, 2][item.stars || 1]);
}

/** 박물관 보관함: 기증 개수에 따라 열리는 도구 */
export const LOCKER = [
  { at: 6, id: "pick2", name: "곡괭이 2단계", desc: "단단한 바위와 지층 바위를 깰 수 있어요. 한 번에 더 많이 깎여요." },
  { at: 14, id: "brush2", name: "큰 붓", desc: "화석 흙을 더 넓게 털어요." },
  { at: 22, id: "bag2", name: "가방 확장", desc: "가방이 24칸으로 늘어나요." },
  { at: 30, id: "pick3", name: "금빛 곡괭이", desc: "바위가 훨씬 잘 깨지고, 큰 원석이 잘 나와요." },
];

/** 박물관 증축 (기한·이자 없는 빚) */
export const EXPANSIONS = [{ id: "fossil", name: "화석관", cost: 8000 }];

/** 바위 체력과 곡괭이 힘 */
export const ROCK_HP = { normal: 6, hard: 12 };
export const PICK_POWER = [0, 1, 2, 3];
