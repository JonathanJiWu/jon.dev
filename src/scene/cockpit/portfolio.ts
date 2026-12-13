import type { FlightData } from '../../sim/flightData';
import type { FlightSimulation } from '../../sim/simulation';
import {
  additional,
  about as aboutText,
  beyond,
  education,
  experience,
  facts,
  formatRange,
  interests,
  lookingFor,
  profile,
  skills,
  strengths,
} from '../../data/profile';
import { C, Display, FONT, plainQuotes } from './displays';
import type { Toggles } from './panels';

export type { Toggles } from './panels';

/**
 * The portfolio's displays. Each one looks like the instrument whose place it takes on
 * the C-130J's panel (a navigation display, a tactical radar, the avionics management
 * units, the keypad units) and shows a short overview of what it holds. Clicked, the
 * camera leans in until the screen fills the view, and the display itself switches to
 * its detail pages: the full text, laid out on the screen, with PREV / NEXT / BACK
 * softkeys along the bottom and links that open.
 */

/** A project as the radar shows it; the page passes these in from the content collection. */
export interface PortfolioProject {
  slug: string;
  title: string;
  kind: string;
  period: string;
  stack: string[];
  summary?: string;
  /** Its case study on this site, if it has one. */
  href?: string;
  /** The project itself: its live site or game, else its code (see src/lib/projectLinks.ts). */
  primary?: { label: string; href: string };
  links?: { label: string; href: string }[];
}

const SANS = '"B612", "Arial Narrow", system-ui, sans-serif';
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const mon = (ym: string) => `${MON[Number(ym.slice(5, 7)) - 1]} ${ym.slice(2, 4)}`;
const SHORT: Record<string, string> = {
  'c130j-pneumatics': 'MILVIZ',
  'flight-portfolio': 'JONDEV',
  'reddit-listener': 'LISTEN',
  'novel-architect': 'NOVEL',
  'isles-of-resistance': 'ISLES',
  'cyberpunk-2d77': 'CYB2D',
  eyelevel: 'EYELVL',
  shipshot: 'SHOTS',
  'star-system': 'STARS',
  'event-stream-processing': 'EVENTS',
  'motion-simulation': 'MOTION',
};
const callsign = (p: PortfolioProject) => SHORT[p.slug] ?? p.slug.replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase();
/** A link's short name on a screen: the last part of its path ("reddit-listener"), or its host. */
export function linkName(href: string): string {
  try {
    const u = new URL(href, 'https://example.invalid');
    return u.pathname.split('/').filter(Boolean).pop() ?? u.hostname;
  } catch {
    return href;
  }
}
const ORG: Record<string, string> = {
  'Military Visualizations Inc.': 'MILVIZ',
  'Heath Extended Day Program': 'HEATH',
  'Vinci STEAM Education': 'VINCI STEAM',
  DataAnnotation: 'DATAANNOT',
  'FY International': 'FY INTL',
  'Center for Tax and Budget Accountability': 'CTBA',
  CapitaLand: 'CAPITALAND',
};

// ---------------------------------------------------------------------------
// Page layout: blocks of text flowed into the screen and split into pages

export type Block =
  | { t: 'h'; text: string; sub?: string; right?: string }
  | { t: 'p'; text: string; dim?: boolean }
  | { t: 'li'; text: string }
  | { t: 'kv'; k: string; v: string }
  | { t: 'chips'; items: string[] }
  | { t: 'link'; k: string; v: string; href: string }
  | { t: 'gap'; h?: number }
  | { t: 'section'; text: string };

interface Item {
  h: number;
  keep?: boolean;
  draw(g: CanvasRenderingContext2D, x: number, y: number, keys: { x: number; y: number; w: number; h: number; id: string }[]): void;
}

/** Page geometry and type sizes for a display, in its drawing units. */
interface PageStyle {
  pad: number;
  head: number;
  foot: number;
  body: number;
  small: number;
  heading: number;
}

function wrap(g: CanvasRenderingContext2D, s: string, maxW: number): string[] {
  const words = s.split(/\s+/);
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (g.measureText(next).width <= maxW || !line) line = next;
    else {
      out.push(line);
      line = w;
    }
  }
  if (line) out.push(line);
  return out;
}

function layout(g: CanvasRenderingContext2D, blocks: Block[], width: number, st: PageStyle): Item[] {
  const items: Item[] = [];
  const lh = (size: number) => Math.round(size * 1.38);
  const font = (size: number, weight = 400, fam = SANS) => `${weight} ${size}px ${fam}`;
  const put = (s: string, x: number, y: number, size: number, color: string, weight = 400, fam = SANS, align: CanvasTextAlign = 'left') => {
    g.font = font(size, weight, fam);
    g.fillStyle = color;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillText(plainQuotes(s), x, y);
  };
  for (const b of blocks) {
    switch (b.t) {
      case 'section': {
        items.push({
          h: lh(st.small) + 8,
          keep: true,
          draw: (c, x, y) => {
            put(b.text.toUpperCase(), x, y + lh(st.small) / 2 + 2, st.small, C.cyan, 700, FONT);
            c.fillStyle = C.dim;
            c.fillRect(x, y + lh(st.small) + 4, width, 1.5);
          },
        });
        break;
      }
      case 'h': {
        g.font = font(st.heading, 700);
        const right = b.right ?? '';
        g.font = font(st.small, 400, FONT);
        const rw = right ? g.measureText(right).width + 12 : 0;
        g.font = font(st.heading, 700);
        const lines = wrap(g, b.text, width - rw);
        g.font = font(st.small, 400);
        const subs = b.sub ? wrap(g, b.sub, width) : [];
        const h = lines.length * lh(st.heading) + subs.length * lh(st.small) + 6;
        items.push({
          h,
          keep: true,
          draw: (_c, x, y) => {
            lines.forEach((l, i) => put(l, x, y + lh(st.heading) * (i + 0.5) + 3, st.heading, C.white, 700));
            if (right) put(right, x + width, y + lh(st.heading) / 2 + 3, st.small, C.amber, 400, FONT, 'right');
            subs.forEach((l, i) => put(l, x, y + lines.length * lh(st.heading) + lh(st.small) * (i + 0.5) + 3, st.small, C.grey, 400));
          },
        });
        break;
      }
      case 'p':
      case 'li': {
        const indent = b.t === 'li' ? 16 : 0;
        g.font = font(st.body);
        const lines = wrap(g, b.text, width - indent);
        lines.forEach((l, i) =>
          items.push({
            h: lh(st.body),
            draw: (c, x, y) => {
              if (b.t === 'li' && i === 0) {
                c.fillStyle = C.green;
                c.fillRect(x + 2, y + lh(st.body) / 2 - 2, 5, 5);
              }
              put(l, x + indent, y + lh(st.body) / 2, st.body, b.t === 'p' && b.dim ? C.grey : C.white);
            },
          }),
        );
        items.push({ h: b.t === 'li' ? 3 : 8, draw: () => {} });
        break;
      }
      case 'kv': {
        g.font = font(st.body);
        const kw = Math.min(width * 0.34, 150);
        const lines = wrap(g, b.v, width - kw);
        lines.forEach((l, i) =>
          items.push({
            h: lh(st.body),
            draw: (_c, x, y) => {
              if (i === 0) put(b.k.toUpperCase(), x, y + lh(st.body) / 2, st.small, C.cyan, 700, FONT);
              put(l, x + kw, y + lh(st.body) / 2, st.body, C.white);
            },
          }),
        );
        items.push({ h: 4, draw: () => {} });
        break;
      }
      case 'chips': {
        g.font = font(st.small, 700, FONT);
        const rows: { s: string; w: number }[][] = [[]];
        let x = 0;
        for (const s of b.items) {
          const w = g.measureText(s.toUpperCase()).width + 16;
          if (x + w > width && rows[rows.length - 1]!.length) {
            rows.push([]);
            x = 0;
          }
          rows[rows.length - 1]!.push({ s: s.toUpperCase(), w });
          x += w + 6;
        }
        const ch = lh(st.small) + 6;
        rows.forEach((row) =>
          items.push({
            h: ch + 6,
            draw: (c, x0, y) => {
              let cx = x0;
              for (const chip of row) {
                c.strokeStyle = C.dim;
                c.lineWidth = 1.5;
                c.strokeRect(cx + 0.75, y + 0.75, chip.w - 1.5, ch - 1.5);
                put(chip.s, cx + chip.w / 2, y + ch / 2, st.small, C.green, 700, FONT, 'center');
                cx += chip.w + 6;
              }
            },
          }),
        );
        items.push({ h: 4, draw: () => {} });
        break;
      }
      case 'link': {
        const h = lh(st.body) + 10;
        items.push({
          h: h + 4,
          draw: (c, x, y, keys) => {
            c.fillStyle = 'rgba(98,199,189,0.07)';
            c.fillRect(x, y, width, h);
            c.strokeStyle = C.cyan;
            c.lineWidth = 1.2;
            c.strokeRect(x + 0.6, y + 0.6, width - 1.2, h - 1.2);
            put(b.k.toUpperCase(), x + 10, y + h / 2, st.small, C.cyan, 700, FONT);
            put(`${b.v}  ▸`, x + width - 10, y + h / 2, st.body, C.white, 400, SANS, 'right');
            keys.push({ x, y, w: width, h, id: `link:${b.href}` });
          },
        });
        break;
      }
      case 'gap':
        items.push({ h: b.h ?? 10, draw: () => {} });
        break;
    }
  }
  return items;
}

function paginate(items: Item[], height: number): Item[][] {
  const pages: Item[][] = [[]];
  let y = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i]!;
    // Keep a heading with what follows it.
    const need = it.keep && items[i + 1] ? it.h + items[i + 1]!.h : it.h;
    if (y + need > height && pages[pages.length - 1]!.length) {
      pages.push([]);
      y = 0;
      if (it.h <= 10 && !it.keep) continue; // no gap at the top of a page
    }
    pages[pages.length - 1]!.push(it);
    y += it.h;
  }
  return pages.filter((p, i) => p.length || i === 0);
}

// ---------------------------------------------------------------------------
// A display with an overview and detail pages

export abstract class PageDisplay extends Display {
  readonly interval: number = 100;
  protected now = 0;
  private detail = false;
  private page = 0;
  private pages: Item[][] | null = null;
  /** Hover: content drawn 25% brighter (set by the cockpit). */
  constructor(
    id: string,
    readonly label: string,
    width: number,
    height: number,
    protected readonly style: PageStyle,
  ) {
    super(id, width, height, 2);
  }

  get detailed(): boolean {
    return this.detail;
  }

  get pageCount(): number {
    return this.pages?.length ?? 1;
  }

  setDetail(on: boolean): void {
    if (on === this.detail) return;
    this.detail = on;
    this.page = 0;
    this.invalidate();
  }

  turn(by: number): boolean {
    if (!this.detail) return false;
    const n = this.pages?.length ?? 1;
    const p = Math.min(n - 1, Math.max(0, this.page + by));
    if (p === this.page) return false;
    this.page = p;
    this.invalidate();
    return true;
  }

  override update(d: FlightData, sim: FlightSimulation, now: number): void {
    this.now = now;
    super.update(d, sim, now);
  }

  /** The content, as blocks, for the detail pages. */
  protected abstract blocks(): Block[];
  /** The overview: the instrument-style face. */
  protected abstract overview(d: FlightData, sim: FlightSimulation): void;

  protected draw(d: FlightData, sim: FlightSimulation): void {
    this.keys = [];
    if (this.detail) this.drawDetail();
    else this.overview(d, sim);
  }

  private drawDetail(): void {
    const g = this.g;
    const st = this.style;
    this.clear();
    const inner = this.width - st.pad * 2;
    this.pages ??= paginate(layout(g, this.blocks(), inner, st), this.height - st.head - st.foot - st.pad);
    const n = this.pages.length;
    this.page = Math.min(this.page, n - 1);
    // Title bar
    g.fillStyle = '#06130b';
    g.fillRect(0, 0, this.width, st.head);
    g.fillStyle = C.green;
    g.fillRect(0, st.head - 1.5, this.width, 1.5);
    this.text(this.label, st.pad, st.head / 2, C.cyan, st.small + 1, 'left', 700);
    this.text(n > 1 ? `PAGE ${this.page + 1}/${n}` : 'PAGE 1/1', this.width - st.pad, st.head / 2, C.grey, st.small, 'right');
    // Content
    let y = st.head + st.pad * 0.6;
    for (const it of this.pages[this.page]!) {
      it.draw(g, st.pad, y, this.keys);
      y += it.h;
    }
    // Softkeys along the bottom edge
    const fy = this.height - st.foot;
    g.fillStyle = '#050c08';
    g.fillRect(0, fy, this.width, st.foot);
    g.fillStyle = C.dim;
    g.fillRect(0, fy, this.width, 1.5);
    const kw = this.width / 3;
    const soft = (i: number, label: string, on: boolean, id: string) => {
      this.text(label, kw * i + kw / 2, fy + st.foot / 2, on ? C.green : '#24432f', st.small + 1, 'center', 700);
      if (on) this.keys.push({ x: kw * i, y: fy, w: kw, h: st.foot, id });
      if (i > 0) {
        g.fillStyle = C.dim;
        g.fillRect(kw * i, fy + 6, 1.5, st.foot - 12);
      }
    };
    soft(0, '◂ PREV', this.page > 0, 'prev');
    soft(1, '✕ BACK', true, 'back');
    soft(2, 'NEXT ▸', this.page < n - 1, 'next');
  }

  /** A label bar across the top of the overview, with a cue to open it. */
  protected labelBar(right = '▸ OPEN'): void {
    const g = this.g;
    const h = this.style.head;
    g.fillStyle = '#06130b';
    g.fillRect(0, 0, this.width, h);
    g.fillStyle = C.green;
    g.fillRect(0, h - 1.5, this.width, 1.5);
    this.text(this.label, 10, h / 2, C.cyan, this.style.small + 1, 'left', 700);
    this.text(right, this.width - 10, h / 2, C.grey, this.style.small, 'right');
  }

  /** Rows in fixed columns, MILCOM style. */
  protected table(y: number, cols: number[], head: string[], rows: string[][], rowH = 24, size = 14): void {
    const g = this.g;
    head.forEach((h, i) => this.text(h, cols[i]!, y, C.grey, size - 3, 'left', 700));
    g.fillStyle = C.dim;
    g.fillRect(8, y + 10, this.width - 16, 1);
    rows.forEach((r, k) => {
      const ry = y + 23 + k * rowH;
      r.forEach((cell, i) => this.text(cell, cols[i]!, ry, i === 0 ? C.green : C.white, size));
    });
  }
}

const HDD: PageStyle = { pad: 22, head: 34, foot: 40, body: 15, small: 12, heading: 17 };
const AMU: PageStyle = { pad: 16, head: 30, foot: 34, body: 14, small: 11, heading: 15 };

// ---------------------------------------------------------------------------
// HDD 1, in front of the captain: about me, as a navigation display (Fig. 14-4)

export class AboutDisplay extends PageDisplay {
  constructor() {
    super('about', 'ND · ABOUT', 480, 640, HDD);
  }

  protected overview(): void {
    const g = this.g;
    this.clear();
    // Data in the corners, as on the C-130J's navigation display
    this.text('NAME', 14, 22, C.grey, 11, 'left', 700);
    this.text(profile.name.toUpperCase(), 14, 40, C.white, 16, 'left', 700);
    this.text('ROLE', 14, 62, C.grey, 11, 'left', 700);
    this.text('SOFTWARE ENGINEER', 14, 80, C.white, 14);
    this.text('BASE', this.width - 14, 22, C.grey, 11, 'right', 700);
    this.text('BOSTON  KBOS', this.width - 14, 40, C.white, 14, 'right');
    this.text('MS CS', this.width - 14, 62, C.grey, 11, 'right', 700);
    this.text('NORTHEASTERN', this.width - 14, 80, C.white, 14, 'right');
    // Compass rose and dashed range rings
    const cx = 240;
    const cy = 330;
    const R = 182;
    g.strokeStyle = C.green;
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.stroke();
    for (let k = 0; k < 72; k++) {
      const a = (k * 5 * Math.PI) / 180;
      const r0 = k % 6 === 0 ? R - 14 : k % 2 === 0 ? R - 8 : R - 5;
      g.beginPath();
      g.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0);
      g.lineTo(cx + Math.sin(a) * R, cy - Math.cos(a) * R);
      g.stroke();
    }
    ['N', '03', '06', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'].forEach((l, k) => {
      const a = (k * 30 * Math.PI) / 180;
      this.text(l, cx + Math.sin(a) * (R - 28), cy - Math.cos(a) * (R - 28), C.white, 13, 'center');
    });
    g.setLineDash([6, 6]);
    g.strokeStyle = C.dim;
    for (const f of [0.33, 0.66]) {
      g.beginPath();
      g.arc(cx, cy, R * f, 0, Math.PI * 2);
      g.stroke();
    }
    g.setLineDash([]);
    // The route so far: Shanghai, Beijing, Chicago, Boston
    const stops: [string, string, number, number][] = [
      ['ZSPD', 'SHANGHAI', -0.62, 0.36],
      ['ZBAA', 'BEIJING', -0.42, -0.3],
      ['KORD', 'CHICAGO', 0.26, -0.48],
      ['KBOS', 'BOSTON', 0.52, 0.1],
    ];
    g.strokeStyle = C.magenta;
    g.lineWidth = 2.5;
    g.beginPath();
    stops.forEach(([, , x, y], i) => (i ? g.lineTo(cx + x * R, cy + y * R) : g.moveTo(cx + x * R, cy + y * R)));
    g.stroke();
    stops.forEach(([code, city, x, y], i) => {
      const px = cx + x * R;
      const py = cy + y * R;
      g.fillStyle = C.bg;
      g.strokeStyle = i === stops.length - 1 ? C.green : C.magenta;
      g.beginPath();
      g.arc(px, py, 7, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      this.text(code, px + 12, py - 8, C.white, 13, 'left', 700);
      this.text(city, px + 12, py + 9, C.grey, 11);
    });
    // Own ship at Boston
    g.fillStyle = C.green;
    const ox = cx + 0.52 * R;
    const oy = cy + 0.1 * R;
    g.beginPath();
    g.moveTo(ox, oy - 11);
    g.lineTo(ox + 7, oy + 8);
    g.lineTo(ox - 7, oy + 8);
    g.closePath();
    g.fill();
    // Bottom data bar
    g.fillStyle = C.dim;
    g.fillRect(0, 548, this.width, 1.5);
    this.text('RNG', 34, 566, C.grey, 11, 'center', 700);
    this.text('7000', 34, 586, C.white, 14, 'center');
    this.text('MANDARIN · ENGLISH', 240, 566, C.grey, 11, 'center', 700);
    this.text('N42°21.6  W071°03.5', 240, 586, C.white, 14, 'center');
    this.text('BIO ▸', this.width - 14, 576, C.green, 14, 'right', 700);
    this.text('CLICK FOR THE FULL BIO · EDUCATION · ROLES SOUGHT', 240, 618, C.grey, 10, 'center');
  }

  protected blocks(): Block[] {
    const b: Block[] = [{ t: 'section', text: 'About' }];
    for (const p of aboutText) b.push({ t: 'p', text: p });
    b.push({ t: 'gap' }, { t: 'section', text: 'At a glance' });
    for (const f of facts) b.push({ t: 'kv', k: f.label, v: f.value });
    b.push({ t: 'gap' }, { t: 'section', text: 'What I’m looking for' }, { t: 'h', text: lookingFor.role });
    b.push({ t: 'chips', items: lookingFor.domains }, { t: 'p', text: 'Also interested in:', dim: true }, { t: 'chips', items: lookingFor.more });
    b.push({ t: 'p', text: lookingFor.also, dim: true });
    b.push({ t: 'gap' }, { t: 'section', text: 'Education' });
    for (const e of education) b.push({ t: 'h', text: e.credential, sub: `${e.school}${e.note ? ` · ${e.note}` : ''}`, right: e.years.replace(/ – /g, '–') });
    return b;
  }
}

// ---------------------------------------------------------------------------
// HDD 2: experience, as a log on a tape

export class ExperienceDisplay extends PageDisplay {
  constructor() {
    super('experience', 'LOG · EXPERIENCE', 480, 640, HDD);
  }

  protected overview(): void {
    const g = this.g;
    this.clear();
    this.labelBar();
    // A year tape down the left side, like an altitude tape, with each role against it
    const top = 56;
    const bottom = 600;
    const y0 = 2013.5;
    const y1 = 2026.8;
    const Y = (ym: string) => {
      const v = Number(ym.slice(0, 4)) + (Number(ym.slice(5, 7)) - 1) / 12;
      return bottom - ((v - y0) / (y1 - y0)) * (bottom - top);
    };
    g.fillStyle = '#04100a';
    g.fillRect(14, top, 64, bottom - top);
    g.strokeStyle = C.dim;
    g.strokeRect(14.5, top + 0.5, 63, bottom - top - 1);
    for (let y = 2014; y <= 2026; y++) {
      const py = Y(`${y}-01`);
      g.fillStyle = C.grey;
      g.fillRect(62, py, 16, 1.5);
      if (y % 2 === 0) this.text(String(y), 22, py, C.white, 13);
    }
    const roles = experience.slice(0, 7);
    roles.forEach((r, i) => {
      const ya = Y(r.start);
      const yb = r.end ? Y(r.end) : top;
      g.fillStyle = i === 0 ? C.green : C.cyan;
      g.fillRect(84 + (i % 2) * 6, yb, 4, Math.max(3, ya - yb));
    });
    // Role list
    const list = experience.slice(0, 7);
    list.forEach((r, i) => {
      const y = 76 + i * 72;
      this.text(`${mon(r.start)} – ${r.end ? mon(r.end) : 'NOW'}`, 108, y, C.amber, 12, 'left');
      this.text((ORG[r.org] ?? r.org.toUpperCase()).slice(0, 22), 108, y + 20, C.green, 15, 'left', 700);
      const t = r.title.replace(/ \(.*\)/, '').toUpperCase();
      this.text(t.length > 32 ? `${t.slice(0, 31)}…` : t, 108, y + 40, C.white, 12);
    });
  }

  protected blocks(): Block[] {
    const b: Block[] = [{ t: 'section', text: 'Experience' }];
    for (const r of experience) {
      b.push({ t: 'h', text: r.title, sub: `${r.org}${r.location ? ` · ${r.location}` : ''}`, right: formatRange(r).toUpperCase() });
      for (const h of r.highlights) b.push({ t: 'li', text: h });
      b.push({ t: 'gap', h: 12 });
    }
    b.push({ t: 'section', text: 'Teaching, robotics and hardware' });
    for (const x of beyond) {
      b.push({ t: 'h', text: x.title, sub: x.source });
      b.push({ t: 'p', text: x.body });
    }
    if (additional.length) {
      b.push({ t: 'gap' }, { t: 'section', text: 'Also' });
      for (const a of additional) b.push({ t: 'kv', k: a.year, v: `${a.title}, ${a.org} (${a.location})` });
    }
    return b;
  }
}

// ---------------------------------------------------------------------------
// HDD 3: projects, as contacts on a tactical radar

export class ProjectsDisplay extends PageDisplay {
  private readonly glow: number[];
  readonly interval = 66;
  constructor(private readonly projects: PortfolioProject[]) {
    super('projects', 'RADAR · PROJECTS', 480, 640, HDD);
    this.glow = projects.map(() => 0);
  }

  // Golden-angle spiral. The 1.98 rad start keeps ten contacts' callsigns clear of each
  // other's symbols and of own ship; check the radar again when projects are added.
  private position(i: number): { a: number; r: number } {
    return { a: (i * 137.508 * Math.PI) / 180 + 1.98, r: 0.34 + 0.56 * ((i * 0.618) % 1) };
  }

  protected overview(): void {
    const g = this.g;
    this.clear();
    this.labelBar();
    const cx = 240;
    const cy = 262;
    const R = 196;
    g.strokeStyle = C.dim;
    g.lineWidth = 1.5;
    for (let k = 1; k <= 4; k++) {
      g.beginPath();
      g.arc(cx, cy, (R * k) / 4, 0, Math.PI * 2);
      g.stroke();
    }
    for (let k = 0; k < 36; k++) {
      const a = (k * 10 * Math.PI) / 180;
      const r0 = k % 9 === 0 ? R - 14 : R - 7;
      g.beginPath();
      g.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0);
      g.lineTo(cx + Math.sin(a) * R, cy - Math.cos(a) * R);
      g.stroke();
    }
    ['N', 'E', 'S', 'W'].forEach((l, k) => this.text(l, cx + Math.sin((k * Math.PI) / 2) * (R + 14), cy - Math.cos((k * Math.PI) / 2) * (R + 14), C.grey, 13, 'center'));
    this.text('RNG 40', 18, 52, C.grey, 12);
    this.text('MAP', this.width - 18, 52, C.grey, 12, 'right');
    const sweep = (this.now * 0.0011) % (Math.PI * 2);
    for (let k = 0; k < 24; k++) {
      const a0 = sweep - (k + 1) * 0.035;
      g.fillStyle = `rgba(61,255,115,${0.16 * (1 - k / 24)})`;
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, R, a0 - Math.PI / 2, a0 + 0.036 - Math.PI / 2);
      g.closePath();
      g.fill();
    }
    g.strokeStyle = C.green;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.sin(sweep) * R, cy - Math.cos(sweep) * R);
    g.stroke();
    this.projects.forEach((p, i) => {
      const { a, r } = this.position(i);
      const behind = (((sweep - a) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      this.glow[i] = behind < 0.12 ? 1 : Math.max(0.3, this.glow[i]! * 0.985);
      const x = cx + Math.sin(a) * r * R;
      const y = cy - Math.cos(a) * r * R;
      g.globalAlpha = this.glow[i]!;
      g.strokeStyle = p.kind === 'Professional' ? C.cyan : C.green;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, y - 7);
      g.lineTo(x + 7, y);
      g.lineTo(x, y + 7);
      g.lineTo(x - 7, y);
      g.closePath();
      g.stroke();
      this.text(callsign(p), x + 11, y - 9, C.white, 12);
      g.globalAlpha = 1;
    });
    g.fillStyle = C.green;
    g.beginPath();
    g.moveTo(cx, cy - 9);
    g.lineTo(cx + 6, cy + 7);
    g.lineTo(cx - 6, cy + 7);
    g.closePath();
    g.fill();
    const rows = this.projects.slice(0, 4).map((p) => [callsign(p), p.kind.toUpperCase().slice(0, 4), p.stack[0]!.toUpperCase().slice(0, 12)]);
    this.table(482, [14, 140, 236], ['CALLSIGN', 'TYPE', 'STACK'], rows, 25, 14);
    this.text(`CONTACTS ${this.projects.length}`, this.width - 14, 482, C.green, 12, 'right', 700);
  }

  protected blocks(): Block[] {
    const b: Block[] = [{ t: 'section', text: 'Projects' }];
    for (const p of this.projects) {
      b.push({ t: 'h', text: p.title, sub: `${p.kind} · ${p.stack.slice(0, 4).join(', ')}`, right: p.period });
      if (p.summary) b.push({ t: 'p', text: p.summary });
      const main = p.primary ?? (p.href ? undefined : p.links?.[0]);
      if (main) b.push({ t: 'link', k: main.label, v: linkName(main.href), href: main.href });
      if (p.href) b.push({ t: 'link', k: 'Case study', v: callsign(p), href: p.href });
      b.push({ t: 'gap', h: 12 });
    }
    return b;
  }
}

// ---------------------------------------------------------------------------
// The avionics management units on the glareshield (Fig. 1-2, item 3)

abstract class AmuDisplay extends PageDisplay {
  readonly interval: number = 250;
  constructor(id: string, label: string) {
    super(id, label, 400, 316, AMU);
  }

  protected rows(rows: [string, string][], y0 = 46, step = 42): void {
    rows.forEach(([k, v], i) => {
      const y = y0 + i * step;
      this.text(k, 14, y, C.cyan, 11, 'left', 700);
      this.text(v, 14, y + 18, C.white, 15);
    });
  }
}

/** AMU 1: how to reach me. */
export class ContactDisplay extends AmuDisplay {
  constructor() {
    super('contact', 'AMU 1 · CONTACT');
  }
  protected overview(): void {
    this.clear();
    this.labelBar();
    this.rows([
      ['EMAIL', profile.email],
      ['LINKEDIN', '/in/jonathanjiwu'],
      ['GITHUB', '/JonathanJiWu'],
      ['BASE', `${profile.location.toUpperCase()}`],
    ]);
    this.text('RÉSUMÉ ON REQUEST', 14, 296, C.grey, 11, 'left', 700);
  }
  protected blocks(): Block[] {
    return [
      { t: 'section', text: 'Contact' },
      { t: 'link', k: 'Email', v: profile.email, href: `mailto:${profile.email}` },
      { t: 'link', k: 'LinkedIn', v: 'jonathanjiwu', href: profile.links.linkedin },
      { t: 'link', k: 'GitHub', v: 'JonathanJiWu', href: profile.links.github },
      { t: 'link', k: 'Writing', v: 'Critical Bits', href: profile.links.writing },
      { t: 'p', text: `Based in ${profile.location}. My résumé is available on request.`, dim: true },
    ];
  }
}

/** AMU 2: skills, as systems. */
export class SkillsDisplay extends AmuDisplay {
  constructor() {
    super('skills', 'AMU 2 · SKILLS');
  }
  protected overview(): void {
    this.clear();
    this.labelBar();
    const pick = (group: string, n: number) => (skills.find((s) => s.group === group)?.items ?? []).slice(0, n).map((s) => s.replace(/ \(.*\)/, '').toUpperCase());
    const rows: [string, string][] = [
      ['PROGRAMMING', pick('Programming', 3).join(' · ')],
      ['SIM & GRAPHICS', pick('Simulation & graphics', 3).join(' · ')],
      ['ENGINEERING', (skills.find((s) => s.group === 'Engineering')?.items[0] ?? '').toUpperCase().slice(0, 30)],
      ['WORKFLOW', pick('Workflow', 3).join(' · ')],
    ];
    this.rows(rows);
    this.text('● SYSTEMS ON', 386, 296, C.green, 11, 'right', 700);
  }
  protected blocks(): Block[] {
    const b: Block[] = [{ t: 'section', text: 'Skills' }];
    for (const s of skills) b.push({ t: 'h', text: s.group }, { t: 'chips', items: s.items });
    return b;
  }
}

/** AMU 3: how I work. */
export class StrengthsDisplay extends AmuDisplay {
  constructor() {
    super('strengths', 'AMU 3 · STRENGTHS');
  }
  protected overview(): void {
    this.clear();
    this.labelBar();
    strengths.slice(0, 8).forEach((s, i) => {
      const y = 50 + i * 30;
      this.g.fillStyle = C.green;
      this.g.fillRect(16, y - 3, 6, 6);
      this.text(s.title.toUpperCase(), 32, y, C.white, 13);
    });
  }
  protected blocks(): Block[] {
    const b: Block[] = [{ t: 'section', text: 'What I’m good at' }];
    for (const s of strengths) b.push({ t: 'h', text: s.title }, { t: 'p', text: s.body, dim: true });
    return b;
  }
}

/** AMU 4: interests. */
export class InterestsDisplay extends AmuDisplay {
  constructor() {
    super('interests', 'AMU 4 · INTERESTS');
  }
  protected overview(): void {
    this.clear();
    this.labelBar();
    interests.forEach((s, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const label = `◆ ${s.toUpperCase()}`;
      // A long interest steps down in size so it stays inside its column (186 units wide).
      this.g.font = `400 13px ${FONT}`;
      const w = this.g.measureText(label).width;
      const size = w > 186 ? Math.max(10, Math.floor((13 * 186) / w)) : 13;
      this.text(label, 16 + col * 190, 56 + row * 38, i % 3 === 0 ? C.green : C.white, size);
    });
  }
  protected blocks(): Block[] {
    return [
      { t: 'section', text: 'Interests' },
      { t: 'chips', items: interests },
      { t: 'p', text: 'Space and science fiction, movies and games, hardware, rock music, history, and the stories cultures tell.', dim: true },
    ];
  }
}

// ---------------------------------------------------------------------------
// The keypad units on the center console (Fig. 1-3, item 5)

/** CNI-MU, first officer's side: education, as a flight plan. */
export class EducationDisplay extends PageDisplay {
  readonly interval = 500;
  constructor() {
    super('education', 'CNI · EDUCATION', 400, 272, AMU);
  }
  protected overview(): void {
    this.clear();
    this.labelBar();
    const short: Record<string, string> = {
      'Northeastern University': 'NORTHEASTERN',
      'Per Scholas': 'PER SCHOLAS',
      'Illinois Institute of Technology': 'ILLINOIS TECH',
      'Shanghai Normal University': 'SHANGHAI NORMAL',
    };
    education.slice(0, 5).forEach((e, i) => {
      const y = 50 + i * 42;
      this.text(e.credential.toUpperCase().replace('MASTER OF PUBLIC ADMINISTRATION', 'MPA').replace('CERTIFICATE, ', 'CERT ').slice(0, 26), 14, y, C.white, 13);
      this.text(short[e.school] ?? e.school.toUpperCase(), 14, y + 17, C.green, 11, 'left', 700);
      this.text(e.years.replace(/ – /g, '–'), 386, y, C.amber, 11, 'right');
    });
  }
  protected blocks(): Block[] {
    const b: Block[] = [{ t: 'section', text: 'Education' }];
    for (const e of education) b.push({ t: 'h', text: e.credential, sub: `${e.school}${e.note ? ` · ${e.note}` : ''}`, right: e.years.replace(/ – /g, '–') });
    return b;
  }
}

/** A destination the CNI-MU lists (filled in by the scene). */
export interface DestinationLine {
  id: string;
  name: string;
  where: string;
  airport: string;
  distanceKm: number;
  hours: number;
}

/** CNI-MU, captain's side: where to fly next. Every line is a line-select key. */
export class DestinationsDisplay extends Display {
  readonly interval = 300;
  private list: DestinationLine[] = [];
  private here = '';
  constructor() {
    super('destinations', 400, 272, 2);
  }
  set(list: DestinationLine[], here: string): void {
    this.list = list;
    this.here = here;
    this.invalidate();
  }
  protected draw(): void {
    const g = this.g;
    this.clear();
    g.fillStyle = '#06130b';
    g.fillRect(0, 0, this.width, 30);
    g.fillStyle = C.green;
    g.fillRect(0, 28.5, this.width, 1.5);
    this.text('CNI · DESTINATIONS', 12, 15, C.cyan, 12, 'left', 700);
    this.text(`FROM ${this.here}`, this.width - 12, 15, C.grey, 11, 'right');
    this.keys = [];
    const rowH = 32;
    this.list.slice(0, 7).forEach((d, i) => {
      const y = 36 + i * rowH;
      g.fillStyle = i % 2 ? 'rgba(61,255,115,0.04)' : 'transparent';
      g.fillRect(0, y, this.width, rowH);
      this.text(`${i + 1}◂`, 10, y + rowH / 2, C.cyan, 11, 'left', 700);
      this.text(d.name.toUpperCase(), 36, y + 11, C.white, 13, 'left', 700);
      this.text(`${d.airport} · ${d.where.toUpperCase()}`, 36, y + 25, C.grey, 9.5);
      this.text(`${d.distanceKm.toLocaleString('en-US')} KM`, this.width - 12, y + 11, C.amber, 11, 'right');
      const m = Math.round(d.hours * 60);
      this.text(m < 60 ? `${m} MIN` : `${Math.floor(m / 60)}H${String(m % 60).padStart(2, '0')}`, this.width - 12, y + 25, C.grey, 10, 'right');
      this.keys.push({ x: 0, y, w: this.width, h: rowH, id: `dest:${d.id}` });
    });
  }
}

// ---------------------------------------------------------------------------
// The head-up display: flight symbols, and who this is. Drawn on clear glass.

export class HudDisplay extends Display {
  readonly interval = 66;
  constructor() {
    super('intro', 640, 480);
  }
  protected draw(d: FlightData): void {
    const g = this.g;
    g.clearRect(0, 0, this.width, this.height);
    const col = 'rgba(80,255,130,0.95)';
    g.strokeStyle = col;
    g.fillStyle = col;
    g.lineWidth = 2.5;
    g.shadowColor = 'rgba(61,255,115,0.8)';
    g.shadowBlur = 6;
    const cx = 320;
    const cy = 180;
    const ppd = 9;
    g.save();
    g.translate(cx, cy);
    g.rotate((-d.bank * Math.PI) / 180);
    const py = d.pitch * ppd;
    g.beginPath();
    g.moveTo(-250, py);
    g.lineTo(-40, py);
    g.moveTo(40, py);
    g.lineTo(250, py);
    g.stroke();
    for (const p of [-10, -5, 5, 10]) {
      const y = py - p * ppd;
      g.setLineDash(p < 0 ? [8, 6] : []);
      g.beginPath();
      g.moveTo(-90, y);
      g.lineTo(-40, y);
      g.moveTo(40, y);
      g.lineTo(90, y);
      g.stroke();
      g.setLineDash([]);
      this.text(String(Math.abs(p)), -100, y, col, 14, 'right');
    }
    g.restore();
    const fy = cy + (d.pitch - d.fpa) * ppd;
    g.beginPath();
    g.arc(cx, fy, 9, 0, Math.PI * 2);
    g.moveTo(cx - 22, fy);
    g.lineTo(cx - 9, fy);
    g.moveTo(cx + 9, fy);
    g.lineTo(cx + 22, fy);
    g.moveTo(cx, fy - 9);
    g.lineTo(cx, fy - 17);
    g.stroke();
    g.strokeRect(36, cy - 16, 84, 32);
    g.strokeRect(this.width - 128, cy - 16, 96, 32);
    this.text(String(Math.round(d.ias)).padStart(3, ' '), 78, cy + 1, col, 20, 'center', 700);
    this.text(String(Math.round(d.altitude / 10) * 10), this.width - 80, cy + 1, col, 20, 'center', 700);
    this.text(String(Math.round(d.heading) % 360).padStart(3, '0'), cx, 26, col, 18, 'center', 700);
    g.shadowBlur = 8;
    this.text(profile.name.toUpperCase(), cx, 392, col, 32, 'center', 700);
    this.text('SOFTWARE ENGINEER · SIMULATION', cx, 428, col, 16, 'center');
    g.shadowBlur = 0;
    this.text('MOVE TO LOOK · CLICK A DISPLAY', cx, 462, 'rgba(80,255,130,0.7)', 13, 'center');
  }
}
