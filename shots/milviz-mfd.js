import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

// An illustration for the MilViz entry: two cockpit display units showing a bleed-air
// synoptic and a cabin-pressure page, drawn from scratch in the site's palette. It is not a
// screenshot of any product (those are proprietary); the card says so.
const G = '#5dff8f';
const C = '#74c9c1';
const Wt = '#e6f2ea';
const A = '#ffb547';
const D = '#21402e';
const D2 = '#173023';

const t = (x, y, s, { size = 13, fill = G, anchor = 'start', weight = 400, ls = 0.5 } = {}) =>
  `<text x="${x}" y="${y}" font-family="B612" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${ls}">${s}</text>`;

/** A valve: a circle with a bar; the bar along the duct means open. */
const valve = (x, y, along = 'v', color = G) => {
  const bar = along === 'v' ? `<line x1="${x}" y1="${y - 13}" x2="${x}" y2="${y + 13}"/>` : `<line x1="${x - 13}" y1="${y}" x2="${x + 13}" y2="${y}"/>`;
  return `<g stroke="${color}" stroke-width="2.4" fill="#020604"><circle cx="${x}" cy="${y}" r="13"/>${bar}</g>`;
};
/** A flow chevron pointing down (d) or right/left (r/l). */
const chev = (x, y, dir = 'd', color = G) => {
  const p = { d: `M${x - 5} ${y - 3} L${x} ${y + 3} L${x + 5} ${y - 3}`, r: `M${x - 3} ${y - 5} L${x + 3} ${y} L${x - 3} ${y + 5}`, l: `M${x + 3} ${y - 5} L${x - 3} ${y} L${x + 3} ${y + 5}` }[dir];
  return `<path d="${p}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
};

function header(title, right) {
  return `${t(18, 34, title, { size: 22, fill: C, weight: 700, ls: 2 })}${t(470, 33, right, { size: 13, anchor: 'end', ls: 1.2 })}
  <line x1="14" y1="48" x2="474" y2="48" stroke="${D}" stroke-width="1.5"/>`;
}

function bleedPage() {
  const eng = [70, 178, 310, 418];
  let s = header('BLEED', 'MANIFOLD · AUTO');
  // Engines and their bleed valves.
  eng.forEach((x, i) => {
    s += `<rect x="${x - 40}" y="72" width="80" height="50" rx="7" fill="#04100a" stroke="${Wt}" stroke-width="1.6"/>`;
    s += t(x, 93, `ENG ${i + 1}`, { size: 13, fill: Wt, anchor: 'middle', weight: 700, ls: 1 });
    s += t(x, 111, ['94.1', '93.8', '94.0', '93.9'][i], { size: 12, anchor: 'middle' });
    s += `<line x1="${x}" y1="122" x2="${x}" y2="236" stroke="${G}" stroke-width="3"/>`;
    s += valve(x, 176, 'v');
    s += chev(x, 146) + chev(x, 210);
  });
  // The manifold, its isolation valve and pressures.
  s += `<line x1="44" y1="236" x2="444" y2="236" stroke="${G}" stroke-width="3"/>`;
  s += valve(244, 236, 'h');
  s += t(244, 270, 'ISOL', { size: 11, fill: C, anchor: 'middle', ls: 1.4 });
  s += `<rect x="100" y="198" width="50" height="24" rx="4" fill="#020604" stroke="${D}" stroke-width="1.2"/>` + t(125, 215, '44', { size: 15, anchor: 'middle', weight: 700 });
  s += `<rect x="338" y="198" width="50" height="24" rx="4" fill="#020604" stroke="${D}" stroke-width="1.2"/>` + t(363, 215, '43', { size: 15, anchor: 'middle', weight: 700 });
  s += t(244, 192, 'PSI', { size: 11, fill: C, anchor: 'middle', ls: 1.4 });
  s += chev(206, 236, 'r') + chev(282, 236, 'l');
  // Packs.
  [
    [124, 'PACK 1', 'FLT DECK', '16', 'NORM'],
    [364, 'PACK 2', 'CARGO', '18', 'HIGH'],
  ].forEach(([x, name, zone, out, flow]) => {
    s += `<line x1="${x}" y1="236" x2="${x}" y2="336" stroke="${G}" stroke-width="3"/>`;
    s += valve(x, 296, 'v');
    s += chev(x, 264) + chev(x, 324);
    s += `<rect x="${x - 78}" y="336" width="156" height="104" rx="8" fill="#04100a" stroke="${Wt}" stroke-width="1.6"/>`;
    s += t(x, 360, name, { size: 14, fill: Wt, anchor: 'middle', weight: 700, ls: 1.2 });
    s += t(x, 378, zone, { size: 11, fill: C, anchor: 'middle', ls: 1.2 });
    s += t(x - 64, 404, 'OUT', { size: 11, fill: C, ls: 1 }) + t(x + 64, 404, `${out}°C`, { size: 14, anchor: 'end', weight: 700 });
    s += t(x - 64, 426, 'FLOW', { size: 11, fill: C, ls: 1 }) + t(x + 64, 426, flow, { size: 13, anchor: 'end' });
    s += `<line x1="${x}" y1="440" x2="${x}" y2="512" stroke="${G}" stroke-width="3"/>` + chev(x, 478);
  });
  // The cabin, in plan view, in two zones.
  s += `<path d="M58 512 H436 Q462 512 462 538 V586 Q462 612 436 612 H58 Q26 612 26 562 Q26 512 58 512 Z" fill="#03100a" stroke="${Wt}" stroke-width="1.6"/>`;
  s += `<line x1="196" y1="518" x2="196" y2="606" stroke="${Wt}" stroke-width="1.2" stroke-dasharray="5 5" opacity="0.6"/>`;
  s += t(110, 548, 'FLT DK', { size: 12, fill: C, anchor: 'middle', ls: 1.2 }) + t(110, 582, '22°C', { size: 20, anchor: 'middle', weight: 700 });
  s += t(330, 548, 'CARGO', { size: 12, fill: C, anchor: 'middle', ls: 1.2 }) + t(330, 582, '20°C', { size: 20, anchor: 'middle', weight: 700 });
  s += `<line x1="14" y1="632" x2="474" y2="632" stroke="${D}" stroke-width="1.5"/>`;
  s += t(18, 656, 'DUCT OVHT', { size: 11, fill: C, ls: 1 }) + t(104, 656, 'NORM', { size: 12 });
  s += t(190, 656, 'ANTI-ICE', { size: 11, fill: C, ls: 1 }) + t(266, 656, 'OFF', { size: 12, fill: Wt });
  s += t(470, 656, 'XBLD AUTO', { size: 12, anchor: 'end' });
  return s;
}

/** A 270° dial. f is 0–1 along the scale. */
function dial(cx, cy, r, f, label, value, unit, { warnFrom } = {}) {
  const a0 = (135 * Math.PI) / 180;
  const sweep = (270 * Math.PI) / 180;
  const pt = (frac, rr) => [cx + Math.cos(a0 + sweep * frac) * rr, cy + Math.sin(a0 + sweep * frac) * rr];
  const arc = (f0, f1, rr) => {
    const [x0, y0] = pt(f0, rr);
    const [x1, y1] = pt(f1, rr);
    return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${rr} ${rr} 0 ${(f1 - f0) * 270 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  };
  let s = `<path d="${arc(0, warnFrom ?? 1, r)}" fill="none" stroke="${Wt}" stroke-width="2"/>`;
  if (warnFrom) s += `<path d="${arc(warnFrom, 1, r)}" fill="none" stroke="${A}" stroke-width="4"/>`;
  for (let i = 0; i <= 10; i++) {
    const [x0, y0] = pt(i / 10, r);
    const [x1, y1] = pt(i / 10, r - (i % 5 === 0 ? 11 : 6));
    s += `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${Wt}" stroke-width="1.6"/>`;
  }
  s += `<path d="${arc(0, f, r - 3)}" fill="none" stroke="${G}" stroke-width="5" opacity="0.28"/>`;
  const [nx, ny] = pt(f, r - 8);
  s += `<line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="${G}" stroke-width="3" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="4" fill="${G}"/>`;
  s += `<rect x="${cx - 38}" y="${cy + 14}" width="76" height="28" rx="4" fill="#020604" stroke="${D}" stroke-width="1.2"/>`;
  s += t(cx, cy + 34, value, { size: 17, anchor: 'middle', weight: 700 });
  s += t(cx, cy + 58, unit, { size: 10.5, fill: C, anchor: 'middle', ls: 1.2 });
  s += t(cx, cy - r - 14, label, { size: 12, fill: Wt, anchor: 'middle', weight: 700, ls: 1.4 });
  return s;
}

function pressPage() {
  let s = header('PRESS', 'AUTO · NORM');
  s += dial(88, 154, 56, 3850 / 12000, 'CAB ALT', '3850', 'FT');
  s += dial(244, 154, 56, (420 + 2000) / 4000, 'RATE', '+420', 'FPM');
  s += dial(400, 154, 56, 6.1 / 8, 'DIFF', '6.1', 'PSI', { warnFrom: 7.5 / 8 });
  // Cabin altitude against aircraft altitude: the schedule and the cabin.
  const x0 = 58, x1 = 462, y0 = 482, y1 = 278;
  const X = (k) => x0 + ((x1 - x0) * k) / 32;
  const Y = (k) => y0 - ((y0 - y1) * k) / 10;
  s += `<rect x="${x0}" y="${y1}" width="${x1 - x0}" height="${y0 - y1}" fill="#020a06" stroke="${D}" stroke-width="1.2"/>`;
  for (let k = 8; k < 32; k += 8) s += `<line x1="${X(k)}" y1="${y1}" x2="${X(k)}" y2="${y0}" stroke="${D2}" stroke-width="1"/>`;
  for (let k = 2; k < 10; k += 2) s += `<line x1="${x0}" y1="${Y(k)}" x2="${x1}" y2="${Y(k)}" stroke="${D2}" stroke-width="1"/>`;
  for (let k = 0; k <= 32; k += 8) s += t(X(k), y0 + 18, String(k), { size: 10.5, fill: C, anchor: 'middle' });
  for (let k = 0; k <= 10; k += 2) s += t(x0 - 8, Y(k) + 4, String(k), { size: 10.5, fill: C, anchor: 'end' });
  s += t(x1, y0 + 36, 'ACFT ALT ×1000 FT', { size: 10.5, fill: C, anchor: 'end', ls: 1 });
  s += t(x0 + 8, y1 + 18, 'CAB ALT ×1000 FT', { size: 10.5, fill: C, ls: 1 });
  const sched = [[0, 0.02], [6, 0.6], [12, 1.9], [18, 3.5], [24, 5.2], [30, 7.1], [32, 8]];
  s += `<path d="${sched.map(([a, c], i) => `${i ? 'L' : 'M'}${X(a).toFixed(1)} ${Y(c).toFixed(1)}`).join(' ')}" fill="none" stroke="${Wt}" stroke-width="1.6" stroke-dasharray="6 5" opacity="0.75"/>`;
  const cab = [];
  for (let a = 0; a <= 18.4; a += 0.4) {
    const base = a < 6 ? 0.1 * a : a < 12 ? 0.6 + (a - 6) * 0.217 : 1.9 + (a - 12) * 0.28;
    cab.push([a, base + 0.12 * Math.sin(a * 0.9) * Math.exp(-a / 9)]);
  }
  s += `<path d="${cab.map(([a, c], i) => `${i ? 'L' : 'M'}${X(a).toFixed(1)} ${Y(c).toFixed(1)}`).join(' ')}" fill="none" stroke="${G}" stroke-width="3" stroke-linejoin="round"/>`;
  const [na, nc] = cab[cab.length - 1];
  s += `<line x1="${X(na)}" y1="${y1}" x2="${X(na)}" y2="${y0}" stroke="${C}" stroke-width="1.2" stroke-dasharray="3 4"/>`;
  s += `<circle cx="${X(na)}" cy="${Y(nc)}" r="5.5" fill="${G}"/>`;
  s += t(X(na) + 10, Y(nc) - 10, 'CAB', { size: 11, fill: G, ls: 1, weight: 700 });
  s += t(X(27.5) - 4, Y(6.6) - 8, 'SCHED', { size: 11, fill: Wt, anchor: 'end', ls: 1 });
  // The outflow valve.
  s += t(18, 548, 'OUTFLOW VLV', { size: 12, fill: Wt, weight: 700, ls: 1.2 });
  s += `<rect x="150" y="535" width="250" height="16" rx="3" fill="#020604" stroke="${D}" stroke-width="1.2"/><rect x="152" y="537" width="${246 * 0.34}" height="12" rx="2" fill="${G}" opacity="0.85"/>`;
  s += t(470, 549, '34%', { size: 15, anchor: 'end', weight: 700 });
  s += t(18, 590, 'ACFT ALT', { size: 11, fill: C, ls: 1 }) + t(150, 590, '18400 FT', { size: 14, weight: 700 });
  s += t(290, 590, 'LDG ELEV', { size: 11, fill: C, ls: 1 }) + t(470, 590, '20 FT', { size: 14, anchor: 'end', weight: 700 });
  s += `<line x1="14" y1="632" x2="474" y2="632" stroke="${D}" stroke-width="1.5"/>`;
  s += t(18, 656, 'SAFETY VLV', { size: 11, fill: C, ls: 1 }) + t(112, 656, 'CLSD', { size: 12 });
  s += t(206, 656, 'DUMP', { size: 11, fill: C, ls: 1 }) + t(256, 656, 'OFF', { size: 12, fill: Wt });
  s += t(470, 656, 'MODE AUTO', { size: 12, anchor: 'end' });
  return s;
}

/** One display unit: bezel, softkeys, and its screen. */
function unit(x, y, content, label) {
  const keys = [0, 1, 2, 3, 4].map((i) => 190 + i * 96);
  const key = (kx, ky) => `<rect x="${kx}" y="${ky}" width="30" height="48" rx="6" fill="url(#key)" stroke="#060807" stroke-width="1.5"/><rect x="${kx + 4}" y="${ky + 4}" width="22" height="3" rx="1.5" fill="#ffffff" opacity="0.06"/>`;
  const screw = (sx, sy) => `<circle cx="${sx}" cy="${sy}" r="6" fill="#0c0f0d" stroke="#2c322f"/><line x1="${sx - 3.5}" y1="${sy - 3.5}" x2="${sx + 3.5}" y2="${sy + 3.5}" stroke="#3a423e" stroke-width="1.4"/>`;
  return `<g transform="translate(${x} ${y})">
    <rect x="0" y="0" width="600" height="800" rx="26" fill="url(#bezel)" stroke="#2f3532" stroke-width="2"/>
    <rect x="6" y="6" width="588" height="788" rx="22" fill="none" stroke="#000" stroke-opacity="0.5" stroke-width="2"/>
    ${screw(22, 22)}${screw(578, 22)}${screw(22, 778)}${screw(578, 778)}
    ${keys.map((ky) => key(13, ky) + key(557, ky)).join('')}
    <rect x="236" y="20" width="128" height="26" rx="6" fill="url(#key)" stroke="#060807" stroke-width="1.5"/>
    <text x="300" y="38" font-family="B612" font-size="11" fill="#9aa59f" text-anchor="middle" letter-spacing="2">BRT</text>
    <text x="300" y="776" font-family="B612" font-size="12" fill="#7d8a83" text-anchor="middle" letter-spacing="3">${label}</text>
    <rect x="52" y="60" width="496" height="680" rx="8" fill="#000" stroke="#050605" stroke-width="3"/>
    <g transform="translate(56 64)">
      <rect width="488" height="672" rx="5" fill="url(#screen)"/>
      <g filter="url(#glow)">${content}</g>
      <rect width="488" height="672" rx="5" fill="url(#glass)"/>
    </g>
  </g>`;
}

function mfdSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000" style="position:absolute;inset:0">
  <defs>
    <linearGradient id="bezel" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#2a302d"/><stop offset="0.45" stop-color="#1a1e1c"/><stop offset="1" stop-color="#121514"/></linearGradient>
    <linearGradient id="key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b312e"/><stop offset="1" stop-color="#171a19"/></linearGradient>
    <radialGradient id="screen" cx="0.5" cy="0.42" r="0.8"><stop offset="0" stop-color="#04130b"/><stop offset="1" stop-color="#010402"/></radialGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.05"/><stop offset="0.35" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.015"/></linearGradient>
    <filter id="glow" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="drop" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="30" stdDeviation="30" flood-color="#000" flood-opacity="0.6"/></filter>
  </defs>
  <g filter="url(#drop)">${unit(176, 100, bleedPage(), 'MFD 1')}${unit(824, 100, pressPage(), 'MFD 2')}</g>
</svg>`;
}

/** B612, the typeface designed for Airbus cockpit displays, embedded so the page needs no files. */
function b612() {
  const require = createRequire(import.meta.url);
  const face = (weight) => {
    const file = require.resolve(`@fontsource/b612/files/b612-latin-${weight}-normal.woff2`);
    return `@font-face { font-family: B612; font-weight: ${weight}; src: url(data:font/woff2;base64,${readFileSync(file).toString('base64')}); }`;
  };
  return `<style>${face(400)}${face(700)}</style>`;
}

/** A shipshot layout: the two display units on the stage. */
export function milvizDisplays() {
  return b612() + mfdSvg();
}
