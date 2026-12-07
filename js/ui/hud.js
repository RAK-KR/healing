// 화면 위 정보: 날짜·계절·시각·날씨(왼쪽 위), 코인·가방(오른쪽 위), 알림(가운데 위), 조사 안내(아래).
import { fillRect, W, H } from "../core/screen.js";
import { box, text, UI, coinIcon, textWidth } from "./widgets.js";
import { clockOf, phaseName, seasonOf, WEATHERS } from "../core/time.js";
import { C } from "../gfx/sprite.js";

const SUN = C("#e3b35a"), CLOUD = C("#c8c4bc"), CLOUD_D = C("#8e877d"), DROP = C("#7cb4e0");

function weatherIcon(frame, w, x, y, night) {
  if (w === "sun" && night) {
    // 초승달
    fillRect(frame, x + 3, y + 1, 4, 7, C("#e8dcb0"));
    fillRect(frame, x + 2, y + 2, 1, 5, C("#e8dcb0"));
    fillRect(frame, x + 5, y + 1, 3, 6, C("#2a2430"));
  } else if (w === "sun") {
    fillRect(frame, x + 2, y + 2, 5, 5, SUN);
    fillRect(frame, x + 3, y + 1, 3, 7, SUN);
    fillRect(frame, x + 1, y + 3, 7, 3, SUN);
    for (const [dx, dy] of [[4, -1], [4, 9], [-1, 4], [9, 4]]) fillRect(frame, x + dx, y + dy, 1, 1, SUN);
  } else {
    fillRect(frame, x + 1, y + 3, 8, 4, CLOUD);
    fillRect(frame, x + 3, y + 1, 4, 3, CLOUD);
    fillRect(frame, x + 1, y + 6, 8, 1, CLOUD_D);
    if (w === "rain") for (const dx of [2, 5, 8]) fillRect(frame, x + dx - 1, y + 8 + (dx % 2), 1, 2, DROP);
  }
}

export function drawHud(frame, game) {
  const st = game.state;
  // 왼쪽 위
  box(frame, 3, 3, 92, 30, 0.86);
  text(frame, `${st.day}일째 · ${seasonOf(st.day)}`, 9, 6, UI.text, { font: "small" });
  text(frame, `${clockOf(st.sec).text} ${phaseName(st.sec)}`, 9, 18, UI.dim, { font: "small" });
  weatherIcon(frame, game.weather, 80, 17, phaseName(st.sec) === "밤");
  // 오른쪽 위
  const debt = st.debt > 0;
  box(frame, W - 77, 3, 74, debt ? 42 : 30, 0.86);
  coinIcon(frame, W - 70, 8);
  text(frame, `${game.coinShown}`, W - 61, 5, UI.gold, { font: "small" });
  const bs = game.bagSize();
  text(frame, `가방 ${st.bag.length}/${bs}`, W - 70, 18, st.bag.length >= bs ? UI.warn : UI.dim, { font: "small" });
  if (debt) text(frame, `빚 ${st.debt}`, W - 70, 30, UI.warn, { font: "small" });

  // 알림
  let y = 48;
  for (const t of game.toasts) {
    const a = Math.min(1, t.life / 0.4, (t.max - t.life) / 0.2 + 0.3);
    const w = Math.min(W - 20, textWidth(t.msg, "small") + 16);
    box(frame, (W - w) / 2, y, w, 16, 0.9 * a);
    text(frame, t.msg, W / 2, y + 2, UI.text, { font: "small", align: "center" });
    y += 19;
  }
}

/** 조사할 수 있는 것 앞에 섰을 때 아래 가운데 안내 */
export function drawPrompt(frame, game, label) {
  const w = textWidth(label) + 30;
  box(frame, (W - w) / 2, H - 24, w, 18, 0.9);
  text(frame, "Z", (W - w) / 2 + 8, H - 21, UI.gold);
  text(frame, label, (W - w) / 2 + 20, H - 21, UI.text);
}

export { WEATHERS };
