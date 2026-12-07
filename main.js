// 시작점: 글꼴을 불러오고, 화면 크기를 맞추고, 매 프레임 게임을 돌립니다.
import { Screen, W, H } from "./core/screen.js";
import { Input } from "./core/input.js";
import { loadFonts } from "./core/text.js";
import { initAudio, startMusic, sfx } from "./core/audio.js";
import { Game } from "./game.js";
import { box, text, UI } from "./ui/widgets.js";

const canvas = document.getElementById("game");
const isTouch = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
if (isTouch) document.body.classList.add("touch");

function fit() {
  const wrap = document.getElementById("wrap");
  const aw = wrap.clientWidth, ah = wrap.clientHeight;
  let k = Math.min(aw / W, ah / H);
  if (k >= 2) k = Math.floor(k); // 크게 볼 때는 정수배로 (도트가 고르게 보이게)
  canvas.style.width = Math.floor(W * k) + "px";
  canvas.style.height = Math.floor(H * k) + "px";
}
window.addEventListener("resize", fit);

// 시작 화면: 이어하기/새로 시작은 저장 여부에 따라
class Title {
  constructor(game) {
    this.modal = true;
    this.t = 0;
    this.game = game;
  }
  update(game, dt, input) {
    this.t += dt;
    if (this.t > 0.4 && (input.hit("ok") || input.pointer.released)) {
      this.dead = true;
      sfx("ok");
      if (game.fresh) {
        game.say([
          "작은 섬에 도착했다. 선착장 위쪽에 텅 빈 박물관이 있다.",
          "왼쪽 위 바위 언덕에서 바위를 깨 원석을 모으고, 박물관 감정대에서 감정해 보자.",
          "방향키로 걷고, Z로 조사해요. Tab은 가방, Esc는 메뉴.",
        ]);
      }
    }
  }
  draw(game, frame) {
    game.screen.dim(0.55);
    text(frame, "힐링", W / 2, 44, UI.text, { align: "center", scale: 4, shadow: UI.shadow });
    text(frame, "HEALING", W / 2, 100, UI.gold, { align: "center", font: "small" });
    if (Math.floor(this.t * 2) % 2 === 0) text(frame, game.fresh ? "Z 또는 화면을 눌러 시작" : "Z 또는 화면을 눌러 이어하기", W / 2, 132, UI.text, { align: "center" });
    text(frame, "시험판 · 바위 언덕과 광물관", W / 2, H - 16, UI.dim, { align: "center", font: "small" });
  }
}

async function boot() {
  await loadFonts().catch(() => {});
  const screen = new Screen(canvas);
  const input = new Input(canvas);
  for (const el of document.querySelectorAll("#btns button")) input.bindButton(el);
  input.bindPad(document.getElementById("dpad"));
  input.onFirst = () => {
    initAudio();
    startMusic();
  };
  const game = new Game(screen, input);
  game.push(new Title(game));
  window.__game = game; // 테스트용
  document.getElementById("loading").remove();
  fit();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    try {
      game.update(dt);
      game.draw();
    } catch (e) {
      console.error(e);
    }
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  // 다른 탭으로 가거나 닫을 때 저장
  document.addEventListener("visibilitychange", () => document.hidden && game.save());
  window.addEventListener("pagehide", () => game.save());
}
boot().catch((e) => {
  // 시작하다 막히면 '불러오는 중'에 멈추지 않고 무엇이 문제인지 보여 줌
  const el = document.getElementById("loading");
  if (el) el.textContent = "불러오기에 실패했어요: " + (e && e.message ? e.message : e);
  console.error(e);
});
window.addEventListener("error", (e) => {
  const el = document.getElementById("loading");
  if (el) el.textContent = "불러오기에 실패했어요: " + e.message;
});
