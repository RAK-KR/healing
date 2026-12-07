// 화석 목록. 한 줄이 수집품 하나입니다.
//   where: "field" 들판 화석 자국(삽으로 파기), "strata" 지층 바위(2단계 곡괭이로 깨기)
//   shape: 그림 모양 (js/gfx/items/fossils.js)
//   큰 뼈대 조각은 skeleton(어느 뼈대인지)과 part(어느 자리인지)를 가짐. 조각을 다 모으면 화석관 받침대에 뼈대가 완성됩니다.
// 조건(cond), 힌트(hint), 소개(intro)는 광물과 같은 방식.

export const FOSSILS = [
  // ---- 작은 화석 ----
  { id: "ammonite", name: "암모나이트", rarity: 0, price: 30, shape: "ammonite", where: "field", cond: {}, weight: 20,
    hint: "언제나 · 들판 화석 자국", intro: "소용돌이 껍데기를 가진 옛 바다 생물의 흔적." },
  { id: "trilobite", name: "삼엽충", rarity: 0, price: 28, shape: "trilobite", where: "field", cond: {}, weight: 18,
    hint: "언제나 · 들판 화석 자국", intro: "몸이 세 갈래로 나뉜 아주 오래된 바다 생물의 흔적." },
  { id: "urchin", name: "성게 화석", rarity: 0, price: 22, shape: "urchin", where: "field", cond: {}, weight: 16,
    hint: "언제나 · 들판 화석 자국", intro: "별 무늬가 새겨진 둥근 돌. 가시는 다 떨어져 나갔습니다." },
  { id: "shell", name: "조개 화석", rarity: 0, price: 15, shape: "shell", where: "strata", cond: {}, weight: 22,
    hint: "언제나 · 지층 바위", intro: "부채꼴 줄무늬가 그대로 남은 조개껍데기." },
  { id: "fern", name: "고사리 화석", rarity: 0, price: 20, shape: "fern", where: "strata", cond: {}, weight: 18,
    hint: "언제나 · 지층 바위", intro: "잎 한 장 한 장이 돌에 눌려 찍힌 고사리." },
  { id: "leaf", name: "나뭇잎 화석", rarity: 0, price: 18, shape: "leaf", where: "strata", cond: {}, weight: 18,
    hint: "언제나 · 지층 바위", intro: "잎맥까지 보이는 나뭇잎 자국." },
  { id: "coral", name: "산호 화석", rarity: 1, price: 70, shape: "coral", where: "strata", cond: {}, weight: 9,
    hint: "드물게 · 지층 바위", intro: "가지처럼 뻗은 산호가 돌이 된 것." },
  { id: "crinoid", name: "바다나리 화석", rarity: 1, price: 80, shape: "crinoid", where: "strata", cond: { afterRain: true }, weight: 10,
    hint: "비 온 다음 날 · 지층 바위", intro: "꽃처럼 생긴 옛 바다 생물의 줄기와 팔." },
  { id: "wood", name: "규화목", rarity: 1, price: 110, shape: "wood", where: "field", cond: { afterRain: true }, weight: 9,
    hint: "비 온 다음 날 · 들판 화석 자국", intro: "나무가 통째로 돌이 되었습니다. 나이테가 그대로 있습니다." },
  { id: "footprint", name: "공룡 발자국", rarity: 1, price: 140, shape: "footprint", where: "field", cond: {}, weight: 6,
    hint: "드물게 · 들판 화석 자국", intro: "세 발가락 자국이 찍힌 진흙이 굳은 돌." },
  { id: "egg", name: "알 화석", rarity: 2, price: 380, shape: "egg", where: "field", cond: { phases: ["저녁", "밤"] }, weight: 5,
    hint: "저녁이나 밤 · 들판 화석 자국", intro: "깨진 껍데기만 남은 아주 오래된 알." },
  { id: "amber", name: "나뭇잎 호박", rarity: 2, price: 420, shape: "amber", where: "strata", cond: { weather: "sun" }, weight: 5,
    hint: "맑은 날 · 지층 바위", intro: "나뭇잎 한 장을 품은 채 굳은 나무 진." },
];

// ---- 큰 뼈대 (조각 3개씩) ----
export const SKELETONS = [
  { id: "horn", name: "뿔 공룡", parts: ["head", "body", "tail"] },
  { id: "mammoth", name: "매머드", parts: ["head", "body", "legs"] },
  { id: "wing", name: "날개 파충류", parts: ["head", "wing", "body"] },
];
const PART_NAME = { head: "머리", body: "몸통", tail: "꼬리", legs: "다리", wing: "날개" };
const PART_INFO = {
  horn: { rarity: 2, price: 320, intro: "뿔 세 개와 넓은 목 방패를 가진 초식 공룡의 뼈." },
  mammoth: { rarity: 2, price: 340, intro: "긴 엄니를 가진 털북숭이 코끼리 친척의 뼈." },
  wing: { rarity: 3, price: 900, intro: "날개를 펴면 사람 키보다 컸던 하늘의 파충류 뼈." },
};
for (const sk of SKELETONS)
  sk.parts.forEach((part, i) => {
    const info = PART_INFO[sk.id];
    FOSSILS.push({
      id: `${sk.id}_${part}`, name: `${sk.name} ${PART_NAME[part]}`, rarity: info.rarity, price: info.price + i * 20,
      shape: "bone", skeleton: sk.id, part, where: "field",
      cond: sk.id === "wing" ? { weather: "sun" } : {}, weight: sk.id === "wing" ? 2 : 4,
      hint: sk.id === "wing" ? "아주 드물게 · 맑은 날 · 들판 화석 자국" : "드물게 · 들판 화석 자국",
      intro: info.intro,
    });
  });

for (const f of FOSSILS) f.hall = "fossil";
export const FOSSIL_BY_ID = Object.fromEntries(FOSSILS.map((f) => [f.id, f]));
