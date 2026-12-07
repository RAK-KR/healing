// 박물관 안 지도. 한 글자가 한 칸(16×16).
// W 벽 윗면, w 벽 앞면, . 나무 바닥, r 깔개, D 바깥으로 나가는 문, E 옆 방으로 가는 문
// 본관(30칸): 왼쪽 입구 홀(감정대·연마대·보관함·창고), 오른쪽 광물관(진열장 18개), 오른쪽 끝 문 → 화석관
// 화석관(20칸): 작은 화석 진열장 12개, 가운데 큰 뼈대 받침대 3개

export const MUSEUM_GRID = [
  "WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW",
  "WwwwwwwwwwwwwwwwwwwwwwwwwwwwwW",
  "W............................W",
  "W............................W",
  "W............................W",
  "W.......rrrrrrrrrrrrrrrrrrrrrE",
  "W.......rrrrrrrrrrrrrrrrrrrrrE",
  "W.......rr...................W",
  "W.......rr...................W",
  "W.......rr...................W",
  "WWWWWWWWDDWWWWWWWWWWWWWWWWWWWW",
];

/** 광물관 진열장 자리 (칸 좌표). 광물 목록 순서대로 짝지음. */
export const MINERAL_CASES = [];
for (let i = 0; i < 9; i++) MINERAL_CASES.push([11 + i * 2, 3]);
for (let i = 0; i < 9; i++) MINERAL_CASES.push([11 + i * 2, 8]);

export const FOSSIL_GRID = [
  "WWWWWWWWWWWWWWWWWWWW",
  "WwwwwwwwwwwwwwwwwwwW",
  "W..................W",
  "W..................W",
  "W..................W",
  "Err................W",
  "Err................W",
  "W..................W",
  "W..................W",
  "W..................W",
  "WWWWWWWWWWWWWWWWWWWW",
];

/** 화석관 작은 화석 진열장 (작은 화석 목록 순서대로) */
export const FOSSIL_CASES = [];
for (let i = 0; i < 8; i++) FOSSIL_CASES.push([3 + i * 2, 3]);
for (let i = 0; i < 4; i++) FOSSIL_CASES.push([7 + i * 2, 9]);

/** 큰 뼈대 받침대 가운데 위치 (칸, 소수 가능) */
export const STANDS = [[4.5, 6.6], [10, 6.6], [15.5, 6.6]];
