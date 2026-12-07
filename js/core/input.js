// 키보드·마우스·터치 입력. 매 프레임 끝에 endFrame()으로 "이번 프레임에 눌림" 표시를 지웁니다.
import { W, H } from "./screen.js";

const KEYMAP = {
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  KeyZ: "ok", Space: "ok", Enter: "ok",
  KeyX: "cancel", Backspace: "cancel", Escape: "esc",
  Tab: "bag", KeyI: "bag",
  ShiftLeft: "run", ShiftRight: "run",
  KeyP: "menu",
};

export class Input {
  constructor(canvas) {
    this.held = {};
    this.pressed = {};
    this.pointer = { x: -1, y: -1, down: false, pressed: false, released: false, moved: false, active: false };
    this.onFirst = null;
    this.touch = false;
    if (typeof window === "undefined") return;

    window.addEventListener("keydown", (e) => {
      const a = KEYMAP[e.code];
      if (!a) return;
      e.preventDefault();
      this.first();
      if (!this.held[a]) this.pressed[a] = true;
      this.held[a] = true;
    });
    window.addEventListener("keyup", (e) => {
      const a = KEYMAP[e.code];
      if (a) this.held[a] = false;
    });
    window.addEventListener("blur", () => (this.held = {}));

    const pos = (e) => {
      const r = canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - r.left) / r.width) * W;
      this.pointer.y = ((e.clientY - r.top) / r.height) * H;
    };
    canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.first();
      pos(e);
      this.pointer.down = true;
      this.pointer.pressed = true;
      this.pointer.active = true;
    });
    window.addEventListener("pointermove", (e) => {
      if (e.target !== canvas && !this.pointer.down) return;
      pos(e);
      this.pointer.moved = true;
      if (e.pointerType === "mouse") this.pointer.active = true;
    });
    window.addEventListener("pointerup", (e) => {
      if (!this.pointer.down) return;
      pos(e);
      this.pointer.down = false;
      this.pointer.released = true;
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  first() {
    if (this.onFirst) {
      const f = this.onFirst;
      this.onFirst = null;
      f();
    }
  }

  /** 화면 위 가상 버튼(DOM)에 연결. el의 data-act 값이 동작 이름. */
  bindButton(el) {
    const act = el.dataset.act;
    const on = (e) => {
      e.preventDefault();
      this.first();
      if (!this.held[act]) this.pressed[act] = true;
      this.held[act] = true;
      el.classList.add("on");
    };
    const off = (e) => {
      e.preventDefault();
      this.held[act] = false;
      el.classList.remove("on");
    };
    el.addEventListener("pointerdown", on);
    el.addEventListener("pointerup", off);
    el.addEventListener("pointercancel", off);
    el.addEventListener("pointerleave", off);
  }

  /** 방향 패드: 누른 자리에 따라 8방향. */
  bindPad(el) {
    const set = (e) => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5;
      const dead = 0.12;
      for (const k of ["up", "down", "left", "right"]) {
        const was = this.held["pad_" + k];
        const now = k === "up" ? dy < -dead : k === "down" ? dy > dead : k === "left" ? dx < -dead : dx > dead;
        this.held["pad_" + k] = now;
        if (now && !was) this.pressed[k] = true;
      }
    };
    const clear = () => {
      for (const k of ["up", "down", "left", "right"]) this.held["pad_" + k] = false;
    };
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.first();
      el.setPointerCapture(e.pointerId);
      set(e);
    });
    el.addEventListener("pointermove", (e) => {
      if (e.buttons || e.pointerType !== "mouse") set(e);
    });
    el.addEventListener("pointerup", clear);
    el.addEventListener("pointercancel", clear);
  }

  isHeld(a) {
    return !!(this.held[a] || this.held["pad_" + a]);
  }
  hit(a) {
    return !!this.pressed[a];
  }
  /** 이번 프레임에 눌린 것을 써 버림 (같은 키가 두 번 처리되지 않게). */
  eat(a) {
    if (a) this.pressed[a] = false;
    else this.pressed = {};
  }
  axis() {
    let x = 0, y = 0;
    if (this.isHeld("left")) x -= 1;
    if (this.isHeld("right")) x += 1;
    if (this.isHeld("up")) y -= 1;
    if (this.isHeld("down")) y += 1;
    return { x, y };
  }
  endFrame() {
    this.pressed = {};
    this.pointer.pressed = false;
    this.pointer.released = false;
    this.pointer.moved = false;
  }
}
