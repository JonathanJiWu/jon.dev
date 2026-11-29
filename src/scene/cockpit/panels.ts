import { CanvasTexture, SRGBColorSpace } from 'three';
import type { FlightData } from '../../sim/flightData';
import { C, Display, FONT } from './displays';

/**
 * The C-130J flight deck's panel faces, after the flight manual's figures (main
 * instrument panel, Figure 1-2; center console, 1-3; overhead, 1-4; flight controls,
 * 2-40): matte black plates with Dzus fasteners, and legends, switch markings and
 * gauge scales lit green from behind, as on night-vision-compatible panels. Nothing else
 * on the flight deck gives off light.
 *
 * Static faces are painted once into textures; the few that move (standby instruments,
 * trim and flap gauges, gear lights, the mode annunciators and the switches that run the
 * site) are small Displays redrawn when their state changes.
 */

export const LEGEND = '#3dff73';
const LEGEND_DIM = '#2a9e4f';
const PLATE = '#0b0d0c';
const SANS = '"B612", "Arial Narrow", system-ui, sans-serif';

/** Shared switches the glareshield panels show and the page toggles. */
export interface Toggles {
  clicks: boolean;
  engines: boolean;
  music: boolean;
  paused: boolean;
  engineering: boolean;
  view: string;
  rate: number;
  hold: boolean;
}

// ---------------------------------------------------------------------------
// Drawing helpers (canvas units: 1 px = 0.5 mm unless a painter says otherwise)

type G = CanvasRenderingContext2D;

/** Paint grain into a plate, so black reads as worn paint rather than flat colour. */
export function grain(g: G, x: number, y: number, w: number, h: number, seed = 1, amount = 0.05): void {
  let s = seed * 9973 + 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const n = Math.round((w * h) / 90);
  for (let i = 0; i < n; i++) {
    const v = rnd();
    g.fillStyle = v < 0.5 ? `rgba(0,0,0,${amount * 2})` : `rgba(120,140,128,${amount})`;
    g.fillRect(x + rnd() * w, y + rnd() * h, 1 + rnd() * 1.5, 1 + rnd() * 1.5);
  }
}

export function text(g: G, s: string, x: number, y: number, size: number, color = LEGEND, align: CanvasTextAlign = 'center', weight = 700, font = SANS): void {
  g.fillStyle = color;
  g.font = `${weight} ${size}px ${font}`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(s, x, y);
}

/** A quarter-turn fastener: a dark disc with a lighter rim and a slot. */
export function fastener(g: G, x: number, y: number, r = 5): void {
  g.fillStyle = '#050605';
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#272c29';
  g.lineWidth = 1.2;
  g.stroke();
  g.strokeStyle = '#1b1f1c';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(x - r * 0.7, y - r * 0.2);
  g.lineTo(x + r * 0.7, y + r * 0.2);
  g.stroke();
}

/** A panel plate: grained black, a faint edge, fasteners in the corners, an optional title. */
export function plate(g: G, x: number, y: number, w: number, h: number, title?: string, seed = 1): void {
  g.fillStyle = PLATE;
  g.fillRect(x, y, w, h);
  grain(g, x, y, w, h, seed);
  g.strokeStyle = '#1e2420';
  g.lineWidth = 1.5;
  g.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
  const r = Math.min(5, Math.min(w, h) / 10);
  if (w > 30 && h > 30) {
    fastener(g, x + 8, y + 8, r);
    fastener(g, x + w - 8, y + 8, r);
    fastener(g, x + 8, y + h - 8, r);
    fastener(g, x + w - 8, y + h - 8, r);
  }
  if (title) text(g, title, x + w / 2, y + 11, Math.min(11, w / Math.max(title.length, 6)), LEGEND, 'center', 700);
}

/** A toggle switch seen from the front: a round bushing, the bat, a legend under it. */
export function toggle(g: G, x: number, y: number, label?: string, up = true, size = 1): void {
  g.fillStyle = '#060707';
  g.beginPath();
  g.arc(x, y, 6 * size, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#2b322e';
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = '#4b544e';
  g.fillRect(x - 1.8 * size, y + (up ? -11 : 1) * size, 3.6 * size, 10 * size);
  if (label) text(g, label, x, y + 15 * size, 7 * size, LEGEND, 'center', 700);
}

/** A rotary knob with a pointer, and its scale marks. */
export function knob(g: G, x: number, y: number, r: number, label?: string, angle = -0.6, marks = 0): void {
  if (marks) {
    g.strokeStyle = LEGEND_DIM;
    g.lineWidth = 1.2;
    for (let k = 0; k < marks; k++) {
      const a = -2.2 + (4.4 * k) / Math.max(marks - 1, 1);
      g.beginPath();
      g.moveTo(x + Math.sin(a) * (r + 3), y - Math.cos(a) * (r + 3));
      g.lineTo(x + Math.sin(a) * (r + 7), y - Math.cos(a) * (r + 7));
      g.stroke();
    }
  }
  const grad = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  grad.addColorStop(0, '#2a2f2c');
  grad.addColorStop(1, '#0a0b0b');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = LEGEND;
  g.lineWidth = Math.max(1.5, r / 6);
  g.beginPath();
  g.moveTo(x + Math.sin(angle) * r * 0.25, y - Math.cos(angle) * r * 0.25);
  g.lineTo(x + Math.sin(angle) * r * 0.9, y - Math.cos(angle) * r * 0.9);
  g.stroke();
  if (label) text(g, label, x, y + r + 12, 8, LEGEND, 'center', 700);
}

/** A square push-button annunciator: dark, or lit with its legend. */
export function pushButton(g: G, x: number, y: number, w: number, h: number, l1: string, l2: string, lit: boolean, color = LEGEND): void {
  g.fillStyle = '#050605';
  g.fillRect(x - 2, y - 2, w + 4, h + 4);
  g.fillStyle = lit ? 'rgba(61,255,115,0.12)' : '#101311';
  g.fillRect(x, y, w, h);
  g.strokeStyle = lit ? color : '#28302b';
  g.lineWidth = 1.5;
  g.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
  const ink = lit ? color : '#2f5c3e';
  text(g, l1, x + w / 2, y + h * (l2 ? 0.36 : 0.52), Math.min(h * 0.27, (w * 1.6) / Math.max(l1.length, 4)), ink, 'center', 700);
  if (l2) text(g, l2, x + w / 2, y + h * 0.72, Math.min(h * 0.22, (w * 1.5) / Math.max(l2.length, 4)), ink, 'center', 700);
}

/** A grid of circuit breakers: collared buttons in rows. */
export function breakers(g: G, x: number, y: number, cols: number, rows: number, pitch: number, labels = false): void {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = x + c * pitch;
      const cy = y + r * pitch;
      g.fillStyle = '#121513';
      g.beginPath();
      g.arc(cx, cy, pitch * 0.32, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#2c332e';
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = '#070808';
      g.beginPath();
      g.arc(cx, cy, pitch * 0.18, 0, Math.PI * 2);
      g.fill();
      if (labels && pitch > 12) {
        g.fillStyle = LEGEND_DIM;
        g.fillRect(cx - pitch * 0.25, cy - pitch * 0.48, pitch * 0.5, 1.2);
      }
    }
  }
}

/** A round gauge: bezel, scale and labels, and a needle at `value` (0..1 of the sweep). */
export function gauge(g: G, cx: number, cy: number, r: number, opt: { from: number; to: number; ticks: number; labels?: string[]; title?: string; value: number }): void {
  g.fillStyle = '#060707';
  g.beginPath();
  g.arc(cx, cy, r + 4, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#2a302c';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#020403';
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = LEGEND;
  g.lineWidth = 1.4;
  for (let k = 0; k <= opt.ticks; k++) {
    const a = opt.from + ((opt.to - opt.from) * k) / opt.ticks;
    const long = opt.labels && k % Math.max(1, Math.round(opt.ticks / (opt.labels.length - 1))) === 0;
    g.beginPath();
    g.moveTo(cx + Math.sin(a) * r * (long ? 0.78 : 0.86), cy - Math.cos(a) * r * (long ? 0.78 : 0.86));
    g.lineTo(cx + Math.sin(a) * r * 0.95, cy - Math.cos(a) * r * 0.95);
    g.stroke();
  }
  opt.labels?.forEach((l, i) => {
    const a = opt.from + ((opt.to - opt.from) * i) / (opt.labels!.length - 1);
    text(g, l, cx + Math.sin(a) * r * 0.6, cy - Math.cos(a) * r * 0.6, Math.max(7, r * 0.17), LEGEND, 'center', 700);
  });
  if (opt.title) text(g, opt.title, cx, cy + r * 0.38, Math.max(6, r * 0.15), LEGEND_DIM, 'center', 700);
  const a = opt.from + (opt.to - opt.from) * Math.min(1, Math.max(0, opt.value));
  g.strokeStyle = C.white;
  g.lineWidth = Math.max(2, r * 0.07);
  g.beginPath();
  g.moveTo(cx - Math.sin(a) * r * 0.15, cy + Math.cos(a) * r * 0.15);
  g.lineTo(cx + Math.sin(a) * r * 0.82, cy - Math.cos(a) * r * 0.82);
  g.stroke();
  g.fillStyle = '#1a1f1c';
  g.beginPath();
  g.arc(cx, cy, r * 0.09, 0, Math.PI * 2);
  g.fill();
}

/** A lamp grid: small rectangular annunciators with two-letter legends. */
function lamps(g: G, x: number, y: number, w: number, h: number, labels: string[], cols: number, lit: (i: number) => string | null): void {
  const rows = Math.ceil(labels.length / cols);
  const cw = w / cols;
  const ch = h / rows;
  labels.forEach((l, i) => {
    const cx = x + (i % cols) * cw;
    const cy = y + Math.floor(i / cols) * ch;
    const on = lit(i);
    g.fillStyle = '#050605';
    g.fillRect(cx + 2, cy + 2, cw - 4, ch - 4);
    g.fillStyle = on ? (on === 'amber' ? 'rgba(255,176,32,0.16)' : 'rgba(61,255,115,0.14)') : '#0e110f';
    g.fillRect(cx + 3.5, cy + 3.5, cw - 7, ch - 7);
    text(g, l, cx + cw / 2, cy + ch / 2 + 0.5, Math.min(ch * 0.36, (cw * 1.5) / Math.max(l.length, 3)), on ? (on === 'amber' ? C.amber : LEGEND) : '#26442f', 'center', 700);
  });
}

function canvasTexture(w: number, h: number, paint: (g: G) => void): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  paint(g);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------------------
// Static faces

/** The comm/nav/electronic circuit breaker panel between the AMUs (Fig. 1-2, item 4). */
export function breakerPanelTexture(): CanvasTexture {
  return canvasTexture(408, 186, (g) => {
    plate(g, 0, 0, 408, 186, undefined, 4);
    g.fillStyle = '#020403';
    g.fillRect(24, 26, 170, 112);
    g.strokeStyle = '#26302a';
    g.strokeRect(24.5, 26.5, 169, 111);
    text(g, 'COM 1  121.50', 34, 50, 13, LEGEND_DIM, 'left', 400, FONT);
    text(g, 'NAV 1  108.30', 34, 74, 13, LEGEND_DIM, 'left', 400, FONT);
    text(g, 'IFF   1200  ALT', 34, 98, 13, LEGEND_DIM, 'left', 400, FONT);
    text(g, 'SIMULATED', 34, 122, 11, '#1f6b39', 'left', 700, FONT);
    breakers(g, 222, 34, 5, 4, 34, true);
    text(g, 'COMM / NAV / ELECT CB', 300, 166, 10);
  });
}

/** Flight manual Figure 1-2, item 9: a chart holder with a card clipped to it. */
export function chartTexture(lines: string[], title: string): CanvasTexture {
  return canvasTexture(256, 340, (g) => {
    plate(g, 0, 0, 256, 340, undefined, 9);
    g.fillStyle = '#121811';
    g.fillRect(18, 36, 220, 290);
    grain(g, 18, 36, 220, 290, 3, 0.04);
    g.fillStyle = '#0a0c0b';
    g.fillRect(96, 22, 64, 26);
    g.strokeStyle = '#2c342f';
    g.strokeRect(96.5, 22.5, 63, 25);
    text(g, title, 128, 70, 15, LEGEND, 'center', 700);
    g.fillStyle = LEGEND_DIM;
    g.fillRect(34, 84, 188, 1);
    lines.forEach((l, i) => text(g, l, 34, 106 + i * 24, 11.5, i % 2 ? '#2fae5c' : LEGEND, 'left', 700));
  });
}

/** The hydraulic control panel (Fig. 1-2, item 8). */
export function hydraulicTexture(): CanvasTexture {
  return canvasTexture(414, 308, (g) => {
    plate(g, 0, 0, 414, 308, 'HYDRAULIC', 8);
    text(g, 'BRAKES', 56, 46, 10);
    knob(g, 56, 82, 16, 'NORM / EMER', -0.8, 3);
    text(g, 'ENGINE PUMPS', 250, 46, 10);
    for (let i = 0; i < 4; i++) toggle(g, 178 + i * 48, 86, String(i + 1), true);
    text(g, 'BOOST', 360, 132, 9);
    toggle(g, 336, 162, 'UTIL', true);
    toggle(g, 384, 162, 'BOOST', true);
    text(g, 'AUX PUMP', 64, 142, 9);
    g.fillStyle = '#020403';
    g.fillRect(28, 156, 72, 30);
    g.strokeStyle = '#26302a';
    g.strokeRect(28.5, 156.5, 71, 29);
    text(g, '3000', 64, 171, 14, LEGEND, 'center', 400, FONT);
    toggle(g, 140, 172, 'AUX', false);
    text(g, 'SUCTION BOOST', 250, 216, 9);
    pushButton(g, 196, 232, 46, 38, 'UTIL', 'ON', false);
    pushButton(g, 258, 232, 46, 38, 'BOOST', 'ON', false);
    text(g, 'AIR POLICY', 64, 216, 9);
    toggle(g, 64, 250, 'OFF', false);
  });
}

/** The overhead control panel (Fig. 1-4): 19 panels, painted at 1 px per mm. */
export function overheadTexture(): CanvasTexture {
  const W = 860;
  const H = 760;
  return canvasTexture(W, H, (g) => {
    g.fillStyle = '#080a09';
    g.fillRect(0, 0, W, H);
    grain(g, 0, 0, W, H, 21);
    // Top row: power distribution, oxygen regulator, hatch, bus adapter
    plate(g, 20, 20, 150, 140, 'PANEL POWER', 31);
    breakers(g, 50, 70, 4, 2, 28);
    plate(g, 175, 20, 150, 140, 'OXYGEN REGULATOR', 32);
    gauge(g, 280, 90, 28, { from: -2.3, to: 2.3, ticks: 10, labels: ['0', '', '', '', '', '500'], value: 0.72 });
    toggle(g, 210, 82, 'SUPPLY');
    toggle(g, 210, 126, 'EMER', false);
    plate(g, 330, 20, 200, 140, undefined, 33);
    g.strokeStyle = '#1f2522';
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(355, 34, 150, 112, 18);
    g.stroke();
    plate(g, 535, 20, 150, 140, 'BUS ADAPTER', 34);
    breakers(g, 565, 70, 4, 2, 28);
    plate(g, 690, 20, 150, 140, 'PANEL POWER', 35);
    breakers(g, 720, 70, 4, 2, 28);
    // Reading lights and ICS headset units at the sides
    for (const x of [20, 690]) {
      plate(g, x, 170, 150, 70, 'ICS HEADSET', 36);
      knob(g, x + 75, 210, 9);
      plate(g, x, 250, 150, 150, 'READING LT', 37);
      g.fillStyle = '#020403';
      g.beginPath();
      g.arc(x + 75, 325, 34, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#2a302c';
      g.stroke();
      knob(g, x + 125, 280, 8, 'OFF');
    }
    // Control boost, oil cooler flaps
    plate(g, 330, 170, 200, 80, 'CONTROL BOOST', 38);
    ['ELEV', 'RUD', 'AIL'].forEach((l, i) => {
      pushButton(g, 346 + i * 62, 190, 24, 42, 'BST', '', true);
      pushButton(g, 374 + i * 62, 190, 24, 42, 'UTL', '', true);
      text(g, l, 372 + i * 62, 242, 8);
    });
    plate(g, 330, 255, 200, 50, 'OIL COOLER FLAPS', 39);
    for (let i = 0; i < 4; i++) toggle(g, 372 + i * 38, 284, String(i + 1), true, 0.8);
    plate(g, 535, 170, 150, 135, undefined, 40);
    for (let i = 0; i < 3; i++) gauge(g, 572 + i * 38, 222, 16, { from: -2, to: 2, ticks: 8, value: 0.4 + i * 0.1 });
    // Electrical, bleed air, ice protection, pressurization
    plate(g, 330, 310, 200, 120, 'ELECTRICAL', 41);
    ['GEN 1', 'GEN 2', 'GEN 3', 'GEN 4'].forEach((l, i) => pushButton(g, 344 + i * 46, 330, 38, 32, l, 'OFF', false));
    knob(g, 380, 396, 13, 'APU GEN', -0.4, 3);
    breakers(g, 430, 388, 3, 1, 28);
    toggle(g, 512, 396, 'STBY', true, 0.8);
    plate(g, 175, 310, 150, 120, 'ICE PROTECTION', 42);
    ['PROP', 'ENG', 'WING', 'EMP', 'PITOT', 'AOA'].forEach((l, i) => toggle(g, 200 + (i % 3) * 50, 350 + Math.floor(i / 3) * 44, l, true, 0.85));
    plate(g, 330, 435, 200, 100, 'BLEED AIR', 43);
    ['APU', '1', '2', '3', '4', 'X-FEED'].forEach((l, i) => toggle(g, 354 + i * 31, 480, l, i !== 5, 0.75));
    text(g, 'BLEED AIR PRESS', 430, 518, 8, LEGEND_DIM);
    plate(g, 535, 310, 150, 225, 'PRESSURIZATION', 44);
    g.fillStyle = '#020403';
    g.fillRect(550, 330, 120, 40);
    text(g, 'CAB ALT  2340', 610, 350, 11, LEGEND, 'center', 400, FONT);
    knob(g, 610, 420, 20, 'AUTO RATE', 0.4, 7);
    toggle(g, 562, 488, 'MAN', false);
    toggle(g, 658, 488, 'DUMP', false);
    // Fuel management: the wide panel across the middle
    plate(g, 20, 540, 820, 110, 'FUEL MANAGEMENT', 45);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = '#020403';
      g.fillRect(50 + i * 132, 568, 76, 26);
      text(g, ['1 MAIN', '2 MAIN', 'L EXT', 'R EXT', '3 MAIN', '4 MAIN'][i]!, 88 + i * 132, 604, 8);
      text(g, String([4310, 4290, 3720, 3730, 4300, 4320][i]), 88 + i * 132, 581, 12, LEGEND, 'center', 400, FONT);
      toggle(g, 140 + i * 132, 586, 'PUMP', true, 0.75);
    }
    text(g, 'CROSS SHIP MANIFOLD', 430, 630, 9, LEGEND_DIM);
    // Bottom row: exterior lighting, propeller/FADEC, engine start/fire, APU/fire, ELT/wiper, air conditioning, HUD panels
    plate(g, 20, 655, 110, 95, 'EXT LIGHTING', 46);
    toggle(g, 48, 690, 'NAV', true, 0.75);
    toggle(g, 88, 690, 'STROBE', true, 0.75);
    knob(g, 104, 726, 8);
    plate(g, 135, 655, 120, 95, 'PROP / FADEC', 47);
    for (let i = 0; i < 4; i++) toggle(g, 158 + i * 25, 690, String(i + 1), true, 0.7);
    text(g, 'PROP SYNC', 195, 730, 8, LEGEND_DIM);
    plate(g, 260, 655, 330, 95, 'ENGINE START / FIRE', 48);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = '#1a0806';
      g.fillRect(278 + i * 78, 670, 56, 30);
      g.strokeStyle = '#5a1d16';
      g.lineWidth = 1.5;
      g.strokeRect(278.5 + i * 78, 670.5, 55, 29);
      text(g, String(i + 1), 306 + i * 78, 685, 14, '#7a2a20');
      knob(g, 306 + i * 78, 726, 9);
    }
    plate(g, 595, 655, 100, 95, 'APU / FIRE', 49);
    g.fillStyle = '#1a0806';
    g.fillRect(612, 672, 66, 24);
    text(g, 'APU', 645, 684, 12, '#7a2a20');
    knob(g, 645, 724, 9, undefined, -0.4);
    plate(g, 700, 655, 140, 95, 'ELT / WIPER', 50);
    knob(g, 740, 704, 11, 'ELT', -0.2);
    knob(g, 800, 704, 11, 'WIPERS', 0.5, 5);
    // Air conditioning and the HUD control panels at the sides
    plate(g, 690, 410, 150, 125, 'AIR COND', 51);
    toggle(g, 726, 450, 'FLT STA', true, 0.8);
    toggle(g, 804, 450, 'CARGO', true, 0.8);
    knob(g, 726, 500, 11, 'TEMP', 0.2, 5);
    knob(g, 804, 500, 11, 'TEMP', -0.3, 5);
    for (const [x, l] of [[20, 'PILOT HUD'], [175, 'COPILOT HUD']] as const) {
      plate(g, x, 440, 150, 95, l, 52);
      ['MAN', 'DCLT', 'STBY', 'MODE'].forEach((b, i) => pushButton(g, x + 14 + i * 33, 462, 28, 26, b, '', i === 0));
      knob(g, x + 75, 514, 9, 'BRT', 0.6);
    }
    plate(g, 20, 405, 150, 30, undefined, 53);
    plate(g, 175, 405, 150, 30, undefined, 54);
  });
}

/** The center console's forward section (Fig. 1-3, top): lighting, radar, ICS panels. */
export function consoleForwardTexture(): CanvasTexture {
  return canvasTexture(480, 470, (g) => {
    g.fillStyle = '#080a09';
    g.fillRect(0, 0, 480, 470);
    plate(g, 0, 0, 140, 90, 'PILOT LIGHTING', 61);
    ['DSPLY', 'PANEL', 'FLOOD', 'CKT BKR'].forEach((l, i) => knob(g, 22 + i * 32, 52, 9, l, -0.3 + i * 0.3));
    plate(g, 140, 0, 200, 140, 'RADAR', 62);
    ['MAP', 'WX', 'WS', 'BCN', 'GMTI', 'SKE'].forEach((l, i) => pushButton(g, 196 + (i % 3) * 44, 24 + Math.floor(i / 3) * 34, 38, 28, l, '', i === 0));
    pushButton(g, 152, 24, 36, 28, 'POWER', '', true);
    pushButton(g, 152, 60, 36, 28, 'TEST', '', false);
    knob(g, 176, 112, 11, 'INTENSITY', 0.4);
    ['GAIN', 'TILT'].forEach((l, i) => knob(g, 246 + i * 54, 112, 11, l, -0.5 + i));
    plate(g, 340, 0, 140, 90, 'COPILOT LIGHTING', 63);
    ['DSPLY', 'PANEL', 'FLOOD', 'CKT BKR'].forEach((l, i) => knob(g, 362 + i * 32, 52, 9, l, 0.3 - i * 0.2));
    for (const x of [0, 340]) {
      plate(g, x, 90, 140, 120, 'ICS CONTROL', 64);
      for (let i = 0; i < 6; i++) knob(g, x + 18 + (i % 6) * 21, 124, 7, undefined, -0.3 + i * 0.12);
      for (let i = 0; i < 6; i++) knob(g, x + 18 + (i % 6) * 21, 156, 7, undefined, 0.3 - i * 0.1);
      knob(g, x + 40, 190, 10, 'MODE', 0.8);
      toggle(g, x + 100, 188, 'HOT MIC', true, 0.8);
    }
    plate(g, 140, 140, 200, 70, undefined, 65);
    text(g, 'THROTTLE QUADRANT', 240, 160, 10, LEGEND_DIM);
    text(g, 'TAKEOFF · MAX CONT · FLT IDLE · GND IDLE', 240, 186, 8, LEGEND_DIM);
    // Behind the CNI-MUs and the quadrant (their screens and levers are separate objects)
    plate(g, 0, 210, 140, 200, undefined, 66);
    plate(g, 340, 210, 140, 200, undefined, 67);
    plate(g, 140, 210, 200, 260, undefined, 68);
    ['TAKE OFF', 'MAX CONT', 'FLT IDLE', 'GND IDLE', 'MAX REV'].forEach((l, i) => text(g, l, 318, 240 + i * 42, 8, LEGEND_DIM, 'right'));
    ['LOW', 'LOW', 'LOW', 'LOW'].forEach((l, i) => pushButton(g, 160 + i * 42, 430, 32, 24, l, '', false));
    text(g, 'LOW SPD GND IDLE', 240, 462, 8, LEGEND_DIM);
    for (const x of [0, 340]) {
      plate(g, x, 410, 140, 60, undefined, 69);
      knob(g, x + 34, 440, 14, 'HEADING', -0.5);
      knob(g, x + 106, 440, 14, 'COURSE', 0.4);
    }
  });
}

/** The center console's aft section (Fig. 1-3, bottom; Fig. 2-40 F and G). */
export function consoleAftTexture(): CanvasTexture {
  return canvasTexture(480, 640, (g) => {
    g.fillStyle = '#080a09';
    g.fillRect(0, 0, 480, 640);
    plate(g, 0, 0, 140, 64, 'AFCS', 71);
    pushButton(g, 14, 22, 52, 30, 'PILOT', 'AP', true);
    pushButton(g, 74, 22, 52, 30, 'COPLT', 'AP', false);
    plate(g, 0, 64, 160, 190, 'REFUEL CONTROL', 72);
    pushButton(g, 18, 90, 56, 34, 'PODS', 'ON', false);
    pushButton(g, 86, 90, 56, 34, 'FUS TANK', '', false);
    knob(g, 80, 170, 20, 'MODE', 0.6, 5);
    breakers(g, 24, 226, 5, 1, 28);
    plate(g, 0, 254, 160, 130, 'DEFENSIVE SYSTEMS', 73);
    ['MWS', 'RWR', 'CMDS'].forEach((l, i) => toggle(g, 30 + i * 50, 300, l, i !== 2, 0.9));
    ['STBY', 'MAN', 'AUTO'].forEach((l, i) => pushButton(g, 14 + i * 46, 334, 40, 32, l, '', i === 2));
    plate(g, 0, 384, 160, 140, 'POD EMERGENCY', 74);
    for (const x of [34, 112]) {
      g.fillStyle = '#1a0806';
      g.fillRect(x - 22, 414, 44, 66);
      g.strokeStyle = '#5a1d16';
      g.strokeRect(x - 21.5, 414.5, 43, 65);
      text(g, 'CUT', x, 432, 9, '#7a2a20');
      text(g, 'NORM', x, 466, 9, '#3a6b47');
    }
    text(g, 'HOSE GUILLOTINE', 80, 504, 8, LEGEND_DIM);
    plate(g, 0, 524, 160, 116, 'HEADSET', 75);
    knob(g, 80, 584, 14);
    // Centre column: trim, then the flap quadrant
    plate(g, 160, 0, 120, 210, 'TRIM', 76);
    text(g, 'ELEV TAB', 220, 34, 8);
    toggle(g, 220, 62, 'NORM', true, 0.9);
    g.strokeStyle = '#2a302c';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(220, 92);
    g.lineTo(258, 128);
    g.lineTo(220, 164);
    g.lineTo(182, 128);
    g.closePath();
    g.stroke();
    knob(g, 220, 128, 12);
    text(g, 'NOSE', 186, 98, 7);
    text(g, 'NOSE', 254, 98, 7);
    text(g, 'RUDDER', 220, 196, 8);
    plate(g, 160, 210, 120, 330, 'FLAPS', 77);
    g.fillStyle = '#030404';
    g.fillRect(212, 236, 16, 250);
    ['UP', '40', '50', '60', '70', '80', '90', 'DN'].forEach((l, i) => text(g, l, 246, 244 + i * 34, 9, LEGEND, 'left'));
    text(g, 'TAKEOFF', 194, 304, 7, LEGEND_DIM);
    text(g, 'LANDING', 194, 482, 7, LEGEND_DIM);
    knob(g, 220, 512, 10, 'INCR FRICT');
    plate(g, 160, 540, 120, 100, undefined, 78);
    // Right column: cursor control, aerial delivery, TACAN, SATCOM, ICS monitor
    plate(g, 280, 0, 200, 150, 'CURSOR CONTROL', 79);
    knob(g, 316, 60, 12, 'DISPLAY', 0.2, 5);
    pushButton(g, 352, 40, 40, 30, 'CNI MU', '', false);
    pushButton(g, 352, 80, 40, 30, 'TILT', '', false);
    g.fillStyle = '#111412';
    g.beginPath();
    g.roundRect(410, 26, 54, 110, 22);
    g.fill();
    g.strokeStyle = '#2a302c';
    g.stroke();
    plate(g, 280, 150, 200, 120, 'AERIAL DELIVERY', 80);
    ['RAMP / DOOR', 'CAUTION', 'JUMP', 'CHUTE REL'].forEach((l, i) => pushButton(g, 292 + (i % 2) * 92, 172 + Math.floor(i / 2) * 44, 84, 36, l, '', false));
    plate(g, 280, 270, 200, 110, 'ARN-139 TACAN', 81);
    g.fillStyle = '#020403';
    g.fillRect(320, 296, 120, 30);
    text(g, '126Y   T/R', 380, 311, 13, LEGEND, 'center', 400, FONT);
    knob(g, 316, 354, 11, 'MODE', 0.3, 5);
    knob(g, 444, 354, 11, 'CHAN', -0.2);
    plate(g, 280, 380, 200, 140, 'ARC-210 SATCOM', 82);
    g.fillStyle = '#020403';
    g.fillRect(304, 404, 152, 56);
    text(g, '243.000  SATCOM', 380, 432, 12, LEGEND, 'center', 400, FONT);
    ['MODE', 'PRESET', 'VOL'].forEach((l, i) => knob(g, 314 + i * 66, 488, 11, l, -0.4 + i * 0.4));
    plate(g, 280, 520, 200, 120, 'ICS MONITOR', 83);
    for (let i = 0; i < 6; i++) knob(g, 300 + i * 32, 566, 8, undefined, -0.4 + i * 0.15);
    for (let i = 0; i < 6; i++) knob(g, 300 + i * 32, 604, 8, undefined, 0.4 - i * 0.12);
  });
}

/** A side console: lighting, intercom, oxygen; and the circuit-breaker panel below it. */
export function sideConsoleTexture(side: 'pilot' | 'copilot'): CanvasTexture {
  return canvasTexture(320, 700, (g) => {
    g.fillStyle = '#080a09';
    g.fillRect(0, 0, 320, 700);
    plate(g, 0, 0, 320, 120, side === 'pilot' ? 'PILOT ICS' : 'COPILOT ICS', 91);
    for (let i = 0; i < 8; i++) knob(g, 26 + i * 38, 62, 9, undefined, -0.4 + i * 0.1);
    knob(g, 60, 100, 9, 'VOL');
    plate(g, 0, 120, 320, 140, 'OXYGEN', 92);
    gauge(g, 80, 194, 34, { from: -2.3, to: 2.3, ticks: 10, labels: ['0', '', '', '', '', '500'], value: 0.7 });
    toggle(g, 180, 180, 'SUPPLY');
    toggle(g, 240, 180, '100%', false);
    plate(g, 0, 260, 320, 440, side === 'pilot' ? 'PILOT CIRCUIT BREAKERS' : 'COPILOT CIRCUIT BREAKERS', 93);
    breakers(g, 28, 300, 9, 12, 32, true);
  });
}

/** Lettering on a placard (black plate, lit legend). */
export function placardTexture(lines: string[], w = 256, h = 64, size = 18): CanvasTexture {
  return canvasTexture(w, h, (g) => {
    plate(g, 0, 0, w, h, undefined, 5);
    lines.forEach((l, i) => text(g, l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.15, size));
  });
}

// ---------------------------------------------------------------------------
// Live faces

/** Standby attitude indicator (Fig. 1-2, item 14): a ball in a round bezel. */
export class StandbyAttitude extends Display {
  readonly interval = 66;
  constructor() {
    super('stby-att', 220, 220);
  }
  protected draw(d: FlightData): void {
    const g = this.g;
    g.fillStyle = PLATE;
    g.fillRect(0, 0, 220, 220);
    g.save();
    g.beginPath();
    g.arc(110, 110, 92, 0, Math.PI * 2);
    g.clip();
    g.translate(110, 110);
    g.rotate((-d.bank * Math.PI) / 180);
    g.translate(0, d.pitch * 3.2);
    g.fillStyle = '#0a2e1d';
    g.fillRect(-200, -400, 400, 400);
    g.fillStyle = '#1c2410';
    g.fillRect(-200, 0, 400, 400);
    g.strokeStyle = C.white;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-200, 0);
    g.lineTo(200, 0);
    g.stroke();
    g.lineWidth = 1.5;
    for (const p of [-20, -10, 10, 20]) {
      g.beginPath();
      g.moveTo(-26, -p * 3.2);
      g.lineTo(26, -p * 3.2);
      g.stroke();
    }
    g.restore();
    g.strokeStyle = '#1c221f';
    g.lineWidth = 14;
    g.beginPath();
    g.arc(110, 110, 99, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = C.amber;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(58, 110);
    g.lineTo(92, 110);
    g.lineTo(100, 120);
    g.moveTo(162, 110);
    g.lineTo(128, 110);
    g.lineTo(120, 120);
    g.stroke();
    g.fillStyle = C.amber;
    g.fillRect(107, 107, 6, 6);
  }
}

/** Standby altimeter / airspeed indicator (item 13): a needle for speed, a window for altitude. */
export class StandbyAltAsi extends Display {
  readonly interval = 120;
  constructor() {
    super('stby-alt', 220, 220);
  }
  protected draw(d: FlightData): void {
    const g = this.g;
    g.fillStyle = PLATE;
    g.fillRect(0, 0, 220, 220);
    gauge(g, 110, 110, 92, { from: -2.6, to: 2.6, ticks: 30, labels: ['40', '100', '150', '200', '250', '300', '350'], value: Math.min(1, Math.max(0, (d.ias - 40) / 310)), title: 'KNOTS' });
    g.fillStyle = '#020403';
    g.fillRect(70, 132, 80, 26);
    g.strokeStyle = '#2a302c';
    g.strokeRect(70.5, 132.5, 79, 25);
    text(g, String(Math.round(d.altitude / 10) * 10).padStart(5, ' '), 110, 146, 17, LEGEND, 'center', 400, FONT);
  }
}

/** Flap and trim indicator panel (item 12; Fig. 2-40 A): three trim gauges and the flaps. */
export class FlapTrimIndicator extends Display {
  readonly interval = 200;
  constructor() {
    super('flap-trim', 392, 308);
  }
  protected draw(d: FlightData): void {
    const g = this.g;
    plate(g, 0, 0, 392, 308, undefined, 12);
    const trims: [string, number][] = [
      ['AILERON TRIM', 0.5],
      ['RUDDER TRIM', 0.5],
      ['ELEVATOR TRIM', 0.5 + Math.max(-0.2, Math.min(0.2, d.pitch / 30))],
    ];
    trims.forEach(([l, v], i) => gauge(g, 72 + i * 124, 74, 46, { from: -2.2, to: 2.2, ticks: 12, labels: ['30', '', '0', '', '30'], value: v, title: l }));
    gauge(g, 196, 220, 62, { from: -2.4, to: 1.2, ticks: 10, labels: ['UP', '20', '40', '60', '80', 'DN'], value: d.flaps, title: 'FLAPS %' });
    // Aerial refueling drogue placards (item 11)
    for (const x of [24, 300]) {
      g.fillStyle = '#060707';
      g.fillRect(x, 186, 68, 72);
      g.strokeStyle = '#26302a';
      g.strokeRect(x + 0.5, 186.5, 67, 71);
      text(g, 'DROGUE', x + 34, 206, 9);
      text(g, 'REFUEL', x + 34, 222, 9);
      text(g, 'AIRSPD', x + 34, 238, 9, LEGEND_DIM);
    }
  }
}

/** Landing gear / landing lights panel (item 10): position lights; the handle is a 3D part. */
export class GearPanel extends Display {
  readonly interval = 150;
  constructor() {
    super('gear', 400, 308);
  }
  protected draw(d: FlightData): void {
    const g = this.g;
    plate(g, 0, 0, 400, 308, undefined, 10);
    text(g, 'GEAR', 76, 24, 12);
    // The handle's slot (the knob itself is drawn in 3D)
    g.fillStyle = '#030404';
    g.fillRect(64, 44, 24, 220);
    text(g, 'UP', 104, 54, 9, LEGEND, 'left');
    text(g, 'DN', 104, 254, 9, LEGEND, 'left');
    const down = d.gear > 0.99;
    const moving = d.gear > 0.01 && !down;
    const light = (x: number, y: number, l: string) => {
      const col = down ? LEGEND : moving ? C.red : '#0f1210';
      g.fillStyle = '#050605';
      g.beginPath();
      g.arc(x, y, 15, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = down ? 'rgba(61,255,115,0.85)' : moving ? 'rgba(255,75,62,0.85)' : '#101311';
      g.beginPath();
      g.arc(x, y, 11, 0, Math.PI * 2);
      g.fill();
      text(g, l, x, y + 26, 8, col === '#0f1210' ? '#2f5c3e' : col);
    };
    light(160, 70, 'NOSE');
    light(130, 124, 'LEFT');
    light(190, 124, 'RIGHT');
    text(g, 'LANDING LIGHTS', 300, 24, 10);
    toggle(g, 262, 66, 'MOTOR', d.landingLights, 0.9);
    toggle(g, 314, 66, 'L', d.landingLights, 0.9);
    toggle(g, 352, 66, 'R', d.landingLights, 0.9);
    text(g, 'TAXI LIGHTS', 300, 130, 10);
    toggle(g, 280, 166, 'L', d.onGround, 0.9);
    toggle(g, 330, 166, 'R', d.onGround, 0.9);
    pushButton(g, 140, 222, 100, 40, 'HORN', 'SILENCE', false);
    text(g, 'EMER EXT', 300, 230, 9, LEGEND_DIM);
    knob(g, 300, 262, 12);
  }
}

/** Mode annunciator panel (item 5): a column of lamps. The captain's shows the site's state. */
export class ModeAnnunciator extends Display {
  readonly interval = 200;
  constructor(
    private readonly side: 'pilot' | 'copilot',
    private readonly toggles: Toggles,
  ) {
    super(`annun-${side}`, 156, 572);
  }
  protected draw(d: FlightData): void {
    const g = this.g;
    plate(g, 0, 0, 156, 572, undefined, side(this.side));
    const t = this.toggles;
    const labels =
      this.side === 'pilot'
        ? ['AP', 'A/T', 'LNAV', 'VNAV', 'CLICK', 'MUSIC', 'ENG SND', 'PAUSE', 'HOLD', 'RATE']
        : ['WARN', 'CAUT', 'FIRE', 'APU', 'GPS', 'INS', 'TCAS', 'SKE', 'GEAR', 'FLAP'];
    const fma = d.fma;
    const state = (i: number): string | null => {
      if (this.side === 'pilot') {
        return [fma.thrust ? 'g' : null, fma.thrust ? 'g' : null, fma.lateral === 'LNAV' ? 'g' : null, fma.vertical.startsWith('VNAV') ? 'g' : null, t.clicks ? 'g' : null, t.music ? 'g' : null, t.engines ? 'g' : null, t.paused ? 'amber' : null, t.hold ? 'amber' : null, t.rate > 1 ? 'amber' : null][i] ?? null;
      }
      return [null, null, null, null, 'g', 'g', 'g', null, d.gear > 0.99 ? 'g' : null, d.flaps > 0.02 ? 'g' : null][i] ?? null;
    };
    lamps(g, 14, 22, 128, 300, labels, 2, state);
    g.fillStyle = '#060707';
    g.fillRect(14, 340, 128, 210);
    g.strokeStyle = '#1e2420';
    g.strokeRect(14.5, 340.5, 127, 209);
  }
}
const side = (s: 'pilot' | 'copilot') => (s === 'pilot' ? 51 : 52);

/**
 * Reference set / mode select panel on the glareshield (Fig. 1-2, item 1). The captain's
 * runs the site: sound, music, the view, pause, the engineering view, the destinations
 * and the text version. The first officer's runs the flight: hold, sim rate, skip.
 */
export class RefSetPanel extends Display {
  readonly interval = 150;
  constructor(
    private readonly side: 'pilot' | 'copilot',
    private readonly toggles: Toggles,
  ) {
    super(`refset-${side}`, 592, 114, 2);
    const k = (x: number, y: number, w: number, h: number, id: string) => ({ x, y, w, h, id });
    this.keys =
      side === 'pilot'
        ? [
            k(118, 14, 62, 40, 'clicks'),
            k(186, 14, 62, 40, 'engines'),
            k(254, 14, 62, 40, 'music'),
            k(118, 60, 62, 40, 'view'),
            k(186, 60, 62, 40, 'pause'),
            k(254, 60, 62, 40, 'engineering'),
            k(332, 14, 118, 40, 'dest'),
            k(332, 60, 118, 40, 'text'),
            k(466, 14, 112, 86, 'help'),
          ]
        : [k(118, 14, 62, 40, 'hold'), k(186, 14, 62, 40, 'rate'), k(254, 14, 62, 40, 'skip'), k(332, 14, 118, 40, 'home'), k(332, 60, 118, 40, 'reset')];
  }

  protected draw(): void {
    const g = this.g;
    const t = this.toggles;
    plate(g, 0, 0, 592, 114, undefined, this.side === 'pilot' ? 61 : 62);
    knob(g, 46, 50, 22, 'REF SET', 0.3, 9);
    text(g, 'MODE', 98, 56, 8, LEGEND, 'center');
    const view = t.view === 'cockpit' ? 'CKPT' : t.view === 'chase' ? 'CHASE' : 'ORBIT';
    if (this.side === 'pilot') {
      pushButton(g, 118, 14, 62, 40, 'CLICKS', t.clicks ? 'ON' : 'OFF', t.clicks);
      pushButton(g, 186, 14, 62, 40, 'ENG SND', t.engines ? 'ON' : 'OFF', t.engines);
      pushButton(g, 254, 14, 62, 40, 'MUSIC', t.music ? 'ON' : 'OFF', t.music);
      pushButton(g, 118, 60, 62, 40, 'VIEW', view, true, C.cyan);
      pushButton(g, 186, 60, 62, 40, 'PAUSE', t.paused ? 'ON' : 'OFF', t.paused, C.amber);
      pushButton(g, 254, 60, 62, 40, 'ENG', t.engineering ? 'VIEW' : 'OFF', t.engineering, C.cyan);
      pushButton(g, 332, 14, 118, 40, 'DESTINATIONS', '', true, C.amber);
      pushButton(g, 332, 60, 118, 40, 'TEXT VERSION', '', true, LEGEND);
      g.fillStyle = '#050605';
      g.fillRect(466, 14, 112, 86);
      g.strokeStyle = '#28302b';
      g.strokeRect(466.5, 14.5, 111, 85);
      text(g, 'HOW TO', 522, 34, 10, C.cyan);
      text(g, 'CLICK A DISPLAY', 522, 54, 8, LEGEND);
      text(g, 'ESC TO RETURN', 522, 70, 8, LEGEND);
      text(g, 'C · VIEWS', 522, 86, 8, LEGEND_DIM);
    } else {
      pushButton(g, 118, 14, 62, 40, 'HOLD', t.hold ? 'ON' : 'OFF', t.hold, C.amber);
      pushButton(g, 186, 14, 62, 40, 'RATE', `×${t.rate}`, t.rate > 1, C.cyan);
      pushButton(g, 254, 14, 62, 40, 'SKIP', '', false);
      pushButton(g, 332, 14, 118, 40, 'RESUME', 'PLAN', false);
      pushButton(g, 332, 60, 118, 40, 'RESET', 'VIEW', false);
      knob(g, 500, 50, 22, 'BARO', -0.2, 9);
    }
  }
}
