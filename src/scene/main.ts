import {
  ACESFilmicToneMapping,
  DirectionalLight,
  Group,
  HemisphereLight,
  PerspectiveCamera,
  Quaternion,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { FlightDataBus } from '../sim/flightData';
import { clamp, damp } from '../sim/math';
import { createRenderState, FlightSimulation, type NavWorld } from '../sim/simulation';
import { AIRPORT_DATA } from '../world/data/airports';
import { browserInflate, type Dem, parseDem } from '../world/dem';
import { gcCourse, gcDistance, greatCircle, type LatLon } from '../world/geo';
import { buildWorld } from '../world/navdata';
import { REGION_ORDER, REGIONS, type RegionDef, type RegionId } from '../world/regions';
import { ROUTE } from '../world/route';
import { region, type RegionState, setRegion, terrainHeight } from '../world/terrain';
import { createAircraft } from './aircraftModel';
import { buildAirportScene } from './airportLayout';
import { createAirportBuildings } from './airportModels';
import { CameraRig, type CameraMode } from './cameraRig';
import { type ClickResult, createCockpit } from './cockpit/index';
import type { Toggles } from './cockpit/portfolio';
import { EngineeringView } from './engineering';
import { SUN_DIR } from './environment';
import { createGlobe, type Globe, loadWorldLines } from './globe';
import { createGroundLights } from './groundLights';
import { Hud } from './hud';
import { FixLabels } from './labels';
import { bodyQuaternion } from './pose';
import { AdaptiveResolution, chooseProfile } from './quality';
import { createRouteViz } from './routeViz';
import { createSky, createSkyEnvironment } from './sky';
import { createTerrain } from './terrainMesh';
import type { Destination, LongHaul, SceneController, SceneOptions, ViewMode } from './types';

const CAMERA_MODES: CameraMode[] = ['chase', 'orbit', 'cockpit'];
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Fetch (unless boot already started it) and parse a region's elevation data. Flat ground if it fails. */
async function loadDem(def: RegionDef, data?: Promise<ArrayBuffer | null>): Promise<Dem | null> {
  try {
    const buffer = await (data ?? fetch(`${BASE}/data/${def.dem}`).then((r) => (r.ok ? r.arrayBuffer() : null)));
    if (!buffer) throw new Error('no elevation data');
    return await parseDem(buffer, browserInflate);
  } catch (err) {
    console.warn(`Elevation data for ${def.name} unavailable; the ground will be flat.`, err);
    return null;
  }
}

/** The poster's moment: the second flight on short final into Logan's runway 27, over the harbor. */
const POSTER_AT = 2232;

/** On the first flight's takeoff roll, or airborne below this wheel height [m]. */
const TAKEOFF_DONE_HEIGHT = 250;

/** A jet's cruise for the "real" flight times the long flights stand for [km/h]. */
const JET_SPEED = 870;

function mainAirport(def: RegionDef) {
  return AIRPORT_DATA.find((a) => a.ident === def.airports[0])!;
}

/** Everything that belongs to one region: its flight and what it is drawn with. */
interface RegionWorld {
  def: RegionDef;
  state: RegionState;
  /** Its elevation data, to make it the active region again. */
  dem: Dem | null;
  world: NavWorld;
  sim: FlightSimulation;
  terrain: Awaited<ReturnType<typeof createTerrain>>;
  buildings: ReturnType<typeof createAirportBuildings>;
  ground: ReturnType<typeof createGroundLights>;
  routeViz: ReturnType<typeof createRouteViz>;
}

/**
 * Make a region the active one and build it. Its first flight is warmed up by `warmup`
 * seconds here; an arrival is warmed up a little at a time afterwards (see arrived()).
 */
async function buildRegion(def: RegionDef, dem: Dem | null, warmup: number, fine: boolean, taxi = false): Promise<RegionWorld> {
  setRegion(def, dem);
  const state = region();
  const world = buildWorld(state);
  const sim = new FlightSimulation({ world, warmup, taxi });
  // A flight that starts at a stand has its taxi route paved.
  const airports = buildAirportScene(state, world.airports, sim.taxiRoute ? { ident: sim.plan.origin.ident, route: sim.taxiRoute } : null);
  const terrain = await createTerrain(fine, state, dem, airports);
  return {
    def,
    state,
    dem,
    world,
    sim,
    terrain,
    buildings: createAirportBuildings(airports),
    ground: createGroundLights(airports, state),
    routeViz: createRouteViz(world.route),
  };
}

function disposeRegion(w: RegionWorld): void {
  w.terrain.dispose();
  w.buildings.dispose();
  w.ground.dispose();
  w.routeViz.dispose();
}

/** Ready to show an arrival: on the flight into the region's main airport, descending. */
function arrived(w: RegionWorld): boolean {
  const s = w.sim;
  return (s.plan.destination.ident === w.def.airports[0] && (s.phase === 'descent' || s.phase === 'approach')) || s.time > 5000;
}

/**
 * Build the scene and start the render loop.
 *
 * Per frame: advance the simulation by the frame's wall-clock time (it runs fixed 120 Hz
 * steps internally), interpolate a pose between the last two physics states, build the
 * flight data every instrument reads, then draw: the world, and, when the camera is in
 * the cockpit, the cockpit interior in a second pass with its own near plane.
 *
 * During a long flight between regions the world gives way to the globe (globe.ts): the
 * region's flight pauses, the next region is fetched and built meanwhile, and on arrival
 * it replaces the old one.
 */
export async function startScene(opts: SceneOptions): Promise<SceneController> {
  const profile = chooseProfile();
  const fine = profile.terrainSegments > 260;
  const renderer = new WebGLRenderer({
    canvas: opts.canvas,
    antialias: profile.antialias,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const resolution = new AdaptiveResolution(opts.poster ? 1 : profile.maxPixelRatio);

  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 3, 125_000);

  // The ground has to be in place before the flight plans its altitudes over it. The
  // poster is a fixed moment on final approach into Logan; a visit starts just after
  // lift-off, unless it asks for the takeoff roll (startAt 0) or, on a first visit, to
  // start parked at a stand and taxi out first.
  const startDef = REGIONS[opts.poster ? 'BOS' : (opts.region ?? 'BOS')];
  const startDem = await loadDem(startDef, startDef.id === (opts.region ?? 'BOS') ? opts.demData : undefined);
  let current = await buildRegion(startDef, startDem, opts.startAt ?? (opts.poster ? POSTER_AT : 36), fine, !!opts.taxi && !opts.poster);
  let sim = current.sim;
  let bus = new FlightDataBus(sim);
  const pose = createRenderState();
  const body = new Quaternion();
  const aircraftPos = new Vector3();

  const sky = createSky();
  scene.add(sky.mesh);
  const env = createSkyEnvironment(renderer);
  scene.environment = env.texture;

  /** The region's ground, lights and route: hidden while the globe is shown. */
  const regionGroup = new Group();
  scene.add(regionGroup);
  regionGroup.add(current.terrain.mesh, current.buildings.mesh, current.ground.points, current.routeViz.group);
  const aircraft = createAircraft();
  scene.add(aircraft.group);

  // Night: a little moonlight and sky glow. Most light comes from the airport and the
  // aircraft's own lights.
  const sun = new DirectionalLight(0x9fd8c0, 0.35);
  sun.position.copy(SUN_DIR).multiplyScalar(1000);
  scene.add(sun);
  scene.add(new HemisphereLight(0x1b3a2a, 0x030504, 0.45));
  // A soft fill from the camera's side, as an air-to-air photographer would use: it shows the
  // airframe's shape in the dark.
  const fill = new DirectionalLight(0x7fc8a4, 0.6);
  fill.target = aircraft.group;
  scene.add(fill);

  let labels = new FixLabels(opts.labels, current.world);
  labels.setPlan(sim.plan);
  const rig = new CameraRig(camera);
  rig.reducedMotion = !!opts.reducedMotion;
  const engineering = new EngineeringView(opts.panel);
  scene.add(engineering.group);
  const toggles: Toggles = {
    clicks: opts.toggles?.clicks ?? true,
    engines: opts.toggles?.engines ?? false,
    music: opts.toggles?.music ?? false,
    paused: false,
    engineering: false,
    view: 'cockpit',
    rate: 1,
    hold: false,
  };
  const cockpit = createCockpit(renderer, { projects: opts.projects ?? [], toggles });
  const hud = opts.hud ? new Hud(opts.hud) : null;

  let view: ViewMode = opts.view;
  // Read mode starts outside, behind the aircraft; Fly starts in the cockpit.
  if (view === 'read' || opts.poster) rig.snapTo('chase');
  /** The camera Fly mode returns to: the cockpit unless the visitor picked another. */
  let flyCamera: CameraMode = 'cockpit';
  // Reduced motion calms the camera (cuts, no mouse look); the flight itself still flies.
  let paused = false;
  let simRate = 1;
  sim.timeScale = paused ? 0 : 1;
  let engineeringOn = false;

  function followSection(id: string): void {
    if (id === 'home' || id === 'top') {
      sim.resume();
      return;
    }
    const stop = ROUTE.find((s) => s.id === id);
    if (stop) sim.holdAt(stop.fix);
  }
  if (view === 'read' && opts.initialSection !== 'home') followSection(opts.initialSection);

  // --- sizing & composition
  let width = 1;
  let height = 1;
  /** Read, past the hero: the canvas is a small window beside the page (see boot.ts). */
  let docked = false;
  function resize(): void {
    width = Math.max(1, opts.canvas.clientWidth);
    height = Math.max(1, opts.canvas.clientHeight);
    renderer.setPixelRatio(resolution.pixelRatio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    rig.fitSeat();
    // Portrait screens get a wider lens, or the aircraft fills the narrow frame; the
    // docked window a tighter one, so the aircraft reads at its small size.
    rig.baseFov = docked && view === 'read' ? 28 : height > width ? 54 : view === 'fly' ? 42 : 38;
    if (view === 'read' && !docked) {
      // Wide layouts read on the left, so frame the aircraft right of centre. Narrow ones
      // stack the text below, so put it in the band near the top.
      const wide = width >= 1080;
      camera.setViewOffset(width, height, wide ? -width * 0.17 : 0, wide ? height * 0.12 : height * 0.32, width, height);
    } else {
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();
    cockpit.resize(width, height);
    current.routeViz.setResolution(width, height);
    const u = current.ground.material.uniforms;
    u.uScale!.value = (camera.projectionMatrix.elements[5]! * height) / 2;
    u.uPixelRatio!.value = resolution.pixelRatio;
  }
  const ro = new ResizeObserver(resize);
  ro.observe(opts.canvas);
  resize();

  // --- input (Fly mode): drag to look, wheel or pinch to zoom, keys for the rest
  const pointers = new Map<number, { x: number; y: number }>();
  /** The cockpit display the camera is focused on, if any. */
  let focused: string | null = null;
  let pinch = 0;
  let downAt = { x: 0, y: 0, t: 0 };
  const canvas = opts.canvas;
  const flying = () => view === 'fly';
  let hoverId: string | null = null;

  /** Lean in to a display (or back out), and tell the page so it can show the content. */
  function setFocus(id: string | null): void {
    const s = id ? cockpit.surface(id) : null;
    if (s && id) {
      if (rig.mode !== 'cockpit') rig.setMode('cockpit', aircraftPos, body);
      rig.focusOn(s);
      focused = id;
    } else {
      rig.clearFocus();
      focused = null;
    }
    cockpit.clearHover();
    cockpit.setFocused(focused);
    opts.onFocusDisplay?.(focused);
  }

  /** A switch on the flight deck: the scene's own here, the rest to the page. */
  function press(id: string): void {
    if (id.startsWith('dest:')) {
      setFocus(null);
      flyTo(id.slice(5) as RegionId);
    } else if (id === 'view') {
      const next = CAMERA_MODES[(CAMERA_MODES.indexOf(rig.mode) + 1) % CAMERA_MODES.length]!;
      controller.setCamera(next);
      opts.onCameraChange?.(next);
    } else if (id === 'dest') {
      setFocus('destinations');
    } else if (id === 'hold') {
      controller.toggleHold();
    } else if (id === 'rate') {
      controller.setSimRate(simRate >= 4 ? 1 : simRate * 2);
    } else if (id === 'skip') {
      if (longHaul) controller.skipLongHaul();
      else controller.skipTakeoff();
    } else if (id === 'home') {
      sim.resume();
    } else if (id === 'reset') {
      setFocus(null);
      rig.reset();
    }
    // The page plays the click, and handles sound, music, pause, the engineering view,
    // the text version and links.
    opts.onPress?.(id);
  }

  function handle(r: ClickResult | null): void {
    if (!r) return;
    if (r.action === 'focus') setFocus(r.id);
    else if (r.action === 'unfocus') setFocus(null);
    else if (r.action === 'press') press(r.id);
    else if (r.action === 'page') opts.onPress?.('page');
  }

  // The mouse steers the view in the cockpit, and anything under it lights up.
  function onMouseMove(e: PointerEvent): void {
    if (e.pointerType !== 'mouse' || !flying() || rig.mode !== 'cockpit') return;
    const rect = canvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    const over = e.target === canvas;
    if (over && !focused) rig.setPointer(nx, ny);
    const info = over && !focused ? cockpit.hover(nx, ny) : null;
    if (!info) cockpit.clearHover();
    canvas.style.cursor = info ? 'pointer' : '';
    if ((info?.id ?? null) !== hoverId || info) {
      hoverId = info?.id ?? null;
      opts.onHover?.(info ? { ...info, x: e.clientX, y: e.clientY } : null);
    }
  }
  function onMouseLeave(): void {
    rig.releasePointer();
    cockpit.clearHover();
    if (hoverId) opts.onHover?.(null);
    hoverId = null;
  }

  function onPointerDown(e: PointerEvent): void {
    if (!flying()) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = Math.hypot(a!.x - b!.x, a!.y - b!.y);
    }
  }
  function onPointerMove(e: PointerEvent): void {
    const p = pointers.get(e.pointerId);
    if (!p || !flying()) return;
    if (pointers.size === 1) {
      if (!(e.pointerType === 'mouse' && rig.mode === 'cockpit' && !rig.reducedMotion)) rig.drag(e.clientX - p.x, e.clientY - p.y);
    } else if (pointers.size === 2) {
      p.x = e.clientX;
      p.y = e.clientY;
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      if (pinch > 0 && d > 0) rig.zoom(pinch / d);
      pinch = d;
      return;
    }
    p.x = e.clientX;
    p.y = e.clientY;
  }
  function onPointerUp(e: PointerEvent): void {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    pinch = 0;
    // A click (not a drag) in the cockpit presses whatever is under it.
    const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
    if (flying() && moved < 6 && performance.now() - downAt.t < 500 && rig.mode === 'cockpit') {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      handle(cockpit.click(x, y, focused));
    }
  }
  let wheelPage = 0;
  function onWheel(e: WheelEvent): void {
    if (!flying()) return;
    e.preventDefault();
    // On an open display the wheel turns its pages; elsewhere it zooms.
    if (focused) {
      wheelPage += e.deltaY;
      if (Math.abs(wheelPage) > 60) {
        if (cockpit.turnPage(Math.sign(wheelPage))) opts.onPress?.('page');
        wheelPage = 0;
      }
      return;
    }
    rig.zoom(Math.exp(Math.max(-100, Math.min(100, e.deltaY)) * 0.0015));
  }
  function onKey(e: KeyboardEvent): void {
    if (!flying() || e.altKey || e.ctrlKey || e.metaKey) return;
    const target = e.target as HTMLElement;
    if (target.closest('input, textarea, select, [contenteditable]')) return;
    const step = 24;
    switch (e.key) {
      case 'ArrowLeft': rig.drag(-step, 0); break;
      case 'ArrowRight': rig.drag(step, 0); break;
      case 'ArrowUp': rig.drag(0, -step); break;
      case 'ArrowDown': rig.drag(0, step); break;
      case '+': case '=': rig.zoom(1 / 1.15); break;
      case '-': case '_': rig.zoom(1.15); break;
      case 'c': case 'C': {
        const next = CAMERA_MODES[(CAMERA_MODES.indexOf(rig.mode) + 1) % CAMERA_MODES.length]!;
        controller.setCamera(next);
        opts.onCameraChange?.(next);
        break;
      }
      case 'r': case 'R': rig.reset(); setFocus(null); break;
      case 'Escape':
        if (!rig.focused) return;
        setFocus(null);
        break;
      default: return;
    }
    if (e.target === canvas) e.preventDefault();
  }
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKey);
  window.addEventListener('pointermove', onMouseMove);
  document.documentElement.addEventListener('pointerleave', onMouseLeave);

  // --- regions and the long flights between them

  function destinationOf(def: RegionDef, from: RegionDef): Destination {
    const a = mainAirport(def);
    const km = gcDistance(mainAirport(from), a) / 1000;
    return { id: def.id, name: def.name, where: def.where, airport: a.ident, airportName: a.name, distanceKm: Math.round(km), hours: km / JET_SPEED + 0.4 };
  }

  /** Swap a newly built region in for the current one. */
  function install(next: RegionWorld): void {
    regionGroup.remove(current.terrain.mesh, current.buildings.mesh, current.ground.points, current.routeViz.group);
    disposeRegion(current);
    current = next;
    regionGroup.add(next.terrain.mesh, next.buildings.mesh, next.ground.points, next.routeViz.group);
    sim = next.sim;
    sim.timeScale = paused ? 0 : simRate;
    bus = new FlightDataBus(sim);
    labels.dispose();
    labels = new FixLabels(opts.labels, next.world);
    labels.setPlan(sim.plan);
    lastFlight = sim.flight;
    cockpit.setDestinations(controller.destinations(), mainAirport(next.def).ident);
    engUniform = next.terrain.material.uniforms.uEngineering!;
    next.routeViz.setEngineering(engineeringOn);
    hud?.bind(controller, sim);
    resize();
    rig.jump();
    opts.onRegionChange?.(next.def.id);
  }

  interface LongHaulState {
    dest: RegionDef;
    destination: Destination;
    from: LatLon;
    to: LatLon;
    fromIdent: string;
    /** Real distance [m] and how long the flight is shown for [s]. */
    distance: number;
    duration: number;
    t: number;
    /** The destination, once built, and once warmed up to its arrival. */
    next: RegionWorld | null;
    ready: boolean;
    failed: boolean;
  }
  let longHaul: LongHaulState | null = null;
  let globe: Globe | null = null;
  let globeLoading: Promise<Globe | null> | null = null;

  function ensureGlobe(): Promise<Globe | null> {
    globeLoading ??= loadWorldLines(`${BASE}/data/world.bin`)
      .then((lines) => {
        const markers = REGION_ORDER.map((id) => {
          const a = mainAirport(REGIONS[id]);
          return { ident: a.ident, name: REGIONS[id].name, lat: a.lat, lon: a.lon };
        });
        globe = createGlobe(lines, markers, opts.labels, camera);
        return globe;
      })
      .catch((err) => {
        console.warn('Globe unavailable; flying straight to the destination.', err);
        return null;
      });
    return globeLoading;
  }

  function flyTo(id: RegionId): void {
    if (longHaul || id === current.def.id || !(id in REGIONS)) return;
    const dest = REGIONS[id];
    const fromAirport = mainAirport(current.def);
    // From where the aircraft is now (on the local plane), to the destination's airport.
    const from = current.state.projection.toLatLon(sim.state[0]!, sim.state[2]!);
    const toAirport = mainAirport(dest);
    const to = { lat: toAirport.lat, lon: toAirport.lon };
    const distance = gcDistance(from, to);
    const duration = opts.reducedMotion ? 0 : clamp(14 + distance / 1000 / 150, 18, 90);
    const lh: LongHaulState = {
      dest,
      destination: destinationOf(dest, current.def),
      from,
      to,
      fromIdent: fromAirport.ident,
      distance,
      duration,
      t: 0,
      next: null,
      ready: false,
      failed: false,
    };
    longHaul = lh;
    if (focused) setFocus(null);
    sim.timeScale = 0;
    opts.onLongHaul?.(lh.destination);
    void ensureGlobe().then((g) => g?.setRoute(from, to, toAirport.ident));
    // Meanwhile: fetch and build the destination, then warm it up a little each frame.
    void loadDem(dest)
      .then((dem) => buildRegion(dest, dem, 0, fine))
      .then((w) => {
        if (longHaul === lh) lh.next = w;
        else disposeRegion(w);
      })
      .catch((err) => {
        console.error('Could not build the destination:', err);
        lh.failed = true;
      });
  }

  /** End the long flight: in the new region, or back where it started if the build failed. */
  function endLongHaul(): void {
    const lh = longHaul;
    if (!lh) return;
    longHaul = null;
    if (lh.next && lh.ready) install(lh.next);
    else {
      // Fall back to the region we left: it is still installed; make its ground active again.
      if (lh.next) disposeRegion(lh.next);
      setRegion(current.def, current.dem);
      sim.timeScale = paused ? 0 : simRate;
    }
    regionGroup.visible = true;
    sky.mesh.visible = true;
    globe?.setLabelsVisible(false);
    labels.update(camera, width, height);
    opts.onLongHaul?.(null);
  }

  function longHaulInfo(): LongHaul | null {
    const lh = longHaul;
    if (!lh) return null;
    const progress = lh.duration > 0 ? clamp(lh.t / lh.duration, 0, 1) : 1;
    const remainingKm = ((1 - progress) * lh.distance) / 1000;
    const realHours = lh.distance / 1000 / JET_SPEED;
    return {
      from: lh.fromIdent,
      to: lh.destination,
      progress,
      remainingKm: Math.round(remainingKm),
      remainingHours: (1 - progress) * realHours,
      speedup: lh.duration > 0 ? Math.round((realHours * 3600) / lh.duration / 10) * 10 : 0,
    };
  }

  // --- loop
  let raf = 0;
  let last = performance.now();
  let time = 0;
  let drawn = false;
  let disposed = false;
  let engTarget = 0;
  let lastFlight = sim.flight;
  let lastHud = 0;
  let engUniform = current.terrain.material.uniforms.uEngineering!;
  const stats = { stepsPerFrame: 0, frameMs: 16.7, pixelRatio: resolution.pixelRatio };
  const origin = new Vector3();
  const noGround = () => -1e9;

  /** One frame of a long flight: the globe turning under a level aircraft at the origin. */
  function longHaulFrame(lh: LongHaulState, dt: number, now: number): void {
    // Warm the destination up to its arrival, a slice per frame so the globe stays smooth.
    if (lh.next && !lh.ready) {
      lh.next.sim.fastForward(25, () => arrived(lh.next!));
      lh.ready = arrived(lh.next);
    }
    if (lh.failed) {
      endLongHaul();
      return;
    }
    const g = globe;
    if (!paused && (g || globeLoading === null)) lh.t += dt;
    if (lh.t >= lh.duration && lh.ready) {
      endLongHaul();
      return;
    }
    const p = lh.duration > 0 ? clamp(lh.t / lh.duration, 0, 1) : 1;
    const pos = greatCircle(lh.from, lh.to, Math.min(p, 0.9995));
    const course = gcCourse(pos, lh.to);

    // Cruise: level, at the origin, nose to −z (the globe turns under it).
    pose.x = pose.y = pose.z = 0;
    pose.psi = 0;
    pose.gamma = 0;
    pose.phi = 0;
    pose.alpha = 0.04;
    pose.thrust = 0.72;
    pose.flaps = 0;
    pose.gear = 0;
    pose.aileron = 0;
    pose.elevator = 0;
    pose.onGround = false;
    pose.landingLights = false;
    bodyQuaternion(pose, body);
    aircraftPos.copy(origin);

    // The instruments show the cruise (a jet's numbers), not the paused flight below.
    const d = bus.update();
    const hdg = (((course * 180) / Math.PI) % 360 + 360) % 360;
    d.phase = 'cruise';
    d.onGround = false;
    d.ias = 280;
    d.tas = 470;
    d.groundSpeed = 480;
    d.mach = 0.78;
    d.speedTrend = 0;
    d.altitude = 35_000;
    d.radioAltitude = 35_000;
    d.verticalSpeed = 0;
    d.pitch = 2.5;
    d.bank = 0;
    d.fpa = 0;
    d.aoa = 2.5;
    d.fdPitch = 2.5;
    d.fdBank = 0;
    d.heading = d.track = d.headingTrue = d.trackTrue = hdg;
    d.selectedAltitude = 35_000;
    d.selectedSpeed = 280;
    d.gear = d.gearCmd = 0;
    d.flaps = d.flapsCmd = 0;
    d.landingLights = false;
    d.activeIdent = lh.destination.airport;
    d.toDestination = ((1 - p) * lh.distance) / 1852;
    d.powerSetting = 0.72;

    aircraft.update(pose, body, time, dt);
    rig.update(pose, aircraftPos, body, dt, noGround, false);
    const inside = rig.inside;
    aircraft.group.visible = inside < 0.6;
    fill.position.copy(camera.position);
    engineering.update(sim, d, pose, renderer, stats, now);

    renderer.autoClear = true;
    if (g) {
      regionGroup.visible = false;
      sky.mesh.visible = false;
      labels.hide();
      g.setLabelsVisible(view === 'fly' || inside < 0.5);
      g.update(pos, course, p, camera, width, height, resolution.pixelRatio, inside);
      renderer.render(g.scene, g.camera);
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(scene, camera);
    } else {
      // The globe is still loading: the paused scene, as it was.
      renderer.render(scene, camera);
    }
    if (inside > 0.02) {
      cockpit.update(d, sim, camera, aircraftPos, body, dt, now);
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(cockpit.scene, cockpit.camera);
    }
  }

  function frame(now: number): void {
    raf = requestAnimationFrame(frame);
    const frameMs = now - last;
    last = now;
    const dt = Math.min(frameMs / 1000, 0.1);
    time += dt;

    if (longHaul) {
      longHaulFrame(longHaul, dt, now);
      if (!opts.poster && resolution.sample(frameMs)) resize();
      return;
    }

    const before = sim.steps;
    const alpha = opts.poster ? 0 : sim.advance(frameMs / 1000);
    sim.interpolate(alpha, pose);
    bodyQuaternion(pose, body);
    aircraftPos.set(pose.x, pose.y, pose.z);
    const data = bus.update();
    if (sim.flight !== lastFlight) {
      lastFlight = sim.flight;
      labels.setPlan(sim.plan);
    }

    aircraft.update(pose, body, time, dt);
    // The landing lights' pool on the ground: ahead of the wing roots, aimed a little down.
    const tu = current.terrain.material.uniforms;
    tu.uLandingLightPos!.value.set(0, 2.2, -2.5).applyQuaternion(body).add(aircraftPos);
    tu.uLandingLightDir!.value.set(0, -0.09, -1).normalize().applyQuaternion(body);
    tu.uLandingLight!.value = damp(tu.uLandingLight!.value as number, pose.landingLights && rig.inside < 0.99 ? 1 : pose.landingLights ? 0.8 : 0, 3, dt);
    rig.update(pose, aircraftPos, body, dt, terrainHeight, opts.poster);
    const inside = rig.inside;
    aircraft.group.visible = inside < 0.6;
    fill.position.copy(camera.position);
    sky.mesh.position.copy(camera.position);
    current.routeViz.update(sim);
    // From the flight deck the route isn't painted on the sky.
    current.routeViz.group.visible = inside < 0.5;
    labels.setActive(sim.fms.hold ? sim.fms.hold.fix.ident : data.activeIdent);
    labels.update(camera, width, height);
    current.ground.material.uniforms.uTime!.value = time;
    engUniform.value = damp(engUniform.value as number, engTarget, 8, dt);

    stats.stepsPerFrame = sim.steps - before;
    stats.frameMs = resolution.averageFrameMs;
    stats.pixelRatio = resolution.pixelRatio;
    engineering.update(sim, data, pose, renderer, stats, now);
    if (hud && view === 'fly' && now - lastHud > 100) {
      lastHud = now;
      hud.update(data, sim);
    }

    // The panel's switches show the state of things.
    const hold = !!(sim.fms.hold || sim.fms.pendingHold);
    if (toggles.paused !== paused || toggles.view !== rig.mode || toggles.rate !== simRate || toggles.hold !== hold || toggles.engineering !== engineeringOn) {
      Object.assign(toggles, { paused, view: rig.mode, rate: simRate, hold, engineering: engineeringOn });
      cockpit.refreshToggles();
    }

    renderer.autoClear = true;
    renderer.render(scene, camera);
    if (inside > 0.02) {
      cockpit.update(data, sim, camera, aircraftPos, body, dt, now);
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(cockpit.scene, cockpit.camera);
    }

    if (!opts.poster && resolution.sample(frameMs)) resize();
    if (!drawn) {
      drawn = true;
      opts.onFirstFrame?.();
    }
  }

  // Don't burn battery in a background tab; on return, don't "catch up" the gap.
  function onVisibility(): void {
    if (document.hidden) {
      cancelAnimationFrame(raf);
    } else if (!disposed) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }
  document.addEventListener('visibilitychange', onVisibility);

  function onContextLost(e: Event): void {
    e.preventDefault();
    cancelAnimationFrame(raf);
    opts.onContextLost?.();
  }
  canvas.addEventListener('webglcontextlost', onContextLost);

  function takingOff(): boolean {
    return !longHaul && sim.flight === 0 && (sim.phase === 'taxi' || sim.phase === 'takeoff' || (sim.phase === 'climb' && sim.fms.wheelHeight < TAKEOFF_DONE_HEIGHT));
  }

  const controller: SceneController = {
    followSection,
    directTo(ident) {
      return sim.directTo(ident);
    },
    toggleHold() {
      if (sim.fms.hold || sim.fms.pendingHold) sim.resume();
      else sim.holdAt(sim.plan.legs[sim.fms.legIndex]!.ident) || sim.holdAt(sim.plan.destination.ident);
    },
    setView(next) {
      if (next === view) return;
      view = next;
      if (view === 'read') {
        if (focused) setFocus(null);
        if (rig.mode !== 'chase') rig.setMode('chase', aircraftPos, body);
        rig.reset();
      } else if (rig.mode !== flyCamera) {
        rig.setMode(flyCamera, aircraftPos, body);
      }
      resize();
    },
    setCamera(mode) {
      if (focused) setFocus(null);
      rig.setMode(mode, aircraftPos, body);
      if (view === 'fly') flyCamera = mode;
    },
    focusDisplay(id) {
      setFocus(id);
    },
    setToggles(t) {
      Object.assign(toggles, t);
      cockpit.refreshToggles();
    },
    get cameraMode() {
      return rig.mode;
    },
    resetCamera() {
      rig.reset();
    },
    setEngineering(on) {
      engineeringOn = on;
      engTarget = on ? 1 : 0;
      engineering.setEnabled(on);
      current.routeViz.setEngineering(on);
    },
    setSimRate(rate) {
      simRate = Math.min(Math.max(rate, 0.25), 8);
      if (!paused && !longHaul) sim.timeScale = simRate;
    },
    setDocked(on) {
      if (on === docked) return;
      docked = on;
      resize();
    },
    setPaused(p) {
      paused = p;
      if (!longHaul) sim.timeScale = p ? 0 : simRate;
    },
    get paused() {
      return paused;
    },
    data() {
      return bus.data;
    },
    get takingOff() {
      return takingOff();
    },
    hotspots() {
      if (view !== 'fly' || rig.mode !== 'cockpit' || rig.inside < 0.9 || longHaul) return [];
      return cockpit.hotspots(width, height);
    },
    activate(id) {
      const [display, key] = id.split('|');
      if (!key) setFocus(display === focused ? null : display!);
      else handle(cockpit.key(display!, key));
    },
    skipTakeoff() {
      if (!takingOff()) return;
      sim.fastForward(300, () => !takingOff());
      rig.jump();
    },
    get region() {
      return current.def.id;
    },
    destinations() {
      return REGION_ORDER.filter((id) => id !== current.def.id).map((id) => destinationOf(REGIONS[id], current.def));
    },
    flyTo,
    get longHaul() {
      return longHaulInfo();
    },
    skipLongHaul() {
      if (longHaul) longHaul.t = Math.max(longHaul.t, longHaul.duration);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointermove', onMouseMove);
      document.documentElement.removeEventListener('pointerleave', onMouseLeave);
      if (longHaul?.next) disposeRegion(longHaul.next);
      longHaul = null;
      hud?.dispose();
      labels.dispose();
      globe?.dispose();
      sky.dispose();
      disposeRegion(current);
      aircraft.dispose();
      cockpit.dispose();
      env.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
  hud?.bind(controller, sim);
  cockpit.setDestinations(controller.destinations(), mainAirport(current.def).ident);

  raf = requestAnimationFrame(frame);
  return controller;
}
