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
  };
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
