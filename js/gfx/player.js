// 플레이어: 후드 쓴 작은 사람. 글자로 그린 도트 그림을 색으로 바꿔 씁니다.
// 방향 3개(아래·위·오른쪽, 왼쪽은 오른쪽을 뒤집음) × 서기 1장 + 걷기 2장, 곡괭이 3장.
import { C } from "./sprite.js";
import { makeSprite } from "../core/screen.js";

const PAL = {
  o: C("#2b2430"), // 테두리
  H: C("#a9c8dc"), // 후드 밝은 곳
  h: C("#7ea6c2"), // 후드
  d: C("#5b7f9e"), // 후드 그늘
  f: C("#f0d2b4"), // 얼굴
  F: C("#d8b394"), // 얼굴 그늘
  e: C("#2b2430"), // 눈
  p: C("#e09a98"), // 볼
  w: C("#d9e6ee"), // 후드 안쪽 테두리
  g: C("#8a6648"), // 등 가방
  b: C("#e8dcc4"), // 옷
  B: C("#c9b99c"), // 옷 그늘
  s: C("#5e4130"), // 신발
  t: C("#b8913c"), // 가방 끈
};

// 16×24, 발바닥이 22번째 줄. 걷기는 서 있는 그림에서 몸을 1px 내리고 발만 바꿔 만듭니다.
const BASE = {
  down: [
    "......oooo......",
    "....ooHHHHoo....",
    "...oHHHhhhhho...",
    "..oHHhhhhhhhho..",
    "..oHhhhhhhhhho..",
    ".oHhhhhhhhhhhho.",
    ".ohhwwwwwwwwhho.",
    ".ohwffffffffwho.",
    ".ohwfeffffefwho.",
    ".ohwfeffffefwho.",
    ".odwpffffffpwdo.",
    "..odwffffffwdo..",
    "..oddwwwwwwddo..",
    "...oobbbbbboo...",
    "..obbbbttbbbbo..",
    ".obbbbbtbbbbbbo.",
    ".obBbbbbtbbbBbo.",
    ".ofBbbbbbtbbBfo.",
    "..oBBbbbbbbBBo..",
    "..ooBBBBBBBBoo..",
    "...oBBBooBBBo...",
    "...osso..osso...",
    "...oooo..oooo...",
    "................",
  ],
  up: [
    "......oooo......",
    "....ooHHHHoo....",
    "...oHHHhhhhho...",
    "..oHHhhhhhhhho..",
    "..oHhhhhhhhhho..",
    ".oHhhhhhhhhhhho.",
    ".ohhhhhhhhhhhho.",
    ".ohhhhhhhhhhhho.",
    ".ohhhhhhhhhhhdo.",
    ".ohhhhhhhhhhhdo.",
    ".odhhhhhhhhhddo.",
    "..odhhhhhhhhdo..",
    "..oddddddddddo..",
    "...oobbbbbboo...",
    "..obgggbbbbbbo..",
    ".obbgggbbbbbbbo.",
    ".obBgggbbbbbBbo.",
    ".ofBbbbbbbbbBfo.",
    "..oBBbbbbbbBBo..",
    "..ooBBBBBBBBoo..",
    "...oBBBooBBBo...",
    "...osso..osso...",
    "...oooo..oooo...",
    "................",
  ],
  right: [
    "......oooo......",
    "....ooHHHHoo....",
    "...oHHHhhhhho...",
    "..oHHhhhhhhhho..",
    "..oHhhhhhhhwwo..",
    ".oHhhhhhhhwffo..",
    ".ohhhhhhhwfffo..",
    ".ohhhhhhhwffffo.",
    ".ohhhhhhhwfffeo.",
    ".ohhhhhhhwfffeo.",
    ".odhhhhhhwfpffo.",
    "..odhhhhhwfffo..",
    "..oddhhhwwwoo...",
    "...oobbbbbbo....",
    "...obgbbbbbbo...",
    "..obggbbbbbbo...",
    "..obggbbbbBbo...",
    "..oBbbbbbbfBo...",
    "..oBBbbbbbBBo...",
    "..ooBBBBBBBoo...",
    "...oBBBoBBBo....",
    "...osso.osso....",
    "...oooo.oooo....",
    "................",
  ],
};
const STEP_FEET = {
  down: [["...osso..oooo...", "...oooo........."], ["...oooo..osso...", ".........oooo..."]],
  up: [["...osso..oooo...", "...oooo........."], ["...oooo..osso...", ".........oooo..."]],
  right: [["...osso.oooo....", "...oooo........."], ["...oooo.osso....", "........oooo...."]],
};
const BLANK = "................";
const FRAMES = {};
for (const d in BASE) {
  const b = BASE[d];
  FRAMES[d] = [b, ...STEP_FEET[d].map((ft) => [BLANK, ...b.slice(0, 20), ...ft, BLANK])];
}

function toSprite(rows) {
  const h = rows.length, w = rows[0].length, s = makeSprite(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      if (ch !== "." && PAL[ch] != null) s.data[y * w + x] = PAL[ch];
    }
  return s;
}

export const PLAYER = {};
for (const dir in FRAMES) PLAYER[dir] = FRAMES[dir].map(toSprite);

// 곡괭이·삽 (손에 든 도구, 휘두를 때 각도별로 세 장)
const PICK = [
  [
    "..ooooo.",
    ".oGGGGGo",
    "oGo.wo.o",
    "o...wo..",
    "....wo..",
    "....wo..",
    "....oo..",
  ],
  [
    "......oo",
    ".....oGo",
    "....oGGo",
    "..owoGo.",
    ".owo.o..",
    "owo.....",
    "oo......",
  ],
  [
    "........",
    "........",
    "oooooo..",
    "owwwwGo.",
    "oooooGGo",
    ".....oGo",
    "......o.",
  ],
];
const TOOLPAL = { o: C("#2b2430"), G: C("#b8b0a4"), w: C("#82603f") };
export const PICK_FRAMES = PICK.map((rows) => {
  const h = rows.length, w = rows[0].length, s = makeSprite(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (TOOLPAL[rows[y][x]] != null) s.data[y * w + x] = TOOLPAL[rows[y][x]];
  return s;
});

// 삽 (화석 자국 파기)
const SHOVEL = [
  [
    "....oo..",
    "....wo..",
    "....wo..",
    "....wo..",
    "...oGGo.",
    "...oGGo.",
    "....oo..",
  ],
  [
    "........",
    "......oo",
    ".....owo",
    "....owo.",
    "..oGGo..",
    ".oGGGo..",
    "..ooo...",
  ],
  [
    "........",
    "........",
    "........",
    "oowwwwoo",
    "......oG",
    "......GG",
    ".......o",
  ],
];
export const SHOVEL_FRAMES = SHOVEL.map((rows) => {
  const h = rows.length, w = rows[0].length, s = makeSprite(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (TOOLPAL[rows[y][x]] != null) s.data[y * w + x] = TOOLPAL[rows[y][x]];
  return s;
});
