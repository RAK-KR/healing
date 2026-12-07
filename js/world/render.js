// 지도 그리기: 바닥 → 그림자 → 물건과 플레이어(아래쪽이 앞) → 밤 불빛.
import { blit } from "../core/screen.js";
import * as props from "../gfx/props.js";
import { PLAYER, PICK_FRAMES } from "../gfx/player.js";
import { itemSprite } from "../gfx/items/minerals.js";
import { drawText } from "../core/text.js";
import { C } from "../gfx/sprite.js";
import { T } from "../gfx/tileart.js";
import { MINERALS } from "../../data/minerals.js";

const SIGN = C("#e8dcc4"), SIGN_SH = C("#1d2a36");

/** 화면에 지도 한 장 그리기. game: { world, player, state, cam, t, darkness } */
export function drawWorld(frame, p, game) {
  const { world, player, state, t } = game;
  const cx = Math.round(game.cam.x), cy = Math.round(game.cam.y);
  world.drawGround(frame, cx, cy, t);

  if (!world.outdoor) drawInteriorWalls(frame, p, game, cx, cy);

  // 물건 정렬 (발밑 y가 큰 것이 앞)
  const list = [];
  for (const o of world.objects) {
    const spr = spriteOf(o, game);
    if (!spr) continue;
    const sx = o.x + o.dx - cx, sy = o.y + o.dy - cy;
    if (sx > frame.w + 4 || sy > frame.h + 4 || sx + spr.w < -4 || sy + spr.h < -4) continue;
    list.push({ y: o.y, o, spr });
  }
  list.push({ y: player.y, player: true });
  list.sort((a, b) => a.y - b.y);

  // 그림자 먼저 (모두 바닥 위)
  for (const it of list) {
    const o = it.o;
    if (o && o.shadow) {
      let [w, h] = o.shadow;
      if (o.kind === "rock" && !(state.rocks[o.idx] && state.rocks[o.idx].fresh)) (w = 18), (h = 5);
      blit(frame, props.shadowSprite(w, h), o.x - w / 2 - cx, o.y - h / 2 - cy + 1);
    }
  }
  blit(frame, props.shadowSprite(14, 5), player.x - 7 - cx, player.y - 2 - cy);

  for (const it of list) {
    if (it.player) {
      drawPlayer(frame, game, cx, cy);
      continue;
    }
    const o = it.o;
    let yy = o.y + o.dy - cy;
    if (o.bob) yy += Math.round(Math.sin(t * 1.6) * 1);
    blit(frame, it.spr, o.x + o.dx - cx, yy);
    if (o.kind === "museum") drawText(frame, o.sign, o.x - cx, o.y - 42 - cy, SIGN, { font: "small", align: "center", shadow: SIGN_SH });
    if (o.kind === "case") drawCaseItem(frame, o, game, cx, cy);
    if (o.kind === "rock" && state.rocks[o.idx] && state.rocks[o.idx].fresh) {
      // 결이 있는 바위 위에 가끔 반짝임
      const ph = (t * 0.9 + o.idx * 0.37) % 3;
      if (ph < 0.4) {
        const gx = o.x - 3 - cx + (o.idx % 3) * 3, gy = o.y - 15 - cy;
        p.reset().place(0, 0);
        p.dot(gx, gy, 0xffffffff);
        if (ph > 0.12 && ph < 0.3) {
          p.dot(gx - 1, gy, 0xffd8e6ec);
          p.dot(gx + 1, gy, 0xffd8e6ec);
          p.dot(gx, gy - 1, 0xffd8e6ec);
          p.dot(gx, gy + 1, 0xffd8e6ec);
        }
      }
    }
  }
}

function spriteOf(o, game) {
  if (o.spr) return o.spr;
  if (o.kind === "rock") {
    const r = game.state.rocks[o.idx];
    return r && r.fresh ? props.boulder(o.idx) : props.rubble(o.idx);
  }
  if (o.kind === "case") {
    const m = MINERALS[o.slot];
    return props.caseSprite(!!(m && game.state.donated[m.id]));
  }
  return null;
}

function drawCaseItem(frame, o, game, cx, cy) {
  const m = MINERALS[o.slot];
  if (!m) return;
  const d = game.state.donated[m.id];
  if (!d) return;
  const spr = itemSprite({ t: "min", m: m.id, stars: d.stars }, 16);
  const bob = Math.round(Math.sin(game.t * 1.5 + o.slot) * 0.6);
  blit(frame, spr, o.x - 8 - cx, o.y - 28 - cy + bob);
}

function drawPlayer(frame, game, cx, cy) {
  const pl = game.player;
  const dir = pl.dir === "left" ? "right" : pl.dir;
  const frames = PLAYER[dir];
  // 걷기: 서기 → 왼발 → 서기 → 오른발
  let f = 0;
  if (pl.moving) f = [0, 1, 0, 2][Math.floor(pl.walkT * 8) % 4];
  const spr = frames[f];
  const x = Math.round(pl.x - 8 - cx), y = Math.round(pl.y - 22 - cy);
  const flip = pl.dir === "left";
  // 곡괭이 휘두르기
  if (pl.swing > 0) {
    const k = pl.swing;
    const fi = k > 0.66 ? 0 : k > 0.33 ? 1 : 2;
    const tool = PICK_FRAMES[fi];
    const tx = pl.dir === "left" ? x - 4 : pl.dir === "right" ? x + 12 : x + 10, ty = y + 8 + fi * 2;
    if (pl.dir === "up") blit(frame, tool, tx - 6, ty - 6, 1, false);
    blit(frame, spr, x, y, 1, flip);
    if (pl.dir !== "up") blit(frame, tool, tx, ty, 1, pl.dir === "left");
    return;
  }
  blit(frame, spr, x, y, 1, flip);
}

function drawInteriorWalls(frame, p, game, cx, cy) {
  const w = game.world;
  // 벽 액자
  for (const [x, y, s] of w.wallArt) blit(frame, props.frameArt(s), x - cx, y + 18 - cy);
  // 광물관 현판 (가운데 위)
  const done = MINERALS.filter((m) => game.state.donated[m.id]).length;
  const hx = 12 * T + 8 - cx, hy = 1 * T + 1 - cy;
  const s = `광물관 ${done}/${MINERALS.length}`;
  blit(frame, props.plaqueSprite(), hx - 30, hy - 1);
  drawText(frame, s, hx, hy + 1, C("#efe6d4"), { font: "small", align: "center", shadow: C("#2b2024") });
  // 창문 두 개
  for (const wx of [6 * T + 8, 8 * T + 8]) blit(frame, props.wallWindow(), wx - cx, 1 * T + 1 - cy);
}

/** 밤 불빛 (색 곱하기 다음에 빛 버퍼에 더함). */
export function drawLights(frame, p, game, k) {
  if (k <= 0.01) return;
  const cx = Math.round(game.cam.x), cy = Math.round(game.cam.y);
  p.reset().place(0, 0);
  for (const o of game.world.objects) {
    if (!o.lights) continue;
    for (const [x, y, r, c, s] of o.lights) p.glow(x - cx, y - cy, r, c, s * k);
  }
  // 플레이어 둘레 은은한 빛 (밤에도 주변이 보이게)
  p.glow(game.player.x - cx, game.player.y - 10 - cy, 44, 0xff5a7090, 0.3 * k);
}
