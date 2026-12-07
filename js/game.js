// 게임 전체: 저장 상태, 지도 이동, 플레이어, 시간·날씨, 조사, 화면 위 겹쳐 뜨는 창(오버레이) 관리.
import { W, H } from "./core/screen.js";
import { createFx } from "./vendor/pixelfx/core/index.js";
import * as rainFx from "./vendor/pixelfx/fx/topdown/rain.js";
import { World } from "./world/world.js";
import { drawWorld, drawLights } from "./world/render.js";
import { DAY_SECONDS, phaseIndex, phaseName, tintOf, darkness, weatherOf, WEATHERS, clockOf } from "./core/time.js";
import { load, save as saveState, newState, wipe } from "./core/save.js";
import { hash } from "./core/rng.js";
import { sfx, setAmbience, setMusicLayers, setMusicMode, setSound } from "./core/audio.js";
import { MINERALS, MINERAL_BY_ID, priceOf } from "../data/minerals.js";
import { drawHud, drawPrompt } from "./ui/hud.js";
import { Dialog } from "./ui/dialog.js";
import { Transition } from "./ui/transition.js";
import { BagScene, BAG_SIZE, itemName } from "./ui/bag.js";
import { ListMenu, box, text, UI, josa } from "./ui/widgets.js";
import { RockScene } from "./puzzles/rock.js";
import { CutScene } from "./puzzles/cut.js";
import { AppraiseScene } from "./museum/appraise.js";
import { ViewScene } from "./museum/view.js";
import { SellScene, settleSellbox } from "./economy/sellbox.js";
import { textWidth } from "./core/text.js";

const SPEED = 58, RUN = 92;
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export class Game {
  constructor(screen, input) {
    this.screen = screen;
    this.input = input;
    this.t = 0;
    this.overlays = [];
    this.toasts = [];
    this.worlds = {};
    this.shake = 0;
    const saved = load();
    this.state = saved || newState();
    this.fresh = !saved;
    if (this.fresh) this.initNewGame();
    this.coinShown = this.state.coins;
    setSound(this.state.settings.sound !== false);
    this.enterWorld(this.state.map, null, true);
    this.rain = createFx(rainFx, { seed: 5 });
    this.lastPhase = phaseIndex(this.state.sec);
    this.doorCooldown = 0.5;
    this.updateMusic();
  }

  // ---------- 상태 ----------
  initNewGame() {
    const st = this.state;
    for (let i = 0; i < 10; i++) st.rocks[i] = { fresh: true };
    st.lastRockDay = 1;
    st.map = "island";
    st.px = null;
  }
  get weather() {
    return weatherOf(this.state.seed, this.state.day);
  }
  get yesterdayRain() {
    return this.state.day > 1 && weatherOf(this.state.seed, this.state.day - 1) === "rain";
  }
  priceOf(it) {
    return priceOf(it);
  }
  save() {
    const st = this.state;
    st.px = this.player.x;
    st.py = this.player.y;
    st.dir = this.player.dir;
    st.map = this.world.id;
    saveState(st);
  }
  toast(msg) {
    this.toasts.push({ msg, life: 3.2, max: 3.2 });
    if (this.toasts.length > 3) this.toasts.shift();
  }
  push(o) {
    this.overlays.push(o);
    return o;
  }
  say(pages, opts) {
    return this.push(new Dialog(pages, opts));
  }
  get modal() {
    return this.overlays.some((o) => o.modal);
  }

  // ---------- 지도 ----------
  world_(id) {
    return this.worlds[id] || (this.worlds[id] = new World(id));
  }
  enterWorld(id, spot = null, restore = false) {
    this.world = this.world_(id);
    const st = this.state;
    let x, y, dir = "down";
    if (restore && st.px != null && st.map === id) (x = st.px), (y = st.py), (dir = st.dir || "down");
    else if (spot) (x = spot.x), (y = spot.y), (dir = spot.dir || "down");
    else (x = this.world.start.x), (y = this.world.start.y), (dir = id === "museum" ? "up" : "up");
    this.player = { x, y, dir, moving: false, walkT: 0, swing: 0 };
    st.map = id;
    this.snapCam();
    setMusicMode(id === "museum" ? "museum" : "field");
    this.doorCooldown = 0.5;
  }
  snapCam() {
    const w = this.world, p = this.player;
    this.cam = { x: 0, y: 0 };
    if (w.w <= W) this.cam.x = Math.round((w.w - W) / 2);
    else this.cam.x = Math.max(0, Math.min(w.w - W, p.x - W / 2));
    if (w.h <= H) this.cam.y = Math.round((w.h - H) / 2);
    else this.cam.y = Math.max(0, Math.min(w.h - H, p.y - 10 - H / 2));
  }
  goThroughDoor(to) {
    sfx("door");
    const focus = [this.player.x - this.cam.x, this.player.y - 12 - this.cam.y];
    this.push(new Transition("iris", () => {
      if (to === "museum") this.enterWorld("museum");
      else {
        const isl = this.world_("island");
        this.enterWorld("island", { x: isl.doorFront.x, y: isl.doorFront.y, dir: "down" });
      }
      this.save();
    }, { focus }));
  }

  // ---------- 하루 ----------
  newDay(slept) {
    const st = this.state;
    st.day++;
    st.sec = 0;
    // 바위: 부서진 바위는 70% 확률로 새로 생김 (결이 다시 남)
    for (let i = 0; i < 10; i++) {
      const r = st.rocks[i] || (st.rocks[i] = { fresh: false });
      if (!r.fresh && hash(st.seed, st.day, i + 100) < 0.7) r.fresh = true;
    }
    const { sum, n } = settleSellbox(st, priceOf);
    this.lastPhase = 0;
    this.save();
    const msgs = [];
    if (n) msgs.push(`판매함 정산: ${n}개를 팔아 ${sum}코인을 받았어요.`);
    const w = WEATHERS[this.weather];
    if (slept) msgs.unshift(`${st.day}일째 아침. 오늘 날씨는 ${w}.`);
    else msgs.unshift(`새로운 하루가 밝았어요. 오늘 날씨는 ${w}.`);
    if (this.yesterdayRain) msgs.push("어제 비가 와서 바위 언덕 흙이 씻겨 내려갔어요.");
    return msgs;
  }
  sleep(toNextMorning) {
    const st = this.state;
    this.push(new Transition("blinds", () => {
      if (toNextMorning || phaseIndex(st.sec) === 3) {
        const msgs = this.newDay(true);
        this.pendingMsgs = msgs;
      } else {
        st.sec = (phaseIndex(st.sec) + 1) * (DAY_SECONDS / 4) + 1;
        this.pendingMsgs = [`${phaseName(st.sec)}까지 쉬었어요.`];
        this.save();
      }
      this.player.dir = "down";
    }, { onEnd: () => {
      if (this.pendingMsgs) {
        const msgs = this.pendingMsgs;
        this.pendingMsgs = null;
        if (msgs.some((m) => m.startsWith("판매함"))) sfx("coin");
        this.say(msgs);
      }
    } }));
  }

  // ---------- 수집 ----------
  rollMineral(big) {
    const st = this.state, ph = phaseName(st.sec), w = this.weather, rain = this.yesterdayRain;
    const pool = MINERALS.filter((m) => {
      const c = m.cond || {};
      if (c.afterRain && !rain) return false;
      if (c.phases && !c.phases.includes(ph)) return false;
      if (c.weather && c.weather !== w) return false;
      return m.where === "hill";
    });
    const wt = (m) => m.weight * (big && m.rarity > 0 ? 1.7 : 1);
    const total = pool.reduce((a, m) => a + wt(m), 0);
    let r = Math.random() * total;
    for (const m of pool) {
      r -= wt(m);
      if (r <= 0) return m.id;
    }
    return pool[0].id;
  }
  donate(it) {
    const st = this.state, m = MINERAL_BY_ID[it.m];
    if (st.donated[m.id]) return;
    st.donated[m.id] = { stars: it.stars || 1, day: st.day };
    const i = st.bag.indexOf(it);
    if (i >= 0) st.bag.splice(i, 1);
    sfx("donate");
    this.toast(`${josa(m.name, "을", "를")} 기증했어요!`);
    const done = MINERALS.filter((x) => st.donated[x.id]).length;
    if (done === MINERALS.length && !st.flags.hallDone) {
      st.flags.hallDone = true;
      this.updateMusic();
      setTimeout(() => {
        sfx("complete");
        this.say(["광물관의 진열장을 모두 채웠어요!", "천장 조명이 모두 켜지고, 박물관 음악에 맑은 종소리가 더해졌어요."]);
      }, 600);
    }
    this.save();
  }
  toSellbox(it) {
    const st = this.state, i = st.bag.indexOf(it);
    if (i >= 0) st.bag.splice(i, 1);
    st.sell.push(it);
    sfx("coin");
    this.toast(`${josa(itemName(it), "을", "를")} 판매함에 넣었어요.`);
    this.save();
  }
  openCut(it, onDone) {
    this.push(new CutScene(this, it, onDone));
  }
  updateMusic() {
    setMusicLayers(this.state.flags.hallDone ? 2 : 1);
  }

  // ---------- 조사 ----------
  findTarget() {
    const p = this.player, [dx, dy] = DIRV[p.dir];
    const px = p.x + dx * 11, py = p.y - 3 + dy * (dy < 0 ? 12 : 9);
    let best = null, bd = 1e9;
    for (const o of this.world.objects) {
      if (!o.act) continue;
      if (o.act.zone) {
        const z = o.act.zone;
        if (p.x >= z.x && p.x < z.x + z.w && p.y >= z.y && p.y < z.y + z.h) return o;
      }
      const b = o.box;
      if (!b) continue;
      const m = 3;
      if (px >= b.x - m && px < b.x + b.w + m && py >= b.y - m && py < b.y + b.h + m) {
        const d = Math.hypot(o.x - p.x, o.y - p.y);
        if (d < bd) (bd = d), (best = o);
      }
    }
    return best;
  }
  labelOf(o) {
    if (o.kind === "rock") return this.state.rocks[o.idx] && this.state.rocks[o.idx].fresh ? "바위 깨기" : "부서진 돌";
    if (o.kind === "case") {
      const m = MINERALS[o.slot];
      return m && this.state.donated[m.id] ? m.name + " 보기" : "빈 진열장";
    }
    if (o.act.id === "appraise") {
      const n = this.state.bag.filter((it) => it.t === "rough").length;
      return n ? `감정대 (원석 ${n}개)` : "감정대";
    }
    return o.act.label;
  }
  interact(o) {
    const st = this.state;
    switch (o.act.id) {
      case "rock": {
        const r = st.rocks[o.idx];
        if (!r || !r.fresh) return this.say("부서진 돌무더기. 내일이면 새 바위가 생길지도 몰라요.");
        if (st.bag.length >= BAG_SIZE) return this.say("가방이 가득 찼어요. 판매함에 넣거나 박물관에 기증해 보세요.");
        this.player.swing = 0.3;
        this.push(new RockScene(this, o.idx, (size) => {
          if (!size) return;
          r.fresh = false;
          const m = this.rollMineral(size === "L");
          st.bag.push({ t: "rough", size, m, seed: (Math.random() * 1e9) | 0 });
          this.save();
        }));
        return;
      }
      case "sellbox":
        return this.push(new SellScene(this));
      case "board": {
        const tomorrow = WEATHERS[weatherOf(st.seed, st.day + 1)];
        return this.say([`오늘 날씨: ${WEATHERS[this.weather]}\n내일 예보: ${tomorrow}`, "판매함에 넣은 물건은 다음 날 아침에 코인으로 바뀌어요.", "진열장 이름표에는 그 물건이 언제 어디서 나오는지 적혀 있어요."], { title: "게시판" });
      }
      case "tent":
        return this.say("텐트. 잠깐 쉬어 갈까요?", {
          choices: ["다음 날 아침까지 자기", "다음 때까지 쉬기", "그만두기"],
          onPick: (i) => {
            if (i === 0) this.sleep(true);
            else if (i === 1) this.sleep(false);
          },
        });
      case "appraise": {
        const rough = st.bag.filter((it) => it.t === "rough");
        const give = st.bag.filter((it) => it.t === "min" && !st.donated[it.m]);
        return this.push(new ListMenu([
          { label: "원석 감정하기", sub: `${rough.length}개`, disabled: !rough.length },
          { label: "기증하기", sub: `${give.length}개`, disabled: !give.length },
          { label: "그만두기" },
        ], {
          x: 90, y: 70, w: 140, title: "감정대",
          onPick: (i) => {
            this.overlays.pop();
            if (i === 0) this.push(new AppraiseScene(this, rough.slice(), () => this.save()));
            else if (i === 1) {
              for (const it of give.slice()) this.donate(it);
              this.say(give.map((it) => `${MINERAL_BY_ID[it.m].name} — 진열장에 놓았어요.`).join("\n"));
            }
          },
          onCancel: () => this.overlays.pop(),
        })).asOverlay();
      }
      case "polish": {
        const raws = st.bag.filter((it) => it.t === "raw");
        if (!raws.length) return this.say("연마대. 깎아야 하는 보석 원석이 없어요.\n감정대에서 보석이 나오면 여기서 깎을 수 있어요.");
        const items = raws.map((it) => ({ label: itemName(it), sub: it.size === "L" ? "큰 것" : "작은 것" }));
        items.push({ label: "그만두기" });
        return this.push(new ListMenu(items, {
          x: 90, y: 60, w: 150, title: "연마대",
          onPick: (i) => {
            this.overlays.pop();
            if (i < raws.length) this.openCut(raws[i], () => this.save());
          },
          onCancel: () => this.overlays.pop(),
        })).asOverlay();
      }
      case "case": {
        const m = MINERALS[o.slot];
        if (!m) return;
        const d = st.donated[m.id];
        if (d) return this.push(new ViewScene(this, { t: "min", m: m.id, stars: d.stars }));
        return this.say(`빈 진열장\n이름표: ${m.hint}`);
      }
    }
  }

  // ---------- 매 프레임 ----------
  update(dt) {
    this.t += dt;
    const input = this.input;
    for (const t of this.toasts) t.life -= dt;
    this.toasts = this.toasts.filter((t) => t.life > 0);
    if (this.coinShown !== this.state.coins) {
      const d = this.state.coins - this.coinShown;
      this.coinShown += Math.sign(d) * Math.max(1, Math.ceil(Math.abs(d) * dt * 3));
      if (Math.abs(this.state.coins - this.coinShown) < 1) this.coinShown = this.state.coins;
    }
    if (this.shake > 0) this.shake -= dt;
    this.rain.update(dt);

    // 맨 위 창이 입력을 받음
    const top = this.overlays[this.overlays.length - 1];
    if (top) {
      top.update(this, dt, input);
      this.overlays = this.overlays.filter((o) => !o.dead);
    } else this.updateField(dt, input);

    // 시간: 창이 떠 있으면 멈춤
    if (!this.modal) {
      const st = this.state;
      st.sec += dt;
      if (st.sec >= DAY_SECONDS) {
        const msgs = this.newDay(false);
        this.toast(msgs[0]);
        if (msgs[1]) this.toast(msgs[1]);
      }
      const ph = phaseIndex(st.sec);
      if (ph !== this.lastPhase) {
        this.lastPhase = ph;
        this.toast(`${phaseName(st.sec)}이 되었어요.`);
        this.save();
      }
    }
    // 소리
    const out = this.world.outdoor;
    setAmbience(out && this.weather === "rain" ? 1 : 0, out ? 1 : 0, this.t);
    setMusicMode(this.world.id === "museum" ? "museum" : phaseIndex(this.state.sec) === 3 ? "night" : "field");
  }

  updateField(dt, input) {
    const p = this.player;
    p.swing = Math.max(0, p.swing - dt);
    if (this.doorCooldown > 0) this.doorCooldown -= dt;
    if (input.hit("bag")) return this.push(new BagScene(this)), void 0;
    if (input.hit("esc") || input.hit("menu")) return this.openMenu();

    const ax = input.axis();
    let vx = ax.x, vy = ax.y;
    if (vx && vy) (vx *= 0.7071), (vy *= 0.7071);
    const sp = (input.isHeld("cancel") || input.isHeld("run") ? RUN : SPEED) * dt;
    p.moving = !!(vx || vy);
    if (p.moving) {
      const hx = ax.x < 0 ? "left" : "right", hy = ax.y < 0 ? "up" : "down";
      if (ax.x && !ax.y) p.dir = hx;
      else if (ax.y && !ax.x) p.dir = hy;
      else if (p.dir !== hx && p.dir !== hy) p.dir = hy;
      const w = this.world;
      const nx = p.x + vx * sp, ny = p.y + vy * sp;
      if (!w.blocked(nx, p.y)) p.x = nx;
      if (!w.blocked(p.x, ny)) p.y = ny;
      p.walkT += dt * (sp / (SPEED * dt));
    } else p.walkT = 0;

    // 문
    const z = this.world.doorZone;
    if (z && this.doorCooldown <= 0 && p.x >= z.x && p.x < z.x + z.w && p.y >= z.y && p.y < z.y + z.h) {
      if ((z.to === "museum" && input.isHeld("up")) || (z.to === "island" && input.isHeld("down"))) return this.goThroughDoor(z.to);
    }

    this.target = this.findTarget();
    if (this.target && (input.hit("ok") || (input.pointer.released && this.tapNear(this.target)))) {
      input.eat("ok");
      this.interact(this.target);
    }
    // 카메라: 부드럽게 따라감
    const w = this.world;
    if (w.w > W) this.cam.x += (Math.max(0, Math.min(w.w - W, p.x - W / 2)) - this.cam.x) * Math.min(1, dt * 8);
    if (w.h > H) this.cam.y += (Math.max(0, Math.min(w.h - H, p.y - 10 - H / 2)) - this.cam.y) * Math.min(1, dt * 8);
  }
  tapNear(o) {
    const pt = this.input.pointer;
    return Math.hypot(pt.x + this.cam.x - o.x, pt.y + this.cam.y - (o.y - 10)) < 26;
  }

  openMenu() {
    sfx("ok");
    const st = this.state;
    const menu = new ListMenu([
      { label: "계속하기" },
      { label: st.settings.sound === false ? "소리 켜기" : "소리 끄기" },
      { label: "조작법" },
      { label: "처음부터 다시" },
    ], {
      x: 100, y: 46, w: 120, title: "메뉴",
      onPick: (i) => {
        this.overlays.pop();
        if (i === 1) {
          st.settings.sound = st.settings.sound === false;
          setSound(st.settings.sound);
          this.save();
        } else if (i === 2) {
          this.say(["이동: 방향키 / WASD (모바일은 왼쪽 패드)\n달리기: X 또는 Shift를 누른 채 이동", "조사·고르기: Z 또는 Space\n취소: X   가방: Tab   메뉴: Esc", "마우스나 손가락으로 직접 눌러도 돼요."]);
        } else if (i === 3) {
          this.say("저장을 지우고 처음부터 다시 할까요?", { choices: ["다시 시작", "그만두기"], onPick: (k) => {
            if (k === 0) {
              wipe();
              location.reload();
            }
          } });
        }
      },
      onCancel: () => this.overlays.pop(),
    });
    this.push(menu).asOverlay();
  }

  draw() {
    const scr = this.screen, frame = scr.frame;
    const p = scr.begin();
    drawWorld(frame, p, this);
    const st = this.state;
    if (this.world.outdoor) {
      if (this.weather === "rain") this.rain.draw(frame);
      const [r, g, b] = tintOf(st.sec, this.weather);
      scr.tint(r, g, b);
      drawLights(frame, p, this, darkness(st.sec));
    } else {
      // 박물관 안: 벽 등불은 늘 은은하게
      p.reset().place(0, 0);
      for (const [x, y] of this.world.lamps) p.glow(x - this.cam.x, y - this.cam.y + 8, 30, 0xff6fb0e0, 0.35);
      // 광물관을 다 채우면 진열장 위 천장 조명이 켜짐 (빛 버퍼에만 더해서 색은 그대로)
      if (st.flags.hallDone) {
        const br = 0.75 + 0.25 * Math.sin(this.t * 1.2);
        for (const o of this.world.objects) if (o.kind === "case") p.glow(o.x - this.cam.x, o.y - 18 - this.cam.y, 20, 0xff9ad8ff, 0.3 * br);
        for (let i = 0; i < 3; i++) p.glowLine(150 + i * 60 - this.cam.x, 20 - this.cam.y, 120 + i * 60 - this.cam.x, 150 - this.cam.y, 10, 0xff7ab0d8, 0.08);
      }
    }
    const covering = this.overlays.some((o) => o.covering && o.covering());
    if (!this.modal) {
      if (this.target) drawPrompt(frame, this, this.labelOf(this.target));
    }
    if (!covering && !this.overlays.some((o) => o.modal && !(o instanceof Transition) && !o.light)) drawHud(frame, this);
    for (const o of this.overlays) o.draw(this, frame, p);
    const sx = this.shake > 0 ? Math.round(Math.sin(this.t * 80) * 2) : 0;
    scr.present(sx, 0);
  }
}

// ListMenu를 창(오버레이)으로 쓸 때 필요한 모양을 맞춤
ListMenu.prototype.asOverlay = function () {
  const self = this;
  self.modal = true;
  const up = self.update.bind(self);
  self.update = function (game, dt, input) {
    if (input && input.hit) return up(input, sfx);
    return up(game, dt);
  };
  const dr = self.draw.bind(self);
  self.draw = function (game, frame) {
    if (frame) {
      game.screen.dim(0.6);
      return dr(frame);
    }
    return dr(game);
  };
  return self;
};

export { textWidth, box, text, UI, clockOf };
