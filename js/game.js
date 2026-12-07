// 게임 전체: 저장 상태, 지도 이동, 플레이어, 시간·날씨, 조사, 화면 위 겹쳐 뜨는 창(오버레이) 관리.
import { W, H } from "./core/screen.js";
import { createFx } from "./vendor/pixelfx/core/index.js";
import * as rainFx from "./vendor/pixelfx/fx/topdown/rain.js";
import * as poofFx from "./vendor/pixelfx/fx/spawn/poof.js";
import * as burstFx from "./vendor/pixelfx/fx/pickups/collect-burst.js";
import { World } from "./world/world.js";
import { drawWorld, drawLights, skeletonDone } from "./world/render.js";
import { DAY_SECONDS, phaseIndex, phaseName, tintOf, darkness, weatherOf, WEATHERS, clockOf } from "./core/time.js";
import { load, save as saveState, newState, wipe, migrate } from "./core/save.js";
import { hash, Rand } from "./core/rng.js";
import { sfx, setAmbience, setMusicLayers, setMusicMode, setSound } from "./core/audio.js";
import { BY_ID, HALLS, MINERALS, FOSSILS, SKELETONS, priceOf, LOCKER, EXPANSIONS } from "../data/catalog.js";
import { drawHud, drawPrompt } from "./ui/hud.js";
import { Dialog } from "./ui/dialog.js";
import { Transition } from "./ui/transition.js";
import { BagScene, itemName } from "./ui/bag.js";
import { StorageScene } from "./ui/storage.js";
import { ListMenu, box, text, UI, josa } from "./ui/widgets.js";
import { RockScene } from "./puzzles/rock.js";
import { CutScene } from "./puzzles/cut.js";
import { BrushScene } from "./puzzles/brush.js";
import { AppraiseScene } from "./museum/appraise.js";
import { ViewScene } from "./museum/view.js";
import { SellScene, settleSellbox } from "./economy/sellbox.js";
import { textWidth } from "./core/text.js";
import { ISLAND } from "../data/island.js";

const SPEED = 58, RUN = 92;
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DIRT_PAL = ["#2b2014", "#4a3424", "#6b4f36", "#8e6c4c", "#b08e68", "#d2b892", "#f0e4cc"];

export class Game {
  constructor(screen, input) {
    this.screen = screen;
    this.input = input;
    this.t = 0;
    this.overlays = [];
    this.toasts = [];
    this.worlds = {};
    this.fieldFx = [];
    this.shake = 0;
    const saved = load();
    this.state = saved ? migrate(saved) : newState();
    this.fresh = !saved;
    if (this.fresh) this.initNewGame();
    this.coinShown = this.state.coins;
    setSound(this.state.settings.sound !== false);
    this.ensureMarks();
    this.enterWorld(this.state.map, null, true);
    this.rain = createFx(rainFx, { seed: 5 });
    this.lastPhase = phaseIndex(this.state.sec);
    this.doorCooldown = 0.5;
    this.updateMusic();
  }

  // ---------- 상태 ----------
  initNewGame() {
    const st = this.state;
    for (let i = 0; i < ISLAND.rocks.length; i++) st.rocks[i] = { fresh: true, hard: i === 2 || i === 7 };
    st.map = "island";
    st.px = null;
  }
  get weather() {
    return weatherOf(this.state.seed, this.state.day);
  }
  get yesterdayRain() {
    return this.state.day > 1 && weatherOf(this.state.seed, this.state.day - 1) === "rain";
  }
  bagSize() {
    return this.state.bagSize || 18;
  }
  priceOf(it) {
    return priceOf(it);
  }
  donatedCount() {
    return Object.keys(this.state.donated).length;
  }
  save() {
    const st = this.state;
    if (this.player) {
      st.px = this.player.x;
      st.py = this.player.y;
      st.dir = this.player.dir;
    }
    st.map = this.world ? this.world.id : st.map;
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

  // ---------- 화석 자국 ----------
  ensureMarks() {
    const st = this.state;
    if (st.marks.day === st.day) return;
    const isl = this.world_("island"), R = new Rand((hash(st.seed, st.day, 900) * 1e9) | 0);
    const n = this.yesterdayRain ? 7 : 5, list = [];
    for (let tries = 0; tries < 200 && list.length < n; tries++) {
      const [x, y] = isl.markSpots[Math.floor(R.next() * isl.markSpots.length)];
      if (list.some((m) => Math.abs(m.x - x) + Math.abs(m.y - y) < 4)) continue;
      list.push({ x, y, dug: false });
    }
    st.marks = { day: st.day, list };
    isl.setMarks(list);
  }

  // ---------- 지도 ----------
  world_(id) {
    if (!this.worlds[id]) {
      const w = (this.worlds[id] = new World(id));
      if (id === "island" && this.state.marks.day === this.state.day) w.setMarks(this.state.marks.list);
    }
    return this.worlds[id];
  }
  enterWorld(id, spot = null, restore = false) {
    this.world = this.world_(id);
    const st = this.state;
    let x, y, dir = "down";
    if (restore && st.px != null && st.map === id) (x = st.px), (y = st.py), (dir = st.dir || "down");
    else if (spot) (x = spot.x), (y = spot.y), (dir = spot.dir || "down");
    else (x = this.world.start.x), (y = this.world.start.y), (dir = "up");
    this.player = { x, y, dir, moving: false, walkT: 0, swing: 0, tool: "pick" };
    st.map = id;
    if (this.world.barrier) this.world.barrier.hidden = !!st.built.fossil;
    this.snapCam();
    setMusicMode(id === "island" ? "field" : "museum");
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
  goThroughDoor(d) {
    sfx("door");
    const focus = [this.player.x - this.cam.x, this.player.y - 12 - this.cam.y];
    this.push(new Transition("iris", () => {
      let spot = d.spawn;
      if (spot === "front") {
        const isl = this.world_("island");
        spot = { x: isl.doorFront.x, y: isl.doorFront.y, dir: "down" };
      }
      this.enterWorld(d.to, spot);
      this.save();
    }, { focus }));
  }

  // ---------- 하루 ----------
  newDay(slept) {
    const st = this.state;
    st.day++;
    st.sec = 0;
    // 바위: 부서진 바위는 70% 확률로 새로 생김. 새 바위는 30%가 단단한 바위.
    for (let i = 0; i < ISLAND.rocks.length; i++) {
      const r = st.rocks[i] || (st.rocks[i] = { fresh: false });
      if (!r.fresh && hash(st.seed, st.day, i + 100) < 0.7) {
        st.rocks[i] = { fresh: true, hard: hash(st.seed, st.day, i + 200) < 0.3 };
      }
    }
    const msgs = [];
    const w = WEATHERS[this.weather];
    msgs.push(slept ? `${st.day}일째 아침. 오늘 날씨는 ${w}.` : `새로운 하루가 밝았어요. 오늘 날씨는 ${w}.`);
    const { sum, n } = settleSellbox(st, priceOf);
    if (n) msgs.push(`판매함 정산: ${n}개를 팔아 ${sum}코인을 받았어요.`);
    if (st.pendingBuild) {
      st.built[st.pendingBuild] = true;
      const ex = EXPANSIONS.find((e) => e.id === st.pendingBuild);
      msgs.push(`${ex.name}이 완성되었어요! 박물관 본관 오른쪽 끝 문으로 들어갈 수 있어요.`);
      st.pendingBuild = null;
      if (this.world.barrier) this.world.barrier.hidden = true;
      if (this.worlds.museum && this.worlds.museum.barrier) this.worlds.museum.barrier.hidden = true;
    }
    if (this.yesterdayRain) msgs.push("어제 비가 와서 흙이 씻겨 내려갔어요. 화석 자국이 평소보다 많아요.");
    this.lastPhase = 0;
    this.ensureMarks();
    this.save();
    return msgs;
  }
  sleep(toNextMorning) {
    const st = this.state;
    this.push(new Transition("blinds", () => {
      if (toNextMorning || phaseIndex(st.sec) === 3) this.pendingMsgs = this.newDay(true);
      else {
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
  condOk(c) {
    const ph = phaseName(this.state.sec);
    if (c.afterRain && !this.yesterdayRain) return false;
    if (c.phases && !c.phases.includes(ph)) return false;
    if (c.weather && c.weather !== this.weather) return false;
    return true;
  }
  pickFrom(pool, wt) {
    const total = pool.reduce((a, m) => a + wt(m), 0);
    let r = Math.random() * total;
    for (const m of pool) {
      r -= wt(m);
      if (r <= 0) return m.id;
    }
    return pool[0].id;
  }
  rollMineral(size, hard) {
    const pool = MINERALS.filter((m) => m.where === "hill" && this.condOk(m.cond || {}) && (hard || !(m.cond && m.cond.hard)));
    const sizeK = size === "L" ? 1.7 : size === "M" ? 1.25 : 1;
    return this.pickFrom(pool, (m) => m.weight * (m.rarity > 0 ? sizeK : 1) * (hard && !(m.cond && m.cond.hard) ? 0.5 : 1) * (hard && m.cond && m.cond.hard ? 1.5 : 1));
  }
  rollFossil(where) {
    const pool = FOSSILS.filter((f) => f.where === where && this.condOk(f.cond || {}));
    return this.pickFrom(pool, (f) => f.weight);
  }
  addToBag(it) {
    const st = this.state;
    if (st.bag.length >= this.bagSize()) return false;
    st.bag.push(it);
    return true;
  }
  donate(it) {
    const st = this.state, m = BY_ID[it.m];
    if (st.donated[m.id]) return;
    if (m.hall === "fossil" && !st.built.fossil) return;
    st.donated[m.id] = { stars: it.stars || 1, day: st.day };
    for (const list of [st.bag, st.storage]) {
      const i = list.indexOf(it);
      if (i >= 0) list.splice(i, 1);
    }
    sfx("donate");
    this.toast(`${josa(m.name, "을", "를")} 기증했어요!`);
    if (m.skeleton && skeletonDone(m.skeleton, st)) {
      const sk = SKELETONS.find((s) => s.id === m.skeleton);
      setTimeout(() => {
        sfx("complete");
        this.say(`${sk.name} 뼈대가 완성되었어요! 화석관 받침대에 우뚝 섰어요.`);
      }, 500);
    }
    const hall = HALLS[m.hall], done = hall.list.filter((x) => st.donated[x.id]).length;
    if (done === hall.list.length && !st.flags[m.hall + "Done"]) {
      st.flags[m.hall + "Done"] = true;
      this.updateMusic();
      setTimeout(() => {
        sfx("complete");
        this.say([`${hall.name}의 진열장을 모두 채웠어요!`, "천장 조명이 모두 켜지고, 박물관 음악에 악기가 하나 더해졌어요."]);
      }, 900);
    }
    const ready = LOCKER.filter((l) => !st.claimed[l.id] && this.donatedCount() >= l.at);
    if (ready.length && !this.lockerHinted) {
      this.lockerHinted = true;
      setTimeout(() => this.toast("박물관 보관함에 새 도구가 들어왔어요!"), 1500);
    }
    this.save();
  }
  toSellbox(it) {
    const st = this.state;
    for (const list of [st.bag, st.storage]) {
      const i = list.indexOf(it);
      if (i >= 0) list.splice(i, 1);
    }
    st.sell.push(it);
    sfx("coin");
    this.toast(`${josa(itemName(it), "을", "를")} 판매함에 넣었어요.`);
    this.save();
  }
  openCut(it, onDone) {
    this.push(new CutScene(this, it, onDone));
  }
  updateMusic() {
    const st = this.state;
    setMusicLayers(1 + (st.flags.mineralDone ? 1 : 0) + (st.flags.fossilDone ? 1 : 0));
  }
  fieldPoof(x, y, pal = DIRT_PAL) {
    this.fieldFx.push({ wx: x, wy: y, fx: createFx(poofFx, { x: 0, y: 0, seed: (Math.random() * 99) | 0, palette: pal }) });
  }
  fieldBurst(x, y) {
    this.fieldFx.push({ wx: x, wy: y, fx: createFx(burstFx, { x: 0, y: 0, seed: 2, palette: ["#2a1a08", "#5a3c14", "#8e6428", "#c49446", "#e6c278", "#f6e2b0", "#fff6e2", "#ffffff"] }) });
  }

  // ---------- 조사 ----------
  findTarget() {
    const p = this.player, [dx, dy] = DIRV[p.dir];
    const px = p.x + dx * 11, py = p.y - 3 + dy * (dy < 0 ? 12 : 9);
    let best = null, bd = 1e9;
    for (const o of this.world.objects) {
      if (!o.act || o.hidden) continue;
      if (o.act.zone) {
        const z = o.act.zone;
        if (p.x >= z.x && p.x < z.x + z.w && p.y >= z.y && p.y < z.y + z.h) return o;
      }
      const b = o.box;
      if (!b) continue;
      const m = o.kind === "mark" ? 6 : 3;
      if (px >= b.x - m && px < b.x + b.w + m && py >= b.y - m && py < b.y + b.h + m) {
        const d = Math.hypot(o.x - p.x, o.y - p.y);
        if (d < bd) (bd = d), (best = o);
      }
    }
    return best;
  }
  labelOf(o) {
    const st = this.state;
    if (o.kind === "rock") {
      const r = st.rocks[o.idx];
      if (!r || !r.fresh) return "부서진 돌";
      return r.hard ? "단단한 바위" : "바위 깨기";
    }
    if (o.kind === "strata") return st.strata[o.idx] === st.day ? "깨진 지층" : "지층 바위";
    if (o.kind === "case") {
      const m = BY_ID[o.cid];
      return m && st.donated[m.id] ? m.name + " 보기" : "빈 진열장";
    }
    if (o.kind === "stand") return SKELETONS.find((s) => s.id === o.sk).name + " 뼈대";
    if (o.act.id === "appraise") {
      const n = st.bag.filter((it) => it.t === "rough" || it.t === "frough").length;
      return n ? `감정대 (${n}개)` : "감정대";
    }
    if (o.act.id === "locker") return LOCKER.some((l) => !st.claimed[l.id] && this.donatedCount() >= l.at) ? "보관함 (새 도구!)" : "보관함";
    return o.act.label;
  }
  menu(items, opts) {
    const m = new ListMenu(items, { ...opts, onCancel: () => this.overlays.pop() });
    const pick = opts.onPick;
    m.onPick = (i) => {
      this.overlays.pop();
      pick(i);
    };
    return this.push(m).asOverlay();
  }
  interact(o) {
    const st = this.state;
    switch (o.act.id) {
      case "rock": {
        const r = st.rocks[o.idx];
        if (!r || !r.fresh) return this.say("부서진 돌무더기. 내일이면 새 바위가 생길지도 몰라요.");
        if (r.hard && st.tools.pick < 2) return this.say(["아주 단단한 바위. 곡괭이가 튕겨 나왔다.", "2단계 곡괭이가 있어야 깰 수 있어요. 박물관 보관함에서 받을 수 있어요 (기증 6개)."]);
        if (st.bag.length >= this.bagSize()) return this.say("가방이 가득 찼어요. 박물관 창고에 넣거나 판매함에 넣어 보세요.");
        this.player.swing = 0.3;
        this.player.tool = "pick";
        this.push(new RockScene(this, o.idx, (size, hard) => {
          if (!size) return this.save();
          r.fresh = false;
          const m = this.rollMineral(size, hard);
          this.addToBag({ t: "rough", size, m, seed: (Math.random() * 1e9) | 0 });
          this.save();
        }));
        return;
      }
      case "strata": {
        if (st.strata[o.idx] === st.day) return this.say("오늘은 이미 깬 지층이에요. 내일 다시 와 보세요.");
        if (st.tools.pick < 2) return this.say(["단단한 지층 바위. 줄무늬 사이로 무언가 하얀 것이 보인다.", "2단계 곡괭이가 있어야 깰 수 있어요 (박물관 보관함, 기증 6개)."]);
        if (st.bag.length >= this.bagSize()) return this.say("가방이 가득 찼어요.");
        this.player.swing = 0.35;
        this.player.tool = "pick";
        sfx("pick");
        this.shake = 0.15;
        st.strata[o.idx] = st.day;
        this.fieldPoof(o.x, o.y - 8, ["#2b2622", "#4a3a2e", "#6b5444", "#8e735e", "#b39a80", "#d6c4ac", "#f2e8d8"]);
        this.fieldBurst(o.x, o.y - 10);
        this.addToBag({ t: "frough", m: this.rollFossil("strata"), seed: (Math.random() * 1e9) | 0 });
        this.toast("지층에서 화석 덩어리를 캤어요!");
        this.save();
        return;
      }
      case "mark": {
        if (st.bag.length >= this.bagSize()) return this.say("가방이 가득 찼어요.");
        this.player.swing = 0.35;
        this.player.tool = "shovel";
        sfx("swing");
        setTimeout(() => sfx("poof"), 120);
        st.marks.list[o.idx].dug = true;
        this.world.setMarks(st.marks.list);
        this.fieldPoof(o.x, o.y + 8);
        this.fieldBurst(o.x, o.y + 6);
        this.addToBag({ t: "frough", m: this.rollFossil("field"), seed: (Math.random() * 1e9) | 0 });
        this.toast("땅속에서 화석 덩어리가 나왔어요!");
        this.save();
        return;
      }
      case "sellbox":
        return this.push(new SellScene(this));
      case "board": {
        const tomorrow = WEATHERS[weatherOf(st.seed, st.day + 1)];
        return this.say([`오늘 날씨: ${WEATHERS[this.weather]}\n내일 예보: ${tomorrow}`, "판매함에 넣은 물건은 다음 날 아침에 코인으로 바뀌어요.", "아침마다 들판에 화석 자국이 생겨요. 비 온 다음 날은 더 많아요."], { title: "게시판" });
      }
      case "tent":
        return this.say("텐트. 잠깐 쉬어 갈까요?", {
          choices: ["다음 날 아침까지 자기", "다음 때까지 쉬기", "그만두기"],
          onPick: (i) => (i === 0 ? this.sleep(true) : i === 1 ? this.sleep(false) : null),
        });
      case "appraise": {
        const rough = st.bag.filter((it) => it.t === "rough");
        const fr = st.bag.filter((it) => it.t === "frough");
        const give = st.bag.filter((it) => it.t === "min" && !st.donated[it.m] && (BY_ID[it.m].hall !== "fossil" || st.built.fossil));
        return this.menu([
          { label: "원석 감정하기", sub: `${rough.length}개`, disabled: !rough.length },
          { label: "화석 흙 털기", sub: `${fr.length}개`, disabled: !fr.length },
          { label: "기증하기", sub: `${give.length}개`, disabled: !give.length },
          { label: "그만두기" },
        ], {
          x: 90, y: 60, w: 150, title: "감정대",
          onPick: (i) => {
            if (i === 0) this.push(new AppraiseScene(this, rough.slice(), () => this.save()));
            else if (i === 1) this.brushQueue(fr.slice());
            else if (i === 2) {
              for (const it of give.slice()) this.donate(it);
              this.say(give.map((it) => `${BY_ID[it.m].name} — 진열장에 놓았어요.`).join("\n"));
            }
          },
        });
      }
      case "polish": {
        const raws = st.bag.filter((it) => it.t === "raw");
        if (!raws.length) return this.say("연마대. 깎아야 하는 보석 원석이 없어요.\n감정대에서 보석이 나오면 여기서 깎을 수 있어요.");
        const items = raws.map((it) => ({ label: itemName(it), sub: it.size === "L" ? "큰 것" : it.size === "M" ? "보통" : "작은 것" }));
        items.push({ label: "그만두기" });
        return this.menu(items, { x: 90, y: 56, w: 160, title: "연마대", onPick: (i) => i < raws.length && this.openCut(raws[i], () => this.save()) });
      }
      case "case": {
        const m = BY_ID[o.cid];
        if (!m) return;
        const d = st.donated[m.id];
        if (d) return this.push(new ViewScene(this, { t: "min", m: m.id, stars: d.stars }));
        return this.say(`빈 진열장\n이름표: ${m.hint}`);
      }
      case "stand": {
        const sk = SKELETONS.find((s) => s.id === o.sk);
        const have = sk.parts.filter((pt) => st.donated[`${sk.id}_${pt}`]);
        if (have.length === sk.parts.length) return this.say(`${sk.name} 뼈대. 조각을 모두 모아 완성했어요.\n${BY_ID[`${sk.id}_${sk.parts[0]}`].intro}`);
        const names = sk.parts.map((pt) => `${BY_ID[`${sk.id}_${pt}`].name.split(" ").pop()} ${st.donated[`${sk.id}_${pt}`] ? "있음" : "없음"}`).join("  ");
        return this.say([`${sk.name} 뼈대 받침대 (${have.length}/${sk.parts.length})\n${names}`, `이름표: ${BY_ID[`${sk.id}_${sk.parts[0]}`].hint}`]);
      }
      case "locker":
        return this.openLocker();
      case "storage":
        return this.push(new StorageScene(this));
      case "expand":
        return this.openExpand();
      case "repay":
        return this.openRepay();
    }
  }
  brushQueue(list) {
    const it = list.shift();
    if (!it) return this.save();
    this.push(new BrushScene(this, it, (ok) => {
      if (ok) this.brushQueue(list);
      else this.save();
    }));
  }
  openLocker() {
    const st = this.state, n = this.donatedCount();
    const items = LOCKER.map((l) => ({
      label: l.name,
      sub: st.claimed[l.id] ? "받음" : n >= l.at ? "받기!" : `기증 ${l.at}개`,
      disabled: !!st.claimed[l.id] || n < l.at,
    }));
    items.push({ label: "닫기" });
    this.menu(items, {
      x: 70, y: 40, w: 180, title: `보관함 · 기증 ${n}개`,
      onPick: (i) => {
        const l = LOCKER[i];
        if (!l) return;
        st.claimed[l.id] = true;
        if (l.id === "pick2") st.tools.pick = Math.max(st.tools.pick, 2);
        if (l.id === "pick3") st.tools.pick = 3;
        if (l.id === "brush2") st.tools.brush = 2;
        if (l.id === "bag2") st.bagSize = 24;
        sfx("complete");
        this.save();
        this.say([`${josa(l.name, "을", "를")} 받았어요!`, l.desc]);
      },
    });
  }
  openExpand() {
    const st = this.state, ex = EXPANSIONS[0];
    if (st.built[ex.id]) return this.say(`${ex.name}은 이미 지었어요.${st.debt > 0 ? ` 남은 빚: ${st.debt}코인 (상환함에서 갚아요)` : ""}\n다음 증축은 다음 시험판에서 열려요.`, { title: "증축 게시판" });
    if (st.pendingBuild) return this.say(`${ex.name} 공사 중이에요. 내일 아침에 완성돼요.`, { title: "증축 게시판" });
    return this.say([`${ex.name}을 지을까요?\n지으면 ${ex.cost}코인 빚이 생겨요.`, "빚은 기한도 이자도 없어요. 상환함에 천천히 넣으면 돼요.\n다 갚아야 다음 증축을 할 수 있어요."], {
      title: "증축 게시판",
      choices: ["짓기", "그만두기"],
      onPick: (i) => {
        if (i !== 0) return;
        st.pendingBuild = ex.id;
        st.debt += ex.cost;
        sfx("ok");
        this.save();
        this.say(`${ex.name} 공사를 시작했어요. 내일 아침에 완성돼요.`);
      },
    });
  }
  openRepay() {
    const st = this.state;
    if (st.debt <= 0) return this.say("갚을 빚이 없어요.", { title: "상환함" });
    const all = Math.min(st.coins, st.debt);
    const opts = [
      { label: `갚을 수 있는 만큼`, sub: `${all}`, amt: all },
      { label: "1000코인", amt: 1000 },
      { label: "100코인", amt: 100 },
    ].map((o) => ({ ...o, disabled: o.amt <= 0 || o.amt > st.coins }));
    opts.push({ label: "그만두기" });
    this.menu(opts, {
      x: 80, y: 50, w: 170, title: `상환함 · 남은 빚 ${st.debt}`,
      onPick: (i) => {
        const o = opts[i];
        if (!o.amt) return;
        const pay = Math.min(o.amt, st.debt);
        st.coins -= pay;
        st.debt -= pay;
        sfx("coin");
        this.save();
        if (st.debt <= 0) {
          sfx("complete");
          this.say("빚을 모두 갚았어요!");
        } else this.toast(`${pay}코인을 갚았어요. 남은 빚 ${st.debt}`);
      },
    });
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
    for (const f of this.fieldFx) f.fx.update(dt);
    this.fieldFx = this.fieldFx.filter((f) => !f.fx.done());

    const top = this.overlays[this.overlays.length - 1];
    if (top) {
      top.update(this, dt, input);
      this.overlays = this.overlays.filter((o) => !o.dead);
    } else this.updateField(dt, input);

    if (!this.modal) {
      const st = this.state;
      st.sec += dt;
      if (st.sec >= DAY_SECONDS) {
        const msgs = this.newDay(false);
        msgs.slice(0, 3).forEach((m) => this.toast(m));
      }
      const ph = phaseIndex(st.sec);
      if (ph !== this.lastPhase) {
        this.lastPhase = ph;
        this.toast(`${phaseName(st.sec)}이 되었어요.`);
        this.save();
      }
    }
    const out = this.world.outdoor;
    setAmbience(out && this.weather === "rain" ? 1 : 0, out ? 1 : 0, this.t);
    setMusicMode(!out ? "museum" : phaseIndex(this.state.sec) === 3 ? "night" : "field");
  }

  updateField(dt, input) {
    const p = this.player;
    p.swing = Math.max(0, p.swing - dt);
    if (this.doorCooldown > 0) this.doorCooldown -= dt;
    if (input.hit("bag")) return void this.push(new BagScene(this));
    if (input.hit("esc") || input.hit("menu")) return this.openMenu();

    const ax = input.axis();
    let vx = ax.x, vy = ax.y;
    if (vx && vy) (vx *= 0.7071), (vy *= 0.7071);
    const sp = (input.isHeld("cancel") || input.isHeld("run") ? RUN : SPEED) * dt;
    p.moving = !!(vx || vy) && p.swing <= 0;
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
    if (this.doorCooldown <= 0)
      for (const d of this.world.doors) {
        if (d.need && !this.state.built[d.need]) continue;
        if (p.x >= d.x && p.x < d.x + d.w && p.y >= d.y && p.y < d.y + d.h && input.isHeld(d.key)) return this.goThroughDoor(d);
      }

    this.target = this.findTarget();
    if (this.target && (input.hit("ok") || (input.pointer.released && this.tapNear(this.target)))) {
      input.eat("ok");
      this.interact(this.target);
    }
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
    this.menu([
      { label: "계속하기" },
      { label: st.settings.sound === false ? "소리 켜기" : "소리 끄기" },
      { label: "조작법" },
      { label: "처음부터 다시" },
    ], {
      x: 100, y: 46, w: 120, title: "메뉴",
      onPick: (i) => {
        if (i === 1) {
          st.settings.sound = st.settings.sound === false;
          setSound(st.settings.sound);
          this.save();
        } else if (i === 2) {
          this.say(["이동: 방향키 / WASD (휴대폰은 왼쪽 패드)\n달리기: X 또는 Shift를 누른 채 이동", "조사·고르기: Z 또는 Space\n취소: X   가방: Tab   메뉴: Esc", "마우스나 손가락으로 직접 눌러도 돼요."]);
        } else if (i === 3) {
          this.say("저장을 지우고 처음부터 다시 할까요?", { choices: ["다시 시작", "그만두기"], onPick: (k) => {
            if (k === 0) {
              wipe();
              location.reload();
            }
          } });
        }
      },
    });
  }

  draw() {
    const scr = this.screen, frame = scr.frame;
    const p = scr.begin();
    drawWorld(frame, p, this);
    for (const f of this.fieldFx) {
      f.fx.options.x = f.wx - Math.round(this.cam.x);
      f.fx.options.y = f.wy - Math.round(this.cam.y);
      f.fx.draw(frame);
    }
    const st = this.state;
    if (this.world.outdoor) {
      if (this.weather === "rain") this.rain.draw(frame);
      const [r, g, b] = tintOf(st.sec, this.weather);
      scr.tint(r, g, b);
      drawLights(frame, p, this, darkness(st.sec));
    } else {
      p.reset().place(0, 0);
      for (const [x, y] of this.world.lamps) p.glow(x - this.cam.x, y - this.cam.y + 8, 30, 0xff6fb0e0, 0.35);
      const hall = this.world.id === "museum" ? "mineral" : "fossil";
      if (st.flags[hall + "Done"]) {
        const br = 0.75 + 0.25 * Math.sin(this.t * 1.2);
        for (const o of this.world.objects) if (o.kind === "case" || o.kind === "stand") p.glow(o.x - this.cam.x, o.y - 18 - this.cam.y, o.kind === "stand" ? 36 : 20, 0xff9ad8ff, 0.3 * br);
      }
    }
    const covering = this.overlays.some((o) => o.covering && o.covering());
    if (!this.modal && this.target) drawPrompt(frame, this, this.labelOf(this.target));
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

export { textWidth, box, text, UI, clockOf, MINERALS, FOSSILS };
