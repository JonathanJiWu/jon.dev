/**
 * The boundary between the page and the 3D scene. The page imports only these types
 * (erased at build time), so three.js stays in its own lazily loaded chunk.
 */
import type { FlightData } from '../sim/flightData';
import type { CameraMode } from './cameraRig';
import type { PortfolioProject, Toggles } from './cockpit/portfolio';
import type { RegionId } from '../world/regions';
import type { Hotspot } from './cockpit/index';

export type { CameraMode } from './cameraRig';
export type { PortfolioProject, Toggles } from './cockpit/portfolio';
export type { RegionId } from '../world/regions';
export type { Hotspot } from './cockpit/index';

/** A place the visitor can fly to, as the destination list shows it. */
export interface Destination {
  id: RegionId;
  /** City, and where it is ('Seattle', 'Washington'). */
  name: string;
  where: string;
  /** The airport: ICAO ident and name. */
  airport: string;
  airportName: string;
  /** Great-circle distance from here [km], and the real flight time at a jet's cruise [h]. */
  distanceKm: number;
  hours: number;
}

/** A long flight between regions, in progress. */
export interface LongHaul {
  from: string;
  to: Destination;
  /** 0 … 1 along the great circle. */
  progress: number;
  remainingKm: number;
  /** Real flight time left [h], and how much faster than real time it is shown. */
  remainingHours: number;
  speedup: number;
}

/** Fly: the 3D flight fills the screen and takes input. Read: it's the page's backdrop. */
export type ViewMode = 'fly' | 'read';

export interface SceneController {
  /** Read mode: hold over the fix for a page section, or resume the flight plan ('home'). */
  followSection(id: string): void;
  directTo(ident: string): boolean;
  /** Hold over the active fix, or leave a hold and continue the plan. */
  toggleHold(): void;
  setView(view: ViewMode): void;
  setCamera(mode: CameraMode): void;
  readonly cameraMode: CameraMode;
  /** Cockpit: lean in to one display ('experience', 'projects', 'about', 'skills', 'contact', 'education', 'intro', 'efb', 'annunciator', 'afcs'), or null for the view ahead. */
  focusDisplay(id: string | null): void;
  /** The sound switches, as the annunciator panel shows them. */
  setToggles(t: Partial<Toggles>): void;
  /** Reset the camera to its default framing for the current mode. */
  resetCamera(): void;
  setEngineering(on: boolean): void;
  /** Real-time multiplier for the simulation (1, 2, 4 or 8). */
  setSimRate(rate: number): void;
  setPaused(paused: boolean): void;
  readonly paused: boolean;
  /** The live flight data: one shared object, refreshed every frame. */
  data(): FlightData;
  /** Keyboard targets over the flight deck (CSS pixels), for the page's focusable overlay. */
  hotspots(): Hotspot[];
  /** A hotspot was activated: open a display, or press a key ('display|key'). */
  activate(id: string): void;
  /** On the takeoff roll or just airborne (below ~800 ft), on the first flight. */
  readonly takingOff: boolean;
  /** Jump past the takeoff to just after it (a no-op once airborne). */
  skipTakeoff(): void;
  /** The region being flown, and where else the visitor can go from it. */
  readonly region: RegionId;
  destinations(): Destination[];
  /** Fly to another region: a time-compressed great-circle flight on the globe, then the arrival there. */
  flyTo(id: RegionId): void;
  /** The long flight under way, or null. */
  readonly longHaul: LongHaul | null;
  /** Cut the long flight short: arrive as soon as the destination is ready. */
  skipLongHaul(): void;
  /** Stop rendering and free the GPU context. */
  /** Read, past the hero: the canvas is a small window beside the page (centred framing, tighter lens). */
  setDocked(on: boolean): void;
  dispose(): void;
}

export interface SceneOptions {
  canvas: HTMLCanvasElement;
  labels: HTMLElement;
  /** Where the engineering view writes its readouts. */
  panel: HTMLElement | null;
  /** The Fly mode heads-up panels the scene keeps up to date. */
  hud: HTMLElement | null;
  view: ViewMode;
  /** The page section in view when the scene starts (Read mode holds there). */
  initialSection: string;
  /** Move the camera without animation, and don't let it follow the mouse (prefers-reduced-motion). */
  reducedMotion?: boolean;
  /** Start this many seconds into the flight (deterministic; for links and captures). 0: the takeoff roll. */
  startAt?: number;
  /** Start parked at a stand and taxi to the runway before the takeoff (a first visit). */
  taxi?: boolean;
  /** The region to start in (Boston by default). */
  region?: RegionId;
  /** Its elevation file, already being fetched (boot starts it alongside the scene chunk). */
  demData?: Promise<ArrayBuffer | null>;
  /** A long flight began (with where to) or ended (null). */
  onLongHaul?: (to: Destination | null) => void;
  /** The scene arrived in a region. */
  onRegionChange?: (id: RegionId) => void;
  /** Deterministic still capture for the poster and social image. */
  poster?: boolean;
  onFirstFrame?: () => void;
  onContextLost?: () => void;
  /** The camera mode changed (from a key or a cockpit click). */
  onCameraChange?: (mode: CameraMode) => void;
  /** The projects the radar shows (from the content collection). */
  projects?: PortfolioProject[];
  /** Initial sound switches. */
  toggles?: Partial<Toggles>;
  /** The camera leaned in to a display, or back out (null). */
  onFocusDisplay?: (id: string | null) => void;
  /** The mouse is over a display (or nothing): its id, label and where the pointer is. */
  onHover?: (info: { id: string; label: string; x: number; y: number } | null) => void;
  /** A key on a display was pressed ('clicks', 'engines', 'efb'). */
  onPress?: (id: string) => void;
}
