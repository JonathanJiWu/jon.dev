import { type FlightData, formatClock } from '../../sim/flightData';
import { C, Display } from './displays';

const DEG = Math.PI / 180;

/**
 * The C-130J's primary flight display, after the flight manual's figure: an airspeed tape,
 * the attitude in an arch-topped window, a vertical-speed scale and the altitude tape
 * across the top half; the horizontal situation indicator (a compass rose with the heading
 * box, course and bearing pointers) below, framed by ground speed, G, the clock, AGL,
 * minimums and the altimeter setting. Live, from the simulation. Simulated symbology.
 */
export class C130Pfd extends Display {
  readonly interval = 50;

  constructor() {
    super('pfd', 480, 640, 2);
  }

  protected draw(d: FlightData): void {
    const g = this.g;
    this.clear();
    g.lineWidth = 1.6;

    // ---- Airspeed tape (left)
    const sx0 = 8;
    const sx1 = 88;
    const ty0 = 36;
    const ty1 = 336;
    const tcy = 186;
    const kpx = 2.6; // px per knot
    g.save();
    g.beginPath();
    g.rect(sx0, ty0, sx1 - sx0, ty1 - ty0);
    g.clip();
    g.strokeStyle = C.white;
    for (let v = Math.floor((d.ias - 70) / 10) * 10; v < d.ias + 70; v += 10) {
      if (v < 0) continue;
      const y = tcy - (v - d.ias) * kpx;
      g.beginPath();
      g.moveTo(sx1 - 14, y);
      g.lineTo(sx1, y);
      g.stroke();
      if (v % 20 === 0) this.text(String(v), sx1 - 20, y, C.white, 15, 'right');
    }
    g.restore();
    g.strokeStyle = C.green;
    g.strokeRect(sx0 + 0.5, ty0 + 0.5, sx1 - sx0, ty1 - ty0);
    // Current speed box
    g.fillStyle = C.bg;
    g.fillRect(sx0, tcy - 15, sx1 - sx0 + 6, 30);
    g.strokeStyle = C.white;
    g.strokeRect(sx0 + 0.5, tcy - 14.5, sx1 - sx0 + 5, 29);
    this.text(String(Math.round(d.ias)).padStart(3, ' '), sx1 - 6, tcy + 1, C.white, 19, 'right', 700);
    // Selected speed
    this.text(String(Math.round(d.selectedSpeed || d.ias)), sx1 - 4, 22, C.magenta, 14, 'right');
    // Ground speed box under the tape
    this.text('GS', 48, 356, C.grey, 12, 'center', 700);
    g.strokeStyle = C.white;
    g.strokeRect(14.5, 366.5, 68, 26);
    this.text(String(Math.round(d.groundSpeed)), 48, 380, C.white, 16, 'center');

    // ---- Attitude: an arch-topped window
    const ax0 = 104;
    const ax1 = 366;
    const acx = (ax0 + ax1) / 2;
    const acy = 186;
    const K = 4.4; // px per degree
    g.save();
    g.beginPath();
    g.moveTo(ax0, ty1 - 6);
    g.lineTo(ax0, 120);
    g.quadraticCurveTo(ax0, ty0, acx, ty0 - 2);
    g.quadraticCurveTo(ax1, ty0, ax1, 120);
    g.lineTo(ax1, ty1 - 6);
    g.closePath();
    g.clip();
    g.translate(acx, acy);
    g.rotate(-d.bank * DEG);
    g.translate(0, d.pitch * K);
    g.fillStyle = C.sky;
    g.fillRect(-400, -1000, 800, 1000);
    g.fillStyle = C.ground;
    g.fillRect(-400, 0, 800, 1000);
    g.strokeStyle = C.white;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-400, 0);
    g.lineTo(400, 0);
    g.stroke();
    g.lineWidth = 1.5;
    for (let p = -30; p <= 30; p += 5) {
      if (p === 0) continue;
      const y = -p * K;
      const w = p % 10 === 0 ? 46 : 22;
      g.setLineDash(p < 0 ? [6, 5] : []);
      g.beginPath();
      g.moveTo(-w, y);
      g.lineTo(-w / 3, y);
      g.moveTo(w / 3, y);
      g.lineTo(w, y);
      g.stroke();
      g.setLineDash([]);
      if (p % 10 === 0) {
        this.text(String(Math.abs(p)), -w - 6, y, C.white, 12, 'right');
        this.text(String(Math.abs(p)), w + 6, y, C.white, 12, 'left');
      }
    }
    g.restore();
    g.strokeStyle = C.green;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(ax0, ty1 - 6);
    g.lineTo(ax0, 120);
    g.quadraticCurveTo(ax0, ty0, acx, ty0 - 2);
    g.quadraticCurveTo(ax1, ty0, ax1, 120);
    g.lineTo(ax1, ty1 - 6);
    g.stroke();
    // Bank scale along the bottom, with the pointer
    g.strokeStyle = C.white;
    for (const b of [-45, -30, -20, -10, 0, 10, 20, 30, 45]) {
      const a = (b + 180) * DEG;
      const r0 = 128;
      const r1 = b % 30 === 0 || b === 0 ? 140 : 135;
      g.beginPath();
      g.moveTo(acx + Math.sin(a) * r0, acy - Math.cos(a) * r0);
      g.lineTo(acx + Math.sin(a) * r1, acy - Math.cos(a) * r1);
      g.stroke();
    }
    const pa = (d.bank + 180) * DEG;
    g.fillStyle = C.white;
    g.beginPath();
    g.moveTo(acx + Math.sin(pa) * 126, acy - Math.cos(pa) * 126);
    g.lineTo(acx + Math.sin(pa + 0.05) * 114, acy - Math.cos(pa + 0.05) * 114);
    g.lineTo(acx + Math.sin(pa - 0.05) * 114, acy - Math.cos(pa - 0.05) * 114);
    g.closePath();
    g.fill();
    // Flight path vector and the aircraft reference
    const fy = acy + (d.pitch - d.fpa) * K;
    g.strokeStyle = C.green;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(acx, fy, 8, 0, Math.PI * 2);
    g.moveTo(acx - 22, fy);
    g.lineTo(acx - 8, fy);
    g.moveTo(acx + 8, fy);
    g.lineTo(acx + 22, fy);
    g.moveTo(acx, fy - 8);
    g.lineTo(acx, fy - 16);
    g.stroke();
    g.strokeStyle = C.amber;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(acx - 70, acy);
    g.lineTo(acx - 36, acy);
    g.moveTo(acx + 36, acy);
    g.lineTo(acx + 70, acy);
    g.stroke();
    g.fillStyle = C.amber;
    g.fillRect(acx - 3, acy - 3, 6, 6);

    // ---- Vertical speed scale and altitude tape (right)
    const vx = 372;
    g.strokeStyle = C.grey;
    g.lineWidth = 1.2;
    for (const v of [-3, -2, -1, 0, 1, 2, 3]) {
      const y = acy - v * 40;
      g.beginPath();
      g.moveTo(vx, y);
      g.lineTo(vx + (v === 0 ? 14 : 9), y);
      g.stroke();
      if (v) this.text(String(Math.abs(v)), vx + 14, y, C.grey, 11, 'left');
    }
    const vs = Math.max(-3, Math.min(3, d.verticalSpeed / 1000));
    g.strokeStyle = C.white;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(vx, acy);
    g.lineTo(vx + 12, acy - vs * 40);
    g.stroke();
    this.text('VS', vx, 22, C.grey, 11, 'left', 700);
    const lx0 = 396;
    const lx1 = 474;
    const apx = 0.26; // px per foot
    g.save();
    g.beginPath();
    g.rect(lx0, ty0, lx1 - lx0, ty1 - ty0);
    g.clip();
    g.strokeStyle = C.white;
    g.lineWidth = 1.5;
    for (let a = Math.floor((d.altitude - 700) / 100) * 100; a < d.altitude + 700; a += 100) {
      const y = acy - (a - d.altitude) * apx;
      g.beginPath();
      g.moveTo(lx0, y);
      g.lineTo(lx0 + (a % 500 === 0 ? 14 : 8), y);
      g.stroke();
      if (a % 500 === 0) this.text(String(a), lx0 + 18, y, C.white, 13, 'left');
    }
    // Selected altitude bug
    const sy = acy - (d.selectedAltitude - d.altitude) * apx;
    g.strokeStyle = C.magenta;
    g.lineWidth = 2;
    g.strokeRect(lx0 + 1, sy - 6, 10, 12);
    g.restore();
    g.strokeStyle = C.green;
    g.lineWidth = 1.6;
    g.strokeRect(lx0 + 0.5, ty0 + 0.5, lx1 - lx0, ty1 - ty0);
    this.text(String(Math.round(d.selectedAltitude / 100) * 100), lx1, 22, C.magenta, 14, 'right');
    g.fillStyle = C.bg;
    g.fillRect(lx0 - 6, acy - 15, lx1 - lx0 + 6, 30);
    g.strokeStyle = C.white;
    g.strokeRect(lx0 - 5.5, acy - 14.5, lx1 - lx0 + 5, 29);
    this.text(String(Math.round(d.altitude / 10) * 10), lx1 - 4, acy + 1, C.white, 17, 'right', 700);

    // ---- HSI: compass rose with the heading box
    const hcx = 240;
    const hcy = 520;
    const R = 104;
    g.strokeStyle = C.white;
    g.lineWidth = 1.4;
    g.save();
    g.translate(hcx, hcy);
    g.rotate(-d.heading * DEG);
    for (let k = 0; k < 72; k++) {
      const a = k * 5 * DEG;
      const r0 = k % 6 === 0 ? R - 12 : k % 2 === 0 ? R - 8 : R - 5;
      g.beginPath();
      g.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0);
      g.lineTo(Math.sin(a) * R, -Math.cos(a) * R);
      g.stroke();
    }
    ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'].forEach((l, k) => {
      const a = k * 30 * DEG;
      g.save();
      g.translate(Math.sin(a) * (R - 24), -Math.cos(a) * (R - 24));
      g.rotate(a);
      this.text(l, 0, 0, C.white, 13, 'center');
      g.restore();
    });
    // Course arrow (the desired track)
    const crs = (d.desiredTrack || d.track) * DEG;
    g.rotate(crs);
    g.strokeStyle = C.magenta;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, -R + 14);
    g.lineTo(0, -R + 40);
    g.moveTo(0, R - 14);
    g.lineTo(0, R - 40);
    g.stroke();
    g.fillStyle = C.magenta;
    g.beginPath();
    g.moveTo(0, -R + 8);
    g.lineTo(7, -R + 22);
    g.lineTo(-7, -R + 22);
    g.closePath();
    g.fill();
    const dev = Math.max(-2, Math.min(2, d.crossTrack * 2));
    g.beginPath();
    g.moveTo(dev * 18, -34);
    g.lineTo(dev * 18, 34);
    g.stroke();
    g.fillStyle = C.white;
    for (const k of [-2, -1, 1, 2]) {
      g.beginPath();
      g.arc(k * 18, 0, 3, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    // Own ship and lubber line
    g.strokeStyle = C.amber;
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(hcx, hcy - 14);
    g.lineTo(hcx, hcy + 14);
    g.moveTo(hcx - 12, hcy - 2);
    g.lineTo(hcx + 12, hcy - 2);
    g.moveTo(hcx - 6, hcy + 12);
    g.lineTo(hcx + 6, hcy + 12);
    g.stroke();
    g.fillStyle = C.bg;
    g.fillRect(hcx - 30, hcy - R - 34, 60, 26);
    g.strokeStyle = C.white;
    g.strokeRect(hcx - 29.5, hcy - R - 33.5, 59, 25);
    this.text(String(Math.round(d.heading) % 360 || 360).padStart(3, '0'), hcx, hcy - R - 20, C.white, 17, 'center', 700);

    // ---- Data around the rose
    this.text(`${(1 / Math.max(0.2, Math.cos(d.bank * DEG))).toFixed(1)} G`, 52, 432, C.white, 15, 'center');
    g.strokeRect(20.5, 418.5, 64, 26);
    this.text(formatClock(d.clock), 52, 470, C.white, 14, 'center');
    this.text('AGL', 420, 412, C.grey, 12, 'center', 700);
    g.strokeRect(388.5, 420.5, 64, 26);
    this.text(String(Math.max(0, Math.round(d.radioAltitude / 10) * 10)), 420, 434, C.white, 15, 'center');
    this.text('MIN', 420, 474, C.grey, 12, 'center', 700);
    this.text('200', 420, 492, C.white, 14, 'center');
    this.text('IN HG', 420, 520, C.grey, 12, 'center', 700);
    this.text((d.altimeter || 29.92).toFixed(2), 420, 538, C.white, 14, 'center');
    g.strokeStyle = C.white;
    g.strokeRect(10.5, 566.5, 96, 64);
    this.text('GPS', 58, 580, C.white, 13, 'center');
    this.text(d.activeIdent || '—', 58, 598, C.magenta, 13, 'center');
    this.text(`${d.toActive.toFixed(1)} NM`, 58, 616, C.white, 12, 'center');
    this.text(d.phase.toUpperCase(), 420, 600, C.green, 13, 'center', 700);
    this.text(d.fma.lateral || '—', 420, 618, C.cyan, 12, 'center');
  }
}
