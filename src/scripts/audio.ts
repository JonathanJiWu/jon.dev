/**
 * The cockpit's sounds: switch clicks (on by default) and an engine sound (off by
 * default), both synthesized with Web Audio, and music, off by default and downloaded only
 * when chosen. Every choice is remembered on this device. Browsers only allow sound after
 * the visitor interacts with the page, which a click always is.
 */

const KEY = { clicks: 'jw:clicks', engines: 'jw:engines', music: 'jw:music' };

function stored(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === 'on';
  } catch {
    return fallback;
  }
}

function store(key: string, on: boolean): void {
  try {
    localStorage.setItem(key, on ? 'on' : 'off');
  } catch {
    /* private mode: the choice lasts for this page only */
  }
}

export const sound = { clicks: stored(KEY.clicks, true), engines: stored(KEY.engines, false), music: stored(KEY.music, false) };

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** A switch or key: a short, bright tick. */
export function click(soft = false): void {
  if (!sound.clicks) return;
  const c = audio();
  if (!c) return;
  const len = Math.floor(c.sampleRate * 0.035);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 7;
  const src = c.createBufferSource();
  src.buffer = buf;
  const band = c.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = soft ? 2400 : 3400;
  band.Q.value = 1.4;
  const gain = c.createGain();
  gain.gain.value = soft ? 0.22 : 0.45;
  src.connect(band).connect(gain).connect(c.destination);
  src.start();
}

export function setClicks(on: boolean): void {
  sound.clicks = on;
  store(KEY.clicks, on);
}

// Engines: four turboprops heard from the flight deck. Filtered noise for the airflow and
// the turbines, plus the propellers' low beat, both rising with power.
let engine: { out: GainNode; noise: BiquadFilterNode; props: OscillatorNode[]; propGain: GainNode } | null = null;

function startEngines(): void {
  const c = audio();
  if (!c || engine) return;
  const out = c.createGain();
  out.gain.value = 0;
  out.connect(c.destination);
  // Brown noise, looped
  const len = c.sampleRate * 2;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.5;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const noise = c.createBiquadFilter();
  noise.type = 'lowpass';
  noise.frequency.value = 420;
  src.connect(noise).connect(out);
  src.start();
  const propGain = c.createGain();
  propGain.gain.value = 0.05;
  propGain.connect(out);
  const props = [68, 68.7, 136.2].map((f) => {
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    o.connect(lp).connect(propGain);
    o.start();
    return o;
  });
  out.gain.setTargetAtTime(0.22, c.currentTime, 0.8);
  engine = { out, noise, props, propGain };
}

function stopEngines(): void {
  if (!engine || !ctx) return;
  const e = engine;
  engine = null;
  e.out.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
  setTimeout(() => {
    e.props.forEach((o) => o.stop());
    e.out.disconnect();
  }, 1500);
}

export function setEngines(on: boolean): void {
  sound.engines = on;
  store(KEY.engines, on);
  if (on) startEngines();
  else stopEngines();
}

/** Follow the power levers (0 idle … 1 takeoff power); quieter outside the cockpit. */
export function updateEngines(power: number, inside: boolean): void {
  if (!engine || !ctx) return;
  const p = Math.max(0, Math.min(1, power));
  const t = ctx.currentTime;
  engine.noise.frequency.setTargetAtTime(320 + 520 * p, t, 0.5);
  engine.propGain.gain.setTargetAtTime(0.03 + 0.06 * p, t, 0.5);
  engine.out.gain.setTargetAtTime((inside ? 0.2 : 0.12) * (0.6 + 0.4 * p), t, 0.5);
}

// Music: one licensed track (see MUSIC), looped, faded in and out.
export const MUSIC = {
  title: 'Slow Burn',
  artist: 'Kevin MacLeod',
  source: 'https://incompetech.com',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  url: `${import.meta.env.BASE_URL.replace(/\/$/, '')}/audio/slow-burn.mp3`,
};
const MUSIC_VOLUME = 0.32;
let track: HTMLAudioElement | null = null;
let fade = 0;

function fadeTo(target: number, then?: () => void): void {
  clearInterval(fade);
  const el = track;
  if (!el) return;
  fade = window.setInterval(() => {
    const v = el.volume + Math.sign(target - el.volume) * 0.02;
    if (Math.abs(target - el.volume) <= 0.02) {
      el.volume = target;
      clearInterval(fade);
      then?.();
    } else {
      el.volume = Math.min(1, Math.max(0, v));
    }
  }, 40);
}

/** Turn the music on or off (and remember it). Returns false if the browser refused to play. */
export async function setMusic(on: boolean): Promise<boolean> {
  sound.music = on;
  store(KEY.music, on);
  if (!on) {
    fadeTo(0, () => track?.pause());
    return true;
  }
  if (!track) {
    track = new Audio(MUSIC.url);
    track.loop = true;
    track.preload = 'auto';
    track.volume = 0;
  }
  try {
    await track.play();
    fadeTo(MUSIC_VOLUME);
    return true;
  } catch {
    return false;
  }
}
