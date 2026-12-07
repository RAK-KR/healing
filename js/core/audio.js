// 소리: 전부 Web Audio로 합성합니다 (소리 파일 없음).
// 효과음 sfx(), 잔잔한 배경 음악, 비·파도 바람소리.

let ac = null, master = null, musicBus = null, sfxBus = null, ambBus = null;
let enabled = true;
let noiseBuf = null;

export function initAudio() {
  if (ac || typeof window === "undefined") return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain();
  master.gain.value = enabled ? 0.8 : 0;
  master.connect(ac.destination);
  musicBus = ac.createGain();
  musicBus.gain.value = 0.22;
  musicBus.connect(master);
  sfxBus = ac.createGain();
  sfxBus.gain.value = 0.5;
  sfxBus.connect(master);
  ambBus = ac.createGain();
  ambBus.gain.value = 0.5;
  ambBus.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  startAmbience();
}

export function setSound(on) {
  enabled = on;
  if (master) master.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.05);
}
export const soundOn = () => enabled;

function tone(freq, t0, dur, { type = "sine", vol = 0.3, attack = 0.005, bus = sfxBus, slide = 0 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  o.connect(g).connect(bus);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise(t0, dur, { vol = 0.3, freq = 1200, q = 1, type = "bandpass", bus = sfxBus, sweep = 0 } = {}) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf;
  f.type = type;
  f.frequency.setValueAtTime(freq, t0);
  if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t0 + dur);
  f.Q.value = q;
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  s.connect(f).connect(g).connect(bus);
  s.start(t0, Math.random());
  s.stop(t0 + dur + 0.05);
}

const N = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function sfx(name) {
  if (!ac || !enabled) return;
  const t = ac.currentTime + 0.005;
  switch (name) {
    case "cursor": tone(N(84), t, 0.05, { type: "square", vol: 0.05 }); break;
    case "ok": tone(N(79), t, 0.07, { type: "square", vol: 0.06 }); tone(N(86), t + 0.05, 0.09, { type: "square", vol: 0.05 }); break;
    case "cancel": tone(N(76), t, 0.07, { type: "square", vol: 0.05 }); tone(N(69), t + 0.05, 0.09, { type: "square", vol: 0.04 }); break;
    case "step": noise(t, 0.04, { vol: 0.04, freq: 700, q: 0.8 }); break;
    case "swing": noise(t, 0.12, { vol: 0.08, freq: 900, sweep: 2.2, q: 1.5 }); break;
    case "pick": tone(110, t, 0.18, { type: "triangle", vol: 0.35, slide: 0.5 }); noise(t, 0.12, { vol: 0.35, freq: 2200, q: 0.9 }); break;
    case "crack": noise(t, 0.35, { vol: 0.35, freq: 1800, sweep: 0.3, q: 0.7 }); tone(70, t, 0.3, { type: "sine", vol: 0.3, slide: 0.6 }); break;
    case "poof": noise(t, 0.3, { vol: 0.2, freq: 600, q: 0.6, type: "lowpass" }); break;
    case "pop": tone(N(76), t, 0.08, { type: "triangle", vol: 0.2, slide: 1.6 }); break;
    case "chime": [72, 76, 79, 84].forEach((m, i) => tone(N(m), t + i * 0.07, 0.6, { type: "triangle", vol: 0.12 })); break;
    case "rare": [72, 76, 79, 83, 86, 91].forEach((m, i) => tone(N(m), t + i * 0.08, 0.9, { type: "triangle", vol: 0.12 })); tone(N(60), t, 1.2, { vol: 0.12 }); break;
    case "coin": tone(N(88), t, 0.08, { type: "square", vol: 0.05 }); tone(N(93), t + 0.07, 0.18, { type: "square", vol: 0.05 }); break;
    case "door": noise(t, 0.4, { vol: 0.12, freq: 400, sweep: 2, q: 0.7 }); break;
    case "cut": noise(t, 0.18, { vol: 0.15, freq: 3200, q: 2, sweep: 0.7 }); tone(N(91), t, 0.15, { type: "sine", vol: 0.06 }); break;
    case "donate": [79, 84, 88, 91].forEach((m, i) => tone(N(m), t + i * 0.09, 0.8, { type: "sine", vol: 0.12 })); break;
    case "complete": [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => tone(N(m), t + i * 0.12, 1.4, { type: "triangle", vol: 0.1 })); break;
    case "bump": tone(90, t, 0.06, { type: "sine", vol: 0.12 }); break;
  }
}

// ---- 배경 음악: 부드러운 화음 위로 오음계 음이 드문드문 떨어짐 ----
const CHORDS = [[48, 55, 64, 71], [45, 52, 60, 67], [41, 48, 57, 64], [43, 50, 59, 66]];
const SCALE = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81];
let mtimer = null, mbar = 0, layers = 1, musicMode = "field";

export function setMusicLayers(n) {
  layers = n;
}
export function setMusicMode(m) {
  musicMode = m;
}

export function startMusic() {
  if (!ac || mtimer) return;
  let next = ac.currentTime + 0.2;
  mtimer = setInterval(() => {
    if (!ac) return;
    while (next < ac.currentTime + 1.0) {
      playBar(next);
      next += 4.8;
    }
  }, 300);
}

function playBar(t0) {
  const ch = CHORDS[mbar % CHORDS.length];
  mbar++;
  const night = musicMode === "night";
  for (const m of ch) tone(N(m - (night ? 12 : 0) + (m === ch[0] ? 0 : 0)), t0, 4.6, { type: "sine", vol: 0.05, attack: 1.2, bus: musicBus });
  const notes = musicMode === "museum" ? 6 : night ? 3 : 5;
  for (let i = 0; i < notes; i++) {
    if (Math.random() < 0.3) continue;
    const m = SCALE[Math.floor(Math.random() * SCALE.length)];
    tone(N(m), t0 + i * (4.8 / notes) + Math.random() * 0.1, 1.6, { type: "triangle", vol: 0.05, bus: musicBus });
  }
  // 전시관을 채우면 늘어나는 악기: 맑은 종소리
  if (layers >= 2) for (let i = 0; i < 2; i++) tone(N(ch[2] + 24), t0 + 1.2 + i * 2.4, 2.2, { type: "sine", vol: 0.035, bus: musicBus });
}

// ---- 비·파도 소리 ----
let rainGain = null, waveGain = null;
function startAmbience() {
  const loop = (freq, type) => {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf;
    s.loop = true;
    f.type = type;
    f.frequency.value = freq;
    g.gain.value = 0;
    s.connect(f).connect(g).connect(ambBus);
    s.start();
    return g;
  };
  rainGain = loop(2600, "highpass");
  waveGain = loop(500, "lowpass");
}

/** 매 프레임: rain 0..1, wave 0..1 (바깥이면 파도 소리). */
export function setAmbience(rain, wave, t) {
  if (!ac || !rainGain) return;
  rainGain.gain.setTargetAtTime(rain * 0.09, ac.currentTime, 0.4);
  const swell = 0.5 + 0.5 * Math.sin(t * 0.7);
  waveGain.gain.setTargetAtTime(wave * (0.04 + 0.05 * swell), ac.currentTime, 0.4);
}
