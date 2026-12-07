// 화면 전환: pixelfx의 iris(문 드나들기)와 blinds(잠자기). 화면이 다 덮인 순간 onMid()를 부릅니다.
import { createFx } from "../vendor/pixelfx/core/index.js";
import * as iris from "../vendor/pixelfx/fx/transitions/iris.js";
import * as blinds from "../vendor/pixelfx/fx/transitions/blinds.js";

const KINDS = {
  iris: { mod: iris, speed: 2.0, mid: 1.05 },
  blinds: { mod: blinds, speed: 1.0, mid: 1.0 },
};

export class Transition {
  constructor(kind, onMid, { focus = [160, 100], onEnd = null } = {}) {
    const k = KINDS[kind];
    this.k = k;
    this.fx = createFx(k.mod, { focus, color: "#120e14", seed: 3 });
    this.onMid = onMid;
    this.onEnd = onEnd;
    this.fired = false;
    this.modal = true;
    this.front = true;
  }
  update(game, dt) {
    this.fx.update(dt * this.k.speed);
    if (!this.fired && this.fx.t >= this.k.mid) {
      this.fired = true;
      this.onMid && this.onMid();
    }
    if (this.fx.done()) {
      this.dead = true;
      this.onEnd && this.onEnd();
    }
  }
  /** 화면을 덮은 동안에는 글자 상자도 가려야 해서 맨 마지막에 그림. */
  draw(game, frame) {
    this.fx.draw(frame);
  }
  /** 다 덮였는지 (그 사이 HUD 숨김) */
  covering() {
    return this.fx.t > this.k.mid - 0.15 && this.fx.t < this.k.mid + 0.15;
  }
}
