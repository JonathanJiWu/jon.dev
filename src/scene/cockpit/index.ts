import {
  AdditiveBlending,
  AmbientLight,
  BackSide,
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Quaternion,
  Raycaster,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  type WebGLRenderer,
} from 'three';
import type { FlightData } from '../../sim/flightData';
import type { FlightSimulation } from '../../sim/simulation';
import { fuselageGeometry } from '../aircraftModel';
import { WINDOWS, Z0, Z1 } from '../airframe';
import type { FocusTarget } from '../cameraRig';
import { type Display, FONT, Mcp } from './displays';
import {
  AboutDisplay,
  AnnunciatorDisplay,
  ContactDisplay,
  EducationDisplay,
  ExperienceDisplay,
  FlightBagDisplay,
  HudDisplay,
  type PortfolioProject,
  ProjectsDisplay,
  SkillsDisplay,
  type Toggles,
} from './portfolio';

export type ClickResult =
  | { action: 'focus'; id: string; target: FocusTarget }
  | { action: 'press'; id: string }
  | { action: 'unfocus' };

/** What each display is, for the hover tag and the display picker. */
export const DISPLAY_LABELS: Record<string, string> = {
  experience: 'PFD · Experience',
  projects: 'Radar · Projects',
  about: 'Moving map · About',
  skills: 'Engine & systems · Skills',
  contact: 'Comms · Contact',
  education: 'Flight plan · Education',
  intro: 'Head-up display · Who I am',
  efb: 'Flight bag · Text version',
  annunciator: 'Annunciators · Status and sound',
  afcs: 'Autopilot panel',
};

const DEG = Math.PI / 180;

/** The window openings: an alpha mask in the fuselage's texture space (see airframe.ts). */
function windowMask(): CanvasTexture {
  const W = 2048;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, H);
  const X = (z: number) => ((z - Z0) / (Z1 - Z0)) * W;
  const Y = (t: number) => (1 - t / 2) * H;
  g.fillStyle = '#000';
  for (const w of WINDOWS) {
    g.beginPath();
    g.roundRect(X(w.z0), Y(w.t1), X(w.z1) - X(w.z0), Y(w.t0) - Y(w.t1), w.radius);
    g.fill();
  }
  return new CanvasTexture(c);
}

/** Fine grain for matte, worn panel paint: drives roughness and a faint bump. */
function grainTexture(): CanvasTexture {
  const n = 256;
  const c = document.createElement('canvas');
  c.width = n;
  c.height = n;
  const g = c.getContext('2d')!;
  const img = g.createImageData(n, n);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n * n; i++) {
    const v = 150 + rnd() * 70 + (rnd() < 0.004 ? 60 : 0);
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(6, 6);
  return t;
}

/** Text lit from behind, as on night-vision-compatible panels. */
function labelTexture(text: string, w = 512, h = 64, size = 30, color = '#4dff86'): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0c0e0d';
  g.fillRect(0, 0, w, h);
  g.fillStyle = color;
  g.shadowColor = color;
  g.shadowBlur = 8;
  g.font = `700 ${size}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 1);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** The overhead panel: switch groups with lit legends (decorative). */
function overheadTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0d0f0e';
  g.fillRect(0, 0, 768, 512);
  const groups = ['ELEC', 'HYD', 'FUEL', 'BLEED AIR', 'PRESS', 'ANTI-ICE', 'EXT LIGHTS', 'ENGINE START', 'APU', 'OXYGEN'];
  groups.forEach((name, i) => {
    const x = 14 + (i % 5) * 150;
    const y = 14 + Math.floor(i / 5) * 248;
    g.strokeStyle = '#1f3a28';
    g.lineWidth = 2;
    g.strokeRect(x, y, 140, 236);
    g.fillStyle = '#4dff86';
    g.shadowColor = '#4dff86';
    g.shadowBlur = 6;
    g.font = `700 15px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(name, x + 70, y + 22);
    g.shadowBlur = 0;
    for (let r = 0; r < 4; r++) {
      for (let k = 0; k < 3; k++) {
        const sx = x + 28 + k * 42;
        const sy = y + 58 + r * 46;
        g.fillStyle = '#060707';
        g.beginPath();
        g.arc(sx, sy, 11, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = (i + r + k) % 4 === 0 ? '#2dbb5c' : '#1a201c';
        g.fillRect(sx - 3, sy - 13, 6, 14);
        g.fillStyle = '#2f6b45';
        g.font = `700 9px ${FONT}`;
        g.fillText(['ON', 'AUTO', 'OFF', 'NORM'][(r + k) % 4]!, sx, sy + 22);
      }
    }
  });
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** A round standby gauge face (decorative). */
function gaugeTexture(label: string): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#050706';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#3dff73';
  g.fillStyle = '#3dff73';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(128, 128, 108, 0, Math.PI * 2);
  g.stroke();
  for (let k = 0; k < 36; k++) {
    const a = (k * 10 * Math.PI) / 180;
    g.beginPath();
    g.moveTo(128 + Math.sin(a) * (k % 3 ? 98 : 88), 128 - Math.cos(a) * (k % 3 ? 98 : 88));
    g.lineTo(128 + Math.sin(a) * 106, 128 - Math.cos(a) * 106);
    g.stroke();
  }
  g.font = `700 22px ${FONT}`;
  g.textAlign = 'center';
  g.fillText(label, 128, 178);
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(128, 128);
  g.lineTo(128 + 70, 128 - 40);
  g.stroke();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

interface Surface {
  display: Display;
  mesh: Mesh;
  bezel: MeshStandardMaterial | null;
  /** Where it is and which way it faces, in the aircraft frame, for leaning in to it. */
  target: FocusTarget;
}

export interface CockpitOptions {
  projects: PortfolioProject[];
  toggles: Toggles;
}

/**
 * The flight deck, rendered in the aircraft's own frame in a second pass (so the
 * millimetre-scale interior and the 100 km world each get the depth precision they
 * need). The layout follows the C-130J's: four upright multifunction displays across the
 * panel, a head-up display combiner in front of each seat, two keypad units on the
 * forward console, four power levers, an overhead panel; here each display holds part of
 * the portfolio. Matte black surfaces under green night lighting.
 */
export function createCockpit(renderer: WebGLRenderer, options: CockpitOptions) {
  const scene = new Scene();
  const camera = new PerspectiveCamera(64, 1, 0.02, 40);
  const root = new Group();
  scene.add(root);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);

  // ---- Night lighting: almost nothing from outside; green floods on the panel, the
  // pedestal and the overhead; the displays light themselves.
  const ambient = new AmbientLight(0x0e1a13, 2.2);
  const hemi = new HemisphereLight(0x1d3a2a, 0x050806, 1.4);
  const flood = new PointLight(0x46ff86, 0.6, 1.3, 2);
  flood.position.set(0, 0.62, -12.12);
  const pedestalFlood = new PointLight(0x46ff86, 0.55, 1.2, 2);
  pedestalFlood.position.set(0, 0.45, -11.85);
  const overheadFlood = new PointLight(0x46ff86, 1.2, 1.6, 1.3);
  overheadFlood.position.set(0, 1.25, -11.55);
  scene.add(ambient, hemi, flood, pedestalFlood, overheadFlood);

  // ---- Materials: matte black with grain and wear
  const grain = track(grainTexture());
  const matte = (hex: string, rough = 0.92, metal = 0.12) =>
    track(new MeshStandardMaterial({ color: new Color(hex), roughness: rough, metalness: metal, roughnessMap: grain, bumpMap: grain, bumpScale: 0.6 }));
  const interior = matte('#191c1a');
  const panelMat = matte('#101211');
  const consoleMat = matte('#0d0f0e');
  const seatMat = track(new MeshStandardMaterial({ color: new Color('#151816'), roughness: 0.97, metalness: 0 }));
  const metal = track(new MeshStandardMaterial({ color: new Color('#3a403c'), roughness: 0.45, metalness: 0.7 }));
  const knob = track(new MeshStandardMaterial({ color: new Color('#0b0c0c'), roughness: 0.6, metalness: 0.1 }));
  const mask = track(windowMask());
  const shellMat = track(new MeshStandardMaterial({ color: new Color('#1b1f1c'), roughness: 0.95, metalness: 0.05, side: BackSide, alphaMap: mask, alphaTest: 0.5 }));

  // ---- Shell: the inside of the nose, with the windows cut out of the same layout the
  // livery paints on the outside.
  root.add(new Mesh(track(fuselageGeometry(-14.6, -10.2, 44, 64, 0.05)), shellMat));

  const box = (w: number, h: number, d: number, mat: MeshStandardMaterial, x: number, y: number, z: number, rx = 0, parent: Object3D = root) => {
    const m = new Mesh(track(new BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    parent.add(m);
    return m;
  };
  const plane = (w: number, h: number, map: CanvasTexture, parent: Object3D, x: number, y: number, z: number, rx = 0, ry = 0) => {
    const m = new Mesh(track(new PlaneGeometry(w, h)), track(new MeshBasicMaterial({ map: track(map), toneMapped: false })));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    parent.add(m);
    return m;
  };

  // Floor, the bulkhead behind the seats, side consoles
  box(3.4, 0.06, 3.9, interior, 0, -0.64, -11.9);
  box(3.8, 2.6, 0.06, interior, 0, 0.5, -10.25);
  for (const s of [-1, 1]) {
    box(0.36, 0.5, 1.6, consoleMat, s * 1.28, -0.32, -11.35);
    box(0.36, 0.02, 1.5, panelMat, s * 1.28, -0.06, -11.35);
  }

  // Main instrument panel, tilted back under the glareshield. Displays sit about 30°
  // below eye level, as in the real aircraft.
  const PANEL = { z: -12.42, y: 0.46, tilt: -10 * DEG };
  const panel = new Group();
  panel.position.set(0, PANEL.y, PANEL.z);
  panel.rotation.x = PANEL.tilt;
  root.add(panel);
  box(2.36, 0.46, 0.08, panelMat, 0, -0.01, -0.04, 0, panel);
  box(2.36, 0.5, 0.06, panelMat, 0, -0.45, -0.06, 0, panel);
  // The glareshield is matte black, so it doesn't reflect in the windshield.
  box(2.46, 0.03, 0.16, consoleMat, 0, 0.715, -12.43);
  box(2.46, 0.06, 0.03, consoleMat, 0, 0.69, -12.36);

  // HUD combiners: a frame and a pane of glass in front of each pilot.
  for (const x of [-0.55, 0.55]) {
    const frame = new Group();
    frame.position.set(x, 0.85, -12.24);
    frame.rotation.x = -8 * DEG;
    root.add(frame);
    box(0.21, 0.01, 0.01, knob, 0, 0.078, 0, 0, frame);
    box(0.01, 0.16, 0.01, knob, -0.1, 0, 0, 0, frame);
    box(0.01, 0.16, 0.01, knob, 0.1, 0, 0, 0, frame);
    box(0.04, 0.16, 0.04, consoleMat, 0, 0.16, -0.02, 0, frame);
  }

  // Pedestal: the two keypad units up front, then the power levers.
  box(0.6, 0.62, 0.62, consoleMat, 0, -0.33, -12.18);
  box(0.6, 0.56, 1.1, consoleMat, 0, -0.36, -11.42);
  const cni = new Group();
  cni.position.set(0, 0.02, -12.2);
  cni.rotation.x = -52 * DEG;
  root.add(cni);
  box(0.58, 0.4, 0.04, panelMat, 0, 0, -0.025, 0, cni);
  const pedTop = new Group();
  pedTop.position.set(0, -0.05, -11.55);
  pedTop.rotation.x = -6 * DEG;
  root.add(pedTop);
  box(0.6, 0.04, 0.9, panelMat, 0, 0, 0, 0, pedTop);

  // Seats
  for (const x of [-0.55, 0.55]) {
    box(0.52, 0.12, 0.52, seatMat, x, -0.12, -11.3);
    box(0.52, 0.92, 0.12, seatMat, x, 0.4, -10.98, -12 * DEG);
    box(0.3, 0.2, 0.1, seatMat, x, 0.98, -10.9, -12 * DEG);
    box(0.07, 0.06, 0.42, seatMat, x - 0.29, 0.1, -11.3);
    box(0.07, 0.06, 0.42, seatMat, x + 0.29, 0.1, -11.3);
  }

  // Control columns and yokes
  const yokes: Group[] = [];
  const columnGeo = track(new CylinderGeometry(0.03, 0.035, 0.74, 10));
  const yokeGeo = track(new TorusGeometry(0.16, 0.018, 8, 24, Math.PI * 1.25));
  const YOKE_Z = -12.12;
  for (const x of [-0.55, 0.55]) {
    const column = new Group();
    column.position.set(x, -0.62, YOKE_Z);
    const shaft = new Mesh(columnGeo, metal);
    shaft.position.y = 0.37;
    column.add(shaft);
    const yoke = new Group();
    yoke.position.y = 0.78;
    const wheel = new Mesh(yokeGeo, knob);
    wheel.rotation.z = Math.PI * 1.125;
    yoke.add(wheel);
    yoke.rotation.x = -18 * DEG;
    column.add(yoke);
    root.add(column);
    yokes.push(column);
  }

  // Power levers (four) and the flap lever
  const levers: Group[] = [];
  const leverGeo = track(new BoxGeometry(0.018, 0.2, 0.018));
  const knobGeo = track(new BoxGeometry(0.05, 0.035, 0.035));
  for (let i = 0; i < 4; i++) {
    const g = new Group();
    g.position.set(-0.105 + i * 0.07, -0.03, -11.62);
    const lever = new Mesh(leverGeo, metal);
    lever.position.y = 0.1;
    g.add(lever);
    const k = new Mesh(knobGeo, knob);
    k.position.y = 0.2;
    g.add(k);
    root.add(g);
    levers.push(g);
  }
  const flapLever = new Group();
  flapLever.position.set(0.22, -0.04, -11.4);
  const fl = new Mesh(leverGeo, metal);
  fl.position.y = 0.08;
  flapLever.add(fl);
  const flk = new Mesh(knobGeo, knob);
  flk.position.y = 0.17;
  flk.scale.set(1.3, 1.2, 1.6);
  flapLever.add(flk);
  root.add(flapLever);

  // ---- Displays
  const toggles = options.toggles;
  const experience = new ExperienceDisplay();
  const projects = new ProjectsDisplay(options.projects);
  const about = new AboutDisplay();
  const skills = new SkillsDisplay();
  const contact = new ContactDisplay();
  const education = new EducationDisplay();
  const hud = new HudDisplay();
  const annunciator = new AnnunciatorDisplay(toggles);
  const efb = new FlightBagDisplay();
  const mcp = new Mcp();
  const displays: Display[] = [experience, projects, about, skills, contact, education, hud, annunciator, efb, mcp];
  const surfaces: Surface[] = [];
  const bezelGeo = track(new BoxGeometry(1, 1, 1));

  const addSurface = (display: Display, w: number, h: number, parent: Object3D, x: number, y: number, z: number, opt: { rx?: number; ry?: number; id?: string; bezel?: number; glass?: boolean } = {}) => {
    const id = opt.id ?? display.id;
    let bezel: MeshStandardMaterial | null = null;
    if (opt.bezel) {
      bezel = track(new MeshStandardMaterial({ color: new Color('#0c0e0d'), roughness: 0.8, metalness: 0.2, emissive: new Color('#3dff73'), emissiveIntensity: 0 }));
      const b = new Mesh(bezelGeo, bezel);
      b.scale.set(w + opt.bezel, h + opt.bezel * 1.5, 0.03);
      b.position.set(x, y - opt.bezel * 0.15, z - 0.016);
      b.rotation.set(opt.rx ?? 0, opt.ry ?? 0, 0);
      parent.add(b);
    }
    const mat = track(
      opt.glass
        ? new MeshBasicMaterial({ map: display.texture, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false })
        : new MeshBasicMaterial({ map: display.texture, toneMapped: false }),
    );
    const mesh = new Mesh(track(new PlaneGeometry(w, h)), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(opt.rx ?? 0, opt.ry ?? 0, 0);
    mesh.name = id;
    parent.add(mesh);
    root.updateMatrixWorld(true);
    const center = new Vector3();
    mesh.getWorldPosition(center);
    const normal = new Vector3(0, 0, 1).transformDirection(mesh.matrixWorld);
    const up = new Vector3(0, 1, 0).transformDirection(mesh.matrixWorld);
    surfaces.push({ display, mesh, bezel, target: { center, normal, up, width: w, height: h } });
    return mesh;
  };

  // Four portrait displays across the panel: captain outboard and inboard, then the
  // first officer's inboard and outboard. A lit label plate under each says what it is.
  const MFD = { w: 0.21, h: 0.28 };
  const mfds: [Display, number, string][] = [
    [experience, -0.83, 'EXPERIENCE'],
    [projects, -0.57, 'PROJECTS'],
    [about, 0.57, 'ABOUT'],
    [skills, 0.83, 'SKILLS'],
  ];
  for (const [d, x, label] of mfds) {
    addSurface(d, MFD.w, MFD.h, panel, x, 0.01, 0.012, { bezel: 0.036 });
    plane(0.2, 0.024, labelTexture(label), panel, x, -0.172, 0.002);
  }
  // Centre stack between the inboard displays: standby instruments.
  const gauges: [string, number, number][] = [
    ['ASI', -0.2, 0.06],
    ['ATT', 0, 0.06],
    ['ALT', 0.2, 0.06],
    ['HDG', 0, -0.12],
  ];
  for (const [l, x, y] of gauges) {
    const face = plane(0.085, 0.085, gaugeTexture(l), panel, x, y, 0.006);
    face.renderOrder = 1;
    box(0.1, 0.1, 0.02, consoleMat, x, y, -0.006, 0, panel);
  }

  // Glareshield: the annunciator strip in front of the captain, the autopilot panel in
  // the middle.
  addSurface(annunciator, 0.27, 0.047, root, -0.7, 0.69, -12.343);
  addSurface(mcp, 0.42, 0.066, root, 0.05, 0.69, -12.343, { id: 'afcs' });

  // Head-up displays: clear glass with green symbols.
  for (const x of [-0.55, 0.55]) addSurface(hud, 0.19, 0.1425, root, x, 0.85, -12.24, { rx: -8 * DEG, glass: true, id: x < 0 ? 'intro' : 'intro-fo' });

  // Keypad units on the forward pedestal, tilted up to the crew.
  addSurface(contact, 0.16, 0.224, cni, -0.12, 0, 0.004, { bezel: 0.02 });
  addSurface(education, 0.16, 0.224, cni, 0.12, 0, 0.004, { bezel: 0.02 });

  // The flight bag, clipped below the captain's side window.
  addSurface(efb, 0.17, 0.227, root, -1.04, 0.5, -11.92, { ry: 62 * DEG, bezel: 0.025 });

  // Overhead panel
  const overhead = new Mesh(track(new PlaneGeometry(1.3, 0.86)), track(new MeshStandardMaterial({ map: track(overheadTexture()), emissiveMap: null, roughness: 0.85 })));
  overhead.position.set(0, 1.6, -11.55);
  overhead.rotation.x = Math.PI / 2 - 24 * DEG;
  (overhead.material as MeshStandardMaterial).emissive = new Color('#ffffff');
  (overhead.material as MeshStandardMaterial).emissiveMap = (overhead.material as MeshStandardMaterial).map;
  (overhead.material as MeshStandardMaterial).emissiveIntensity = 0.55;
  root.add(overhead);
  const placard = plane(0.42, 0.028, labelTexture('SIMULATED · NOT FOR NAVIGATION', 640, 44, 22, '#2fae5c'), panel, -0.62, -0.215, 0.002);
  void placard;

  // Fonts: the displays draw in B612 Mono. Redraw once it has loaded.
  void document.fonts?.load(`20px ${FONT}`).then(() => displays.forEach((d) => d.invalidate()));

  const ray = new Raycaster();
  const ndc = new Vector2();
  const inv = new Quaternion();
  const pickable = surfaces.map((s) => s.mesh);
  let hovered: Surface | null = null;

  const pick = (x: number, y: number) => {
    ndc.set(x, y);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickable, false)[0];
    if (!hit || !hit.uv) return null;
    return { s: surfaces.find((q) => q.mesh === hit.object)!, uv: hit.uv };
  };
  const canonical = (id: string) => (id === 'intro-fo' ? 'intro' : id);

  return {
    scene,
    camera,
    resize(w: number, h: number) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    /** Pose the cockpit camera like the world camera, in the aircraft's frame; animate; redraw. */
    update(d: FlightData, sim: FlightSimulation, worldCamera: PerspectiveCamera, aircraftPos: Vector3, body: Quaternion, dt: number, now: number) {
      inv.copy(body).invert();
      camera.position.copy(worldCamera.position).sub(aircraftPos).applyQuaternion(inv);
      camera.quaternion.copy(inv).multiply(worldCamera.quaternion);
      if (camera.fov !== worldCamera.fov) {
        camera.fov = worldCamera.fov;
        camera.updateProjectionMatrix();
      }
      hemi.position.set(0, 1, 0).applyQuaternion(inv);

      // Levers follow the engines' power setting; the flap lever the flap command; the
      // yokes the autopilot's roll and pitch activity.
      const lever = d.powerSetting >= 0 ? -22 + 52 * d.powerSetting : -22 + 30 * d.powerSetting;
      for (const l of levers) l.rotation.x = -lever * DEG;
      flapLever.rotation.x = (20 - 48 * d.flapsCmd) * DEG;
      const roll = Math.max(-1, Math.min(1, (d.fdBank - d.bank) / 15));
      for (const y of yokes) {
        y.rotation.z = -roll * 0.5;
        y.position.z = YOKE_Z - Math.max(-0.06, Math.min(0.06, (d.fdPitch - d.pitch) * 0.01));
      }
      // The hovered display's bezel glows.
      for (const s of surfaces) {
        if (!s.bezel) continue;
        const target = s === hovered ? 0.32 : 0;
        s.bezel.emissiveIntensity += (target - s.bezel.emissiveIntensity) * Math.min(1, dt * 10);
      }
      for (const disp of displays) disp.update(d, sim, now);
    },
    /** What's under the pointer (normalized device coordinates), for the hover tag. */
    hover(x: number, y: number): { id: string; label: string } | null {
      const hit = pick(x, y);
      hovered = hit ? hit.s : null;
      if (!hit) return null;
      const id = canonical(hit.s.mesh.name);
      return { id, label: DISPLAY_LABELS[id] ?? id };
    },
    clearHover() {
      hovered = null;
    },
    /** A click at normalized device coordinates: press a key, focus a display, or let go. */
    click(x: number, y: number, sim: FlightSimulation, focused: string | null): ClickResult | null {
      const hit = pick(x, y);
      if (!hit) return focused ? { action: 'unfocus' } : null;
      const s = hit.s;
      const disp = s.display;
      const id = canonical(s.mesh.name);
      const key = disp.press(hit.uv.x * disp.width, (1 - hit.uv.y) * disp.height);
      if (key) return { action: 'press', id: key };
      if (id === 'efb') return { action: 'press', id: 'efb' };
      void sim;
      if (focused === id) return { action: 'unfocus' };
      return { action: 'focus', id, target: s.target };
    },
    /** Where a display is, for focusing it from the keyboard or the display picker. */
    surface(id: string): FocusTarget | null {
      return surfaces.find((q) => q.mesh.name === id)?.target ?? null;
    },
    /** The sound switches changed: redraw the annunciators. */
    refreshToggles() {
      annunciator.invalidate();
    },
    dispose() {
      for (const d of displays) d.dispose();
      for (const d of disposables) d.dispose();
      void renderer;
    },
  };
}
