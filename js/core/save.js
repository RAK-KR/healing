// 저장: 브라우저 localStorage 한 칸.
const KEY = "healing.save.v1";

export function newState() {
  return {
    version: 1,
    seed: (Math.random() * 1e9) | 0,
    day: 1,
    sec: 0,
    map: "island",
    px: 0,
    py: 0,
    dir: "up",
    coins: 0,
    bag: [],
    sell: [],
    donated: {},
    rocks: {},
    lastRockDay: 0,
    flags: {},
    settings: { sound: true },
    tools: { pick: 1, brush: 1 },
    claimed: {},
    bagSize: 18,
    storage: [],
    debt: 0,
    built: {},
    pendingBuild: null,
    marks: { day: 0, list: [] },
    strata: {},
  };
}

/** 예전 저장에 없는 칸을 채움 (시험판 1 → 2) */
export function migrate(st) {
  const d = newState();
  for (const k of Object.keys(d)) if (st[k] === undefined) st[k] = d[k];
  for (const it of st.bag.concat(st.sell, st.storage)) {
    if (it.t === "rough" && (it.size === true || it.size === false)) it.size = it.size ? "L" : "S";
  }
  for (const i in st.rocks) {
    const r = st.rocks[i];
    if (r.hp == null) r.hp = undefined;
  }
  return st;
}

export function load() {
  try {
    const s = localStorage.getItem(KEY);
    if (!s) return null;
    const st = JSON.parse(s);
    return st && st.version === 1 ? st : null;
  } catch (e) {
    return null;
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    return false;
  }
}

export function wipe() {
  try {
    localStorage.removeItem(KEY);
  } catch (e) {}
}
