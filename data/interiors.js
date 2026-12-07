// 박물관 안 지도 (20×11칸 = 화면 한 장).
// W 벽 윗면, w 벽 앞면, . 나무 바닥, r 깔개, D 문
// 왼쪽은 입구 홀(감정대·연마대), 오른쪽은 광물관(진열장 10개).

export const MUSEUM_GRID = [
  "WWWWWWWWWWWWWWWWWWWW",
  "WwwwwwwwwwwwwwwwwwwW",
  "W..................W",
  "W..................W",
  "W..................W",
  "W.......rrrrrrrrrr.W",
  "W.......rrrrrrrrrr.W",
  "W.......rr.........W",
  "W.......rr.........W",
  "W.......rr.........W",
  "WWWWWWWWDDWWWWWWWWWW",
];

/** 진열장 자리 (칸 좌표). 순서대로 광물 목록과 짝지음. */
export const CASE_SLOTS = [
  [10, 3], [12, 3], [14, 3], [16, 3], [18, 3],
  [10, 8], [12, 8], [14, 8], [16, 8], [18, 8],
];

/** 문 위치 (칸) */
export const MUSEUM_DOOR = { x: 8, w: 2 };
