// 지도 그리기: 바닥 → 그림자 → 물건과 플레이어(아래쪽이 앞) → 밤 불빛.
import { blit } from "../core/screen.js";
import * as props from "../gfx/props.js";
import { PLAYER, PICK_FRAMES, SHOVEL_FRAMES } from "../gfx/player.js";
import { itemSprite } from "../gfx/items/minerals.js";
import { drawText } from "../core/text.js";
import { C } from "../gfx/sprite.js";
import { T } from "../gfx/tileart.js";
import { BY_ID, HALLS, SKELETONS, FOSSILS } from "../../data/catalog.js";
import { fossilSprite } from "../gfx/items/fossils.js";

const SIGN = C("#e8dcc4"), SIGN_SH = C("#1d2a36");

/** 화면에 지도 한 장 그리기. game: { world, player, state, cam, t, darkness } */
export function drawWorld(frame, p, game) {
  const { world, player, state, t } = game;
  const cx = Math.round(game.cam.x), cy = Math.round(game.cam.y);
  world.drawGround(frame, cx, cy, t);

  if (!world.outdoor) drawInteriorWalls(frame, p, game, cx, cy);

  // 바닥에 붙은 것(화석 자국)은 먼저
  for (const o of world.objects) if (o.flat && !o.hidden) blit(frame, o.spr, o.x + o.dx - cx, o.y + o.dy - cy);
  // 물건 정렬 (발밑 y가 큰 것이 앞)
  const list = [];
  for (const o of world.objects) {
    if (o.flat || o.hidden) continue;
    const spr = spriteOf(o, game);
    if (!spr) continue;
    const sx = o.x + offX(o, spr) - cx, sy = o.y + offY(o, spr) - cy;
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
      // 바위·지층 바위는 그림 안에 그림자가 있음. 부서진 돌만 작은 그림자.
      if (o.kind === "rock") {
        if (state.rocks[o.idx] && state.rocks[o.idx].fresh) continue;
        (w = 18), (h = 5);
      }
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
    let yy = o.y + offY(o, it.spr) - cy;
    if (o.bob) yy += Math.round(Math.sin(t * 1.6) * 1);
    blit(frame, it.spr, o.x + offX(o, it.spr) - cx, yy);
    if (o.kind === "museum") drawText(frame, o.sign, o.x - cx, o.y - 42 - cy, SIGN, { font: "small", align: "center", shadow: SIGN_SH });
    if (o.kind === "case") drawCaseItem(frame, o, game, cx, cy);
    if (o.kind === "stand") drawSkeleton(frame, o, game, cx, cy);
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

// 그림에 기준점(ax, ay)이 있으면 그걸 쓰고, 없으면 물건의 dx, dy를 씀.
const offX = (o, spr) => (spr && spr.ax != null ? -spr.ax : o.dx);
const offY = (o, spr) => (spr && spr.ay != null ? -spr.ay : o.dy);

function spriteOf(o, game) {
  if (o.spr) return o.spr;
  if (o.kind === "rock") {
    const r = game.state.rocks[o.idx];
    return r && r.fresh ? props.boulder(o.idx, !!r.hard) : props.rubble(o.idx);
  }
  if (o.kind === "case") return props.caseSprite(!!(o.cid && game.state.donated[o.cid]));
  if (o.kind === "strata") return props.strataWall(o.idx, game.state.strata[o.idx] === game.state.day);
  if (o.kind === "stand") return props.standSprite(skeletonDone(o.sk, game.state));
  return null;
}

export function skeletonDone(sk, st) {
  return SKELETONS.find((s) => s.id === sk).parts.every((pt) => st.donated[`${sk}_${pt}`]);
}

function drawCaseItem(frame, o, game, cx, cy) {
  if (!o.cid) return;
  const d = game.state.donated[o.cid];
  if (!d) return;
  const spr = itemSprite({ t: "min", m: o.cid, stars: d.stars }, 16);
  const bob = Math.round(Math.sin(game.t * 1.5 + o.x * 0.1) * 0.6);
  blit(frame, spr, o.x - 8 - cx, o.y - 28 - cy + bob);
}

// 큰 뼈대: 받침대 위에 조각 자리. 기증한 조각은 뼈로, 아직 없는 조각은 흐린 그림자로.
const LAYOUT = {
  horn: { tail: [-30, -40], body: [-14, -44], head: [6, -46] },
  mammoth: { legs: [-14, -38], body: [-16, -52], head: [4, -56] },
  wing: { wing: [-34, -54], body: [-16, -44], head: [4, -50] },
};
function drawSkeleton(frame, o, game, cx, cy) {
  const sk = SKELETONS.find((s) => s.id === o.sk), L = LAYOUT[o.sk];
  for (const pt of sk.parts) {
    const id = `${o.sk}_${pt}`, [dx, dy] = L[pt], have = !!game.state.donated[id];
    blit(frame, fossilSprite(id, 48), o.x + dx - cx, o.y + dy - cy + 14, have ? 1 : 0.16);
  }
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
    const tool = (pl.tool === "shovel" ? SHOVEL_FRAMES : PICK_FRAMES)[fi];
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
  for (const [x, y, s] of w.wallArt) blit(frame, props.frameArt(s), x - cx, y + 18 - cy);
  for (const [wx] of w.windows) blit(frame, props.wallWindow(), wx - cx, 1 * T + 1 - cy);
  // 전시관 현판: 이름과 채운 개수
  for (const pl of w.plaques) {
    const list = HALLS[pl.hall].list, done = list.filter((m) => game.state.donated[m.id]).length;
    const hx = pl.x - cx, hy = 1 * T + 1 - cy;
    blit(frame, props.plaqueSprite(), hx - 30, hy - 1);
    drawText(frame, `${HALLS[pl.hall].name} ${done}/${list.length}`, hx, hy + 1, C("#efe6d4"), { font: "small", align: "center", shadow: C("#2b2024") });
  }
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
