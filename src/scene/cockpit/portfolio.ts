import type { FlightData } from '../../sim/flightData';
import type { FlightSimulation } from '../../sim/simulation';
import { education, experience, profile, skills } from '../../data/profile';
import { C, Display, Eicas, FONT, Nd, Pfd } from './displays';

/**
 * The portfolio's displays. Each looks like the instrument it stands in for (a primary
 * flight display, a radar, a moving map, an engine page, a keypad unit) and carries two
 * clues to what it holds: a label bar across the top and a short preview of its content
 * underneath. Clicking one leans the camera in and opens the full content as page text
 * (see CockpitPanels.astro), so nothing is read off a texture.
 */

/** A project as the radar shows it; the page passes these in from the content collection. */
export interface PortfolioProject {
  slug: string;
  title: string;
  kind: string;
  period: string;
  stack: string[];
}

/** Shared switches the annunciator panel shows and toggles. */
export interface Toggles {
  clicks: boolean;
  engines: boolean;
}

const SHORT: Record<string, string> = {
  'c130j-pneumatics': 'MILVIZ',
  'flight-portfolio': 'JONDEV',
  'isles-of-resistance': 'ISLES',
  'cyberpunk-2d77': 'CYB2D',
  eyelevel: 'EYELVL',
  'star-system': 'STARS',
  'motion-simulation': 'MOTION',
  'pong-cpp-raylib': 'PONG',
  vector3d: 'VEC3D',
};
const callsign = (p: PortfolioProject) => SHORT[p.slug] ?? p.slug.replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase();
const yy = (ym: string) => ym.slice(2, 4);
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const mon = (ym: string) => `${MON[Number(ym.slice(5, 7)) - 1]}${yy(ym)}`;
const ORG: Record<string, string> = {
  'Military Visualizations Inc.': 'MILVIZ',
  'Heath Extended Day Program': 'HEATH',
  'Vinci STEAM Education': 'VINCI',
  DataAnnotation: 'DATAANNOT',
  'FY International': 'FY INTL',
};

/** The common frame: a label bar, then the instrument or page, then a preview strip. */
abstract class PortfolioDisplay extends Display {
  readonly interval: number = 100;
  protected now = 0;
  constructor(
    id: string,
    readonly label: string,
    width: number,
    height: number,
  ) {
    super(id, width, height);
  }

  override update(d: FlightData, sim: FlightSimulation, now: number): void {
    this.now = now;
    super.update(d, sim, now);
  }

  protected labelBar(): void {
    const g = this.g;
    g.fillStyle = '#06130b';
    g.fillRect(0, 0, this.width, 34);
    g.fillStyle = C.green;
    g.fillRect(0, 33, this.width, 1.5);
    this.text(this.label, 12, 18, C.cyan, 17, 'left', 700);
    this.text('▸ OPEN', this.width - 12, 18, C.grey, 14, 'right');
  }

  /** A header row and rows of cells in fixed columns, MILCOM style. */
  protected table(y: number, cols: number[], head: string[], rows: string[][], rowH = 25, size = 15): void {
    const g = this.g;
    head.forEach((h, i) => this.text(h, cols[i]!, y, C.grey, 12, 'left', 700));
    g.fillStyle = C.dim;
    g.fillRect(8, y + 11, this.width - 16, 1);
    rows.forEach((r, k) => {
      const ry = y + 24 + k * rowH;
      r.forEach((cell, i) => this.text(cell, cols[i]!, ry, i === 0 ? C.green : C.white, size));
      g.fillStyle = 'rgba(61,255,115,0.08)';
      g.fillRect(8, ry + rowH / 2 - 1, this.width - 16, 1);
    });
  }
}

/** An instrument from displays.ts drawn into the top of a portrait display. */
abstract class InstrumentDisplay extends PortfolioDisplay {
  constructor(
    id: string,
    label: string,
    protected readonly inner: Display,
  ) {
    super(id, label, 480, 640);
  }

  protected draw(d: FlightData, sim: FlightSimulation): void {
    this.clear();
    this.inner.update(d, sim, this.now);
    this.g.drawImage(this.inner.canvas, 0, 36, 480, 480);
    this.labelBar();
    this.preview();
  }

  protected abstract preview(): void;

  override dispose(): void {
    this.inner.dispose();
    super.dispose();
  }
}

/** Primary flight display: the live attitude and tapes, with the career log beneath. */
export class ExperienceDisplay extends InstrumentDisplay {
  constructor() {
    super('experience', 'PFD · EXPERIENCE', new Pfd());
  }
  protected preview(): void {
    const rows = experience.slice(0, 4).map((r) => [`${mon(r.start)}-${r.end ? mon(r.end) : 'NOW'}`, ORG[r.org] ?? r.org.toUpperCase().slice(0, 9)]);
    this.table(530, [14, 210], ['PERIOD', 'OPERATOR'], rows, 24, 15);
  }
}

/** Navigation display: the live moving map, with the route of a life beneath. */
export class AboutDisplay extends InstrumentDisplay {
  constructor() {
    super('about', 'ND · ABOUT', new Nd());
  }
  protected preview(): void {
    const g = this.g;
    const stops = [
      ['ZSPD', 'SHANGHAI'],
      ['ZBAA', 'BEIJING'],
      ['KORD', 'CHICAGO'],
      ['KBOS', 'BOSTON'],
    ];
    this.text('ROUTE', 14, 538, C.grey, 12, 'left', 700);
    const x0 = 30;
    const step = (this.width - 60) / (stops.length - 1);
    g.strokeStyle = C.magenta;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x0, 572);
    g.lineTo(x0 + step * (stops.length - 1), 572);
    g.stroke();
    stops.forEach(([code, city], i) => {
      const x = x0 + step * i;
      g.fillStyle = i === stops.length - 1 ? C.green : C.bg;
      g.strokeStyle = i === stops.length - 1 ? C.green : C.magenta;
      g.beginPath();
      g.moveTo(x, 564);
      g.lineTo(x + 8, 572);
      g.lineTo(x, 580);
      g.lineTo(x - 8, 572);
      g.closePath();
      g.fill();
      g.stroke();
      this.text(code!, x, 598, C.white, 14, 'center');
      this.text(city!, x, 618, C.grey, 11, 'center');
    });
  }
}

/** Engine and systems display: the live engine gauges, with the skills as systems beneath. */
export class SkillsDisplay extends InstrumentDisplay {
  constructor() {
    super('skills', 'ENG/SYS · SKILLS', new Eicas());
  }
  protected preview(): void {
    const pick = (group: string, n: number) => (skills.find((s) => s.group === group)?.items ?? []).slice(0, n).map((s) => s.replace(/ \(.*\)/, '').toUpperCase());
    const rows = [
      ['PROG', pick('Programming', 4).join(' · ')],
      ['SIM', pick('Simulation & graphics', 3).join(' · ')],
      ['WORK', pick('Workflow', 3).join(' · ')],
    ];
    this.table(530, [14, 84], ['SYS', 'STATUS ● ON'], rows, 24, 13);
  }
}

/** The tactical radar: a sweep with each project as a contact, and the contact list. */
export class ProjectsDisplay extends PortfolioDisplay {
  private readonly glow: number[];
  constructor(private readonly projects: PortfolioProject[]) {
    super('projects', 'RADAR · PROJECTS', 480, 640);
    this.glow = projects.map(() => 0);
  }

  private position(i: number): { a: number; r: number } {
    return { a: (i * 137.508 * Math.PI) / 180 + 0.4, r: 0.34 + 0.56 * ((i * 0.618) % 1) };
  }

  protected draw(): void {
    const g = this.g;
    this.clear();
    this.labelBar();
    const cx = 240;
    const cy = 262;
    const R = 196;
    // Range rings, azimuth ticks and the cardinal labels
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

    // The sweep and its fading wedge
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

    // Contacts glow as the sweep passes and fade after it
    this.projects.forEach((p, i) => {
      const { a, r } = this.position(i);
      const behind = (((sweep - a) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      this.glow[i] = behind < 0.12 ? 1 : Math.max(0.28, this.glow[i]! * 0.985);
      const x = cx + Math.sin(a) * r * R;
      const y = cy - Math.cos(a) * r * R;
      const lit = this.glow[i]!;
      g.globalAlpha = lit;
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
    // Own ship
    g.fillStyle = C.green;
    g.beginPath();
    g.moveTo(cx, cy - 9);
    g.lineTo(cx + 6, cy + 7);
    g.lineTo(cx - 6, cy + 7);
    g.closePath();
    g.fill();

    // The contact list
    const rows = this.projects.slice(0, 4).map((p) => [callsign(p), p.kind.toUpperCase().slice(0, 4), p.stack[0]!.toUpperCase().slice(0, 12)]);
    this.table(482, [14, 140, 236], ['CALLSIGN', 'TYPE', 'STACK'], rows, 25, 14);
    this.text(`CONTACTS ${this.projects.length}`, this.width - 14, 482, C.green, 12, 'right', 700);
  }
}

/** A keypad unit (CNI-MU style): a page of lines above a lit keypad. */
abstract class KeypadDisplay extends PortfolioDisplay {
  readonly interval: number = 250;
  constructor(id: string, label: string, private readonly title: string) {
    super(id, label, 400, 560);
  }

  protected abstract lines(): [string, string, string?][];

  protected draw(): void {
    const g = this.g;
    g.fillStyle = '#0b0d0c';
    g.fillRect(0, 0, this.width, this.height);
    this.labelBar();
    // Screen
    g.fillStyle = C.bg;
    g.fillRect(16, 44, this.width - 32, 270);
    g.strokeStyle = C.dim;
    g.strokeRect(16, 44, this.width - 32, 270);
    this.text(this.title, this.width / 2, 62, C.white, 17, 'center', 700);
    this.lines().forEach(([k, v, sub], i) => {
      const y = 96 + i * 42;
      this.text(k, 26, y, C.cyan, 12);
      this.text(v, 26, y + 16, C.green, 15);
      if (sub) this.text(sub, this.width - 26, y + 16, C.grey, 12, 'right');
    });
    // Line-select keys on both sides of the screen
    for (let i = 0; i < 5; i++) {
      for (const x of [4, this.width - 12]) {
        g.fillStyle = '#1a1e1c';
        g.fillRect(x, 92 + i * 42, 8, 22);
      }
    }
    // Keypad: function keys, then digits, softly lit green
    const keys = ['COMM', 'NAV', 'IFF', 'DATA', 'FPLN', 'PREV', 'NEXT', 'CLR'];
    keys.forEach((k, i) => this.key(24 + (i % 4) * 90, 330 + Math.floor(i / 4) * 44, 80, 34, k));
    for (let i = 0; i < 9; i++) this.key(24 + (i % 3) * 64, 424 + Math.floor(i / 3) * 42, 56, 32, String(i + 1));
    ['0', 'EXEC'].forEach((k, i) => this.key(222 + i * 82, 424 + 84, 74, 32, k));
  }

  private key(x: number, y: number, w: number, h: number, label: string): void {
    const g = this.g;
    g.fillStyle = '#151917';
    g.fillRect(x, y, w, h);
    g.strokeStyle = '#26302a';
    g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    this.text(label, x + w / 2, y + h / 2 + 1, '#3fd46e', 13, 'center', 700);
  }
}

/** Communications and datalink: how to reach Jonathan. */
export class ContactDisplay extends KeypadDisplay {
  constructor() {
    super('contact', 'CNI · CONTACT', 'COMM / DATALINK');
  }
  protected lines(): [string, string, string?][] {
    return [
      ['1L EMAIL', profile.email, 'TX'],
      ['2L LINKEDIN', '/in/jonathanjiwu', 'TX'],
      ['3L GITHUB', '/JonathanJiWu', 'TX'],
      ['4L RESUME', 'REQUEST BY EMAIL', ''],
      ['5L BASE', profile.location.toUpperCase(), 'KBOS'],
    ];
  }
}

/** The flight plan: education, as legs flown. */
export class EducationDisplay extends KeypadDisplay {
  constructor() {
    super('education', 'FPLN · EDUCATION', 'FLIGHT PLAN 1/1');
  }
  protected lines(): [string, string, string?][] {
    const short: Record<string, string> = {
      'Northeastern University': 'NORTHEASTERN',
      'Per Scholas': 'PER SCHOLAS',
      'Illinois Institute of Technology': 'ILLINOIS TECH',
      'Shanghai Normal University': 'SHANGHAI NORMAL',
    };
    return education.slice(0, 5).map((e) => [e.credential.toUpperCase().replace('MASTER OF PUBLIC ADMINISTRATION', 'MPA').replace('CERTIFICATE, ', 'CERT ').slice(0, 24), short[e.school] ?? e.school.toUpperCase(), e.years.replace(/ /g, '')]);
  }
}

/** The head-up display: flight symbols, and who this is. Drawn on clear glass. */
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
    const ppd = 9; // pixels per degree
    // Horizon and pitch ladder, rolled with the aircraft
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
    // Flight path marker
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
    // Speed and altitude boxes, heading
    g.strokeRect(36, cy - 16, 84, 32);
    g.strokeRect(this.width - 128, cy - 16, 96, 32);
    this.text(String(Math.round(d.ias)).padStart(3, ' '), 78, cy + 1, col, 20, 'center', 700);
    this.text(String(Math.round(d.altitude / 10) * 10), this.width - 80, cy + 1, col, 20, 'center', 700);
    this.text(String(Math.round(d.heading) % 360).padStart(3, '0'), cx, 26, col, 18, 'center', 700);
    // Who this is
    g.shadowBlur = 8;
    this.text(profile.name.toUpperCase(), cx, 392, col, 32, 'center', 700);
    this.text('SOFTWARE ENGINEER · SIMULATION', cx, 428, col, 16, 'center');
    g.shadowBlur = 0;
    this.text('MOVE TO LOOK · CLICK A DISPLAY', cx, 462, 'rgba(80,255,130,0.7)', 13, 'center');
  }
}

/** The annunciator strip on the glareshield: status, and the sound switches. */
export class AnnunciatorDisplay extends Display {
  readonly interval = 250;
  constructor(private readonly toggles: Toggles) {
    super('annunciator', 640, 112);
    this.keys = [
      { x: 228, y: 14, w: 196, h: 84, id: 'clicks' },
      { x: 432, y: 14, w: 196, h: 84, id: 'engines' },
    ];
  }
  protected draw(): void {
    const g = this.g;
    g.fillStyle = '#0a0c0b';
    g.fillRect(0, 0, this.width, this.height);
    const light = (x: number, label: string, sub: string, on: boolean, color: string) => {
      g.fillStyle = on ? color : '#121614';
      g.globalAlpha = on ? 0.9 : 1;
      g.fillRect(x, 14, 196, 84);
      g.globalAlpha = 1;
      g.strokeStyle = '#2a332d';
      g.strokeRect(x + 0.5, 14.5, 195, 83);
      const ink = on ? '#03140a' : '#3c5a45';
      this.text(label, x + 98, 46, ink, 20, 'center', 700);
      this.text(sub, x + 98, 74, ink, 13, 'center', 700);
    };
    light(12, 'OPEN TO', 'ROLES', true, '#27b552');
    light(228, 'CLICKS', this.toggles.clicks ? 'ON' : 'OFF', this.toggles.clicks, '#3f8f88');
    light(432, 'ENGINE SND', this.toggles.engines ? 'ON' : 'OFF', this.toggles.engines, '#b97d17');
  }
}

/** The electronic flight bag clipped by the side window: the way to the text version. */
export class FlightBagDisplay extends Display {
  readonly interval = 1000;
  constructor() {
    super('efb', 384, 512);
  }
  protected draw(): void {
    const g = this.g;
    g.fillStyle = '#060a07';
    g.fillRect(0, 0, this.width, this.height);
    g.strokeStyle = C.dim;
    g.lineWidth = 2;
    g.strokeRect(10, 10, this.width - 20, this.height - 20);
    this.text('FLIGHT BAG', this.width / 2, 48, C.cyan, 22, 'center', 700);
    g.fillStyle = C.dim;
    g.fillRect(24, 70, this.width - 48, 1.5);
    g.strokeStyle = C.green;
    g.strokeRect(36, 104, this.width - 72, 92);
    this.text('TEXT VERSION', this.width / 2, 140, C.green, 24, 'center', 700);
    this.text('THE WHOLE PORTFOLIO', this.width / 2, 172, C.grey, 14, 'center');
    ['ABOUT', 'EXPERIENCE', 'PROJECTS', 'SKILLS', 'CONTACT'].forEach((s, i) => this.text(`▸ ${s}`, 48, 242 + i * 38, C.white, 17));
    this.text('TAP TO OPEN', this.width / 2, this.height - 40, C.grey, 13, 'center');
    void FONT;
  }
}
