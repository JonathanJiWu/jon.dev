import { Matrix4, type PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { clamp, damp, lerp, lerpAngle } from '../sim/math';
import type { RenderState } from '../sim/simulation';

export type CameraMode = 'chase' | 'orbit' | 'cockpit';

/** The captain's eye point in the aircraft's frame (x right, y up, z aft) [m]. */
export const EYE = new Vector3(-0.55, 0.88, -11.7);

const CHASE = { az: -0.35, el: 0.19, dist: 178 };
/**
 * The seated view from the left seat: turned a little right and down, toward the middle
 * of the main panel, wide enough for all four head-down displays.
 */
const COCKPIT = { yaw: -0.3, pitch: -0.42, fov: 62 };
/** On a narrow (portrait) screen: at the captain's own display instead, a wider lens. */
const NARROW_SEAT = { yaw: -0.04, fov: 74 };
/** Pointer look: how far the view turns at the screen's edges [rad], and the still zone. */
const LOOK = { yaw: 1.2, up: 0.95, down: 0.7, deadZone: 0.12 };
const TRANSITION = 1.4;
const FOCUS_FOV = 40;
/** How far below centre a focused display sits, as a fraction of the view's height. */
const FOCUS_SHIFT = 0.035;

const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** A display to lean in to: its centre, facing direction and up, and size (aircraft frame). */
export interface FocusTarget {
  center: Vector3;
  normal: Vector3;
  up: Vector3;
  width: number;
  height: number;
}

/**
 * The camera, in three modes:
 *
 * - chase: behind and above, swinging after the aircraft's heading through damped
 *   smoothing (a turn is felt, not bolted on); drag to look around it, it drifts back;
 * - orbit: free, world-fixed; drag to orbit, zoom to any distance;
 * - cockpit: the captain's seat, rigid with the airframe. The view follows the mouse
 *   (still near the centre of the screen, turning further toward the edges), or a drag on
 *   touch screens; zoom the lens, or lean in to a display (the camera moves to face it
 *   squarely).
 *
 * Switching modes blends position, orientation and lens over 1.4 s in the aircraft's own
 * frame, so a transition never lags behind an aircraft doing 100 m/s.
 */
export class CameraRig {
  mode: CameraMode = 'cockpit';
  /** Lens for the outside views [deg]; main.ts sets it from the screen shape. */
  baseFov = 38;
  /** Instant moves only (prefers-reduced-motion). */
  reducedMotion = false;

  private az = CHASE.az;
  private el = CHASE.el;
  private dist = CHASE.dist;
  private orbitYaw = 0;
  private yaw = 0;
  private lookYaw = COCKPIT.yaw;
  private lookPitch = COCKPIT.pitch;
  private fov = COCKPIT.fov;
  private focus: { pos: Vector3; q: Quaternion } | null = null;
  private pointerYaw = COCKPIT.yaw;
  private pointerPitch = COCKPIT.pitch;
  private pointerActive = false;
  private idle = 0;
  private initialized = false;

  // Smoothed chase state (world)
  private readonly pos = new Vector3();
  private readonly look = new Vector3();
  // Smoothed cockpit state (aircraft frame)
  private readonly localPos = EYE.clone();
  private readonly localQ = new Quaternion();
  private cockpitFov = COCKPIT.fov;

  // Transition, in the aircraft's frame
  private t = TRANSITION;
  private readonly fromPos = new Vector3();
  private readonly fromQ = new Quaternion();
  private fromFov = 38;

  // scratch
  private readonly target = new Vector3();
  private readonly desired = new Vector3();
  private readonly q = new Quaternion();
  private readonly invBody = new Quaternion();
  private readonly v = new Vector3();
  private readonly lookQ = new Quaternion();
  private readonly ax = new Vector3();
  private readonly m = new Matrix4();

  constructor(private readonly camera: PerspectiveCamera) {
    this.seatedLook(this.localQ);
  }

  /** How far into the cockpit the camera is: 0 outside, 1 seated. */
  get inside(): number {
    if (this.mode === 'cockpit') return this.t >= TRANSITION ? 1 : smootherstep(this.t / TRANSITION);
    return this.t >= TRANSITION ? 0 : 1 - smootherstep(this.t / TRANSITION);
  }

  setMode(mode: CameraMode, aircraftPos: Vector3, body: Quaternion): void {
    if (mode === this.mode) return;
    // Capture where the camera is now, relative to the aircraft.
    this.invBody.copy(body).invert();
    this.fromPos.copy(this.camera.position).sub(aircraftPos).applyQuaternion(this.invBody);
    this.fromQ.copy(this.invBody).multiply(this.camera.quaternion);
    this.fromFov = this.camera.fov;
    this.t = this.reducedMotion ? TRANSITION : 0;
    if (mode === 'orbit') this.orbitYaw = this.yaw + this.az;
    if (mode === 'orbit' || this.mode === 'orbit') this.az = mode === 'orbit' ? 0 : CHASE.az;
    if (mode === 'cockpit') {
      this.focus = null;
      this.lookYaw = this.seat().yaw;
      this.lookPitch = COCKPIT.pitch;
      this.fov = this.seat().fov;
      this.localPos.copy(EYE);
      this.seatedLook(this.localQ);
      this.cockpitFov = this.fov;
    }
    this.mode = mode;
    this.initialized = false;
    this.idle = 0;
  }

  /** Start in a mode with no transition (the first frame, or a page that opens in Read). */
  snapTo(mode: CameraMode): void {
    this.mode = mode;
    this.t = TRANSITION;
    this.initialized = false;
    this.az = mode === 'orbit' ? 0 : CHASE.az;
    this.focus = null;
  }

  /** The aircraft jumped (a skip): place the camera on the next frame without easing. */
  jump(): void {
    this.initialized = false;
  }

  /** Drag in pixels: orbit or look around. */
  drag(dx: number, dy: number): void {
    this.idle = 0;
    if (this.mode === 'cockpit') {
      this.focus = null;
      this.pointerActive = false;
      this.lookYaw = clamp(this.lookYaw + dx * 0.004, -2.6, 2.6);
      this.lookPitch = clamp(this.lookPitch + dy * 0.003, -1.1, 0.85);
    } else {
      this.az -= dx * 0.005;
      this.el = clamp(this.el + dy * 0.004, -0.12, 1.35);
    }
  }

  /** Zoom by a factor: > 1 pulls back (or widens the lens). */
  zoom(factor: number): void {
    this.idle = 0;
    if (this.mode === 'cockpit') {
      this.focus = null;
      this.fov = clamp(this.fov * factor, 24, 80);
    } else {
      this.dist = clamp(this.dist * factor, 32, 2500);
    }
  }

  /**
   * The mouse position over the view, -1..1 on each axis (y up). In the cockpit the view
   * turns toward it: not at all near the centre, so reading doesn't make it drift, then
   * progressively further toward the edges.
   */
  setPointer(nx: number, ny: number): void {
    if (this.mode !== 'cockpit' || this.focus || this.reducedMotion) return;
    const shape = (v: number) => {
      const a = Math.min(1, Math.abs(v));
      if (a < LOOK.deadZone) return 0;
      const t = (a - LOOK.deadZone) / (1 - LOOK.deadZone);
      return Math.sign(v) * t * t * (3 - 2 * t);
    };
    this.pointerYaw = this.seat().yaw - shape(nx) * LOOK.yaw;
    const p = shape(ny);
    this.pointerPitch = COCKPIT.pitch + p * (p > 0 ? LOOK.up : LOOK.down);
    this.pointerActive = true;
    this.idle = 0;
  }

  /** The mouse left the view: drift back to looking ahead. */
  releasePointer(): void {
    this.pointerYaw = this.seat().yaw;
    this.pointerPitch = COCKPIT.pitch;
  }

  /** The seated view's turn and lens for the screen's shape, from narrow to wide. */
  private seat(): { yaw: number; fov: number } {
    const t = clamp((this.camera.aspect - 0.6) / 0.9, 0, 1);
    return { yaw: lerp(NARROW_SEAT.yaw, COCKPIT.yaw, t), fov: lerp(NARROW_SEAT.fov, COCKPIT.fov, t) };
  }

  private seatAspect = 0;

  /**
   * The screen changed shape (a resize, a phone turned): suit the seated view to it. Small
   * changes (a phone's address bar coming and going) leave it alone, and so does leaning in.
   */
  fitSeat(): void {
    if (this.focus || Math.abs(this.camera.aspect - this.seatAspect) < 0.15) return;
    this.seatAspect = this.camera.aspect;
    const s = this.seat();
    this.fov = s.fov;
    if (!this.pointerActive) {
      this.lookYaw = s.yaw;
      this.pointerYaw = s.yaw;
    }
    if (!this.initialized && this.mode === 'cockpit') {
      this.seatedLook(this.localQ);
      this.cockpitFov = this.fov;
    }
  }

  /** Back to the mode's default framing. */
  reset(): void {
    this.az = this.mode === 'orbit' ? 0 : CHASE.az;
    this.el = CHASE.el;
    this.dist = CHASE.dist;
    this.clearFocus();
  }

  /**
   * Cockpit: lean in to face a display squarely, filling the view. It sits a little low
   * in the frame, clear of the page header.
   */
  focusOn(f: FocusTarget): void {
    const half = Math.tan(((FOCUS_FOV / 2) * Math.PI) / 180);
    const aspect = this.camera.aspect || 1;
    // Its full height fits below the header (FOCUS_SHIFT of the view) with a sliver to spare.
    const dist = Math.max(f.height / 2 / (half * (1 - 2 * FOCUS_SHIFT) * 0.985), f.width / 2 / (half * aspect * 0.97));
    const lift = 2 * dist * half * FOCUS_SHIFT;
    const at = f.center.clone().addScaledVector(f.up, lift);
    const pos = at.clone().addScaledVector(f.normal, dist);
    this.m.lookAt(pos, at, f.up);
    this.focus = { pos, q: new Quaternion().setFromRotationMatrix(this.m) };
  }

  clearFocus(): void {
    this.focus = null;
    if (!this.pointerActive) {
      this.lookYaw = this.seat().yaw;
      this.lookPitch = COCKPIT.pitch;
    }
    this.fov = this.seat().fov;
  }

  get focused(): boolean {
    return this.focus !== null;
  }

  private seatedLook(out: Quaternion): Quaternion {
    out.setFromAxisAngle(this.ax.set(0, 1, 0), this.lookYaw);
    this.q.setFromAxisAngle(this.ax.set(1, 0, 0), this.lookPitch);
    return out.multiply(this.q);
  }

  update(pose: RenderState, aircraftPos: Vector3, body: Quaternion, dt: number, groundAt: (x: number, z: number) => number, still = false): void {
    const cam = this.camera;
    this.idle += dt;
    this.yaw = !this.initialized || still ? pose.psi : lerpAngle(this.yaw, pose.psi, 1 - Math.exp(-0.7 * dt));

    // Chase drifts back to its framing after a while without input.
    if (this.mode === 'chase' && this.idle > 6) {
      this.az = lerpAngle(this.az, CHASE.az, 1 - Math.exp(-0.6 * dt));
      this.el = damp(this.el, CHASE.el, 0.6, dt);
    }

    let fov = this.baseFov;
    if (this.mode === 'cockpit') {
      if (this.pointerActive && !this.focus) {
        this.lookYaw = damp(this.lookYaw, this.pointerYaw, 3.2, dt);
        this.lookPitch = damp(this.lookPitch, this.pointerPitch, 3.2, dt);
      }
      // Seated look, or leaning in to an instrument: damped in the aircraft's frame.
      const targetPos = this.focus ? this.focus.pos : EYE;
      const targetQ = this.focus ? this.focus.q : this.seatedLook(this.lookQ);
      const k = this.reducedMotion ? 1 : 1 - Math.exp(-6 * dt);
      this.localPos.lerp(targetPos, k);
      this.localQ.slerp(targetQ, k);
      this.cockpitFov = lerp(this.cockpitFov, this.focus ? FOCUS_FOV : this.fov, k);
      fov = this.cockpitFov;
      cam.position.copy(this.localPos).applyQuaternion(body).add(aircraftPos);
      cam.quaternion.copy(body).multiply(this.localQ);
    } else {
      const heading = this.mode === 'orbit' ? this.orbitYaw : this.yaw;
      const a = heading + this.az;
      const fx = Math.sin(a);
      const fz = -Math.cos(a);
      const horiz = this.dist * Math.cos(this.el);
      this.desired.set(pose.x - fx * horiz, pose.y + this.dist * Math.sin(this.el), pose.z - fz * horiz);
      const lookAhead = this.mode === 'chase' ? 12 : 0;
      this.target.set(pose.x + Math.sin(this.yaw) * lookAhead, pose.y + 2, pose.z - Math.cos(this.yaw) * lookAhead);
      if (!this.initialized || still) {
        this.pos.copy(this.desired);
        this.look.copy(this.target);
      } else {
        // Position follows a little softer than the aim point.
        const k = this.mode === 'chase' ? 1 : 3;
        this.pos.set(
          damp(this.pos.x, this.desired.x, 3.0 * k, dt),
          damp(this.pos.y, this.desired.y, 2.0 * k, dt),
          damp(this.pos.z, this.desired.z, 3.0 * k, dt),
        );
        this.look.set(damp(this.look.x, this.target.x, 6 * k, dt), damp(this.look.y, this.target.y, 4 * k, dt), damp(this.look.z, this.target.z, 6 * k, dt));
      }
      // Never through the ground.
      const floor = groundAt(this.pos.x, this.pos.z) + 4;
      if (this.pos.y < floor) this.pos.y = floor;
      cam.position.copy(this.pos);
      cam.lookAt(this.look);
      // A touch of roll with the bank in the chase view: enough to feel the turn.
      if (this.mode === 'chase') cam.rotateZ(-pose.phi * 0.12);
    }
    this.initialized = true;

    // Blend from where the camera was when the mode changed, in the aircraft's frame.
    if (this.t < TRANSITION && !still) {
      this.t = Math.min(TRANSITION, this.t + dt);
      const e = smootherstep(this.t / TRANSITION);
      this.invBody.copy(body).invert();
      this.v.copy(cam.position).sub(aircraftPos).applyQuaternion(this.invBody);
      this.q.copy(this.invBody).multiply(cam.quaternion);
      // Swing wide of the airframe on the way in or out of the cockpit.
      const arc = Math.sin(Math.PI * e) * (this.mode === 'cockpit' || this.fromPos.length() < 20 ? 14 : 0);
      this.v.lerpVectors(this.fromPos, this.v, e);
      this.v.y += arc * 0.35;
      this.v.x -= arc;
      this.q.slerpQuaternions(this.fromQ, this.q, e);
      cam.position.copy(this.v.applyQuaternion(body).add(aircraftPos));
      cam.quaternion.copy(body).multiply(this.q);
      fov = lerp(this.fromFov, fov, e);
    }
    if (Math.abs(cam.fov - fov) > 1e-3) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
  }
}
