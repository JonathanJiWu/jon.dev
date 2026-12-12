---
title: This site, a flight simulation in the browser
summary: A planned instrument flight from Boston Logan, flown live by a flight model, autopilot and flight management system, on to seven other cities over a night globe, with a glass cockpit whose instruments all read the same simulation.
kind: Personal
period: '2026'
stack: [TypeScript, Three.js, WebGL2, GLSL, Canvas 2D, Web Workers, Astro, Vitest]
order: 3
image: ../../assets/projects/flight-portfolio.webp
imageAlt: This site in a browser and on a phone. The browser shows the captain’s seat at night, with a head-up display over the windshield and a panel of glass displays, each holding part of the portfolio. The phone shows the Read view, with the live 3D flight over a green tactical map of Boston behind the page.
links:
  - label: Source on GitHub
    href: https://github.com/JonathanJiWu/jon.dev
    kind: source
---

## Why a flight simulation

Instead of describing real-time simulation, this site runs one. It opens in **Fly**, in the
left seat of a C-130J-style cockpit at night, where each display holds part of the
portfolio. Outside, the aircraft (a KC-130J drawn to its flight manual's three-view, flown
by a generic four-engine turboprop model) flies a planned instrument flight from Boston
Logan to Hanscom Field, over real terrain drawn as a tactical map. A first visit
starts parked at a stand at Logan: the aircraft taxis out to runway 33L and takes off by
itself (or skip it). The flight climbs out, cruises
over a waypoint for each part of the portfolio, descends, flies an approach and lands, then
turns around for the next flight. After takeoff you can fly on: to Seattle, Chicago,
Portland (Maine), Shanghai, Beijing, Nanjing or Chifeng, on a time-compressed great-circle
flight over a night globe, then the arrival and a circuit over that city. **Read**
puts the portfolio back in front as a document: the flight fills the hero, then docks into a
live window beside the page. Scroll to a section and the aircraft holds over that section's
waypoint until you move on. Read also has a figure the cockpit doesn't: the simulation's
cabin-pressure controller, flown through a whole flight, with its gains to play with.

## Architecture

The physics never knows it is being drawn:

```text
src/sim     flight model, planner, FMS, autopilot, systems     plain TypeScript: no DOM, no three.js
src/world   terrain, airports, navigation data                  pure functions, shared by physics and graphics
src/scene   rendering, cameras, cockpit, heads-up panels        reads the simulation, never writes to it
```

The simulation is tested in Node. The terrain function that builds the mesh also feeds the
planner's minimum altitudes and the flight's terrain checks, so graphics and physics can't
disagree. Each frame, one `FlightData` snapshot is built in cockpit units (knots, feet,
magnetic headings), and every display reads it: the page's readouts, the heads-up panels,
the engineering view, and every display in the cockpit.

## Planning a flight

Each flight is planned like an instrument flight, using real rules of thumb on real runways:

- **Runways** are chosen most into the wind, among those long enough for the takeoff and for a
  landing factored to 60% of the runway, the usual dispatch margin.
- **Departure.** Climb on runway heading to 1,000 ft above the field, then turn direct to
  the first fix. These are ARINC 424 leg types VA and DF; later legs are TF, and a turn over
  110° becomes a fly-over and direct-to.
- **Minimum en-route altitude**: the highest terrain within 4 NM of the route plus 1,000 ft.
- **Cruise altitude** follows the IFR semicircular rule (14 CFR 91.179): odd thousands
  eastbound, even thousands westbound. It takes the lowest altitude that still leaves room
  to climb and descend.
- **Profile.** Top of climb from an integrated climb; top of descent for a 3° path to the
  first approach fix.
- **Approach.** RNAV-style: intermediate fix at 7 NM (further out, up to 12 NM, where
  terrain would make the intermediate segment steeper than 3.5°, as in hilly country), final
  approach fix at 4 NM, a 3° glide path crossing the threshold at 50 ft. It is entered straight in or via a base leg depending on
  which side the aircraft arrives from, as in an FAA terminal arrival area. The initial
  approach altitude keeps 1,000 ft above the terrain around the base leg.
- **Time and fuel**, segment by segment: the wind triangle on every leg, and the thrust each
  segment needs from the same drag model the simulation flies, plus a 45-minute reserve. The
  test suite checks the plan against the flight: flown time and fuel come within 12% of plan.
- **Weather** comes as simulated METARs. The briefing in the flight-plan panel shows the
  runways, V-speeds, fuel and any warnings.

Everything is labeled as simulated: the runways are real, but the weather, procedures and
waypoints are made up, and none of it may be used for navigation.

## The flight model

A three-degree-of-freedom point mass in wind axes, in the International Standard
Atmosphere, with a steady wind (so ground track and heading differ, and the aircraft crabs):

```text
m·dV/dt         = T·cos α − D − m·g·sin γ
m·V·dγ/dt       = (L + T·sin α)·cos φ − m·g·cos γ
m·V·cos γ·dψ/dt = (L + T·sin α)·sin φ

L = q·S·CL(α, flaps)    D = q·S·(CD0 + ΔCD(flaps, gear) + k·CL²)    q = ½·ρ(h)·V²
```

Flaps and gear change lift and drag. Mass falls as fuel burns. Propeller thrust falls with
speed and altitude, and reverse thrust works on the ground. On the runway a separate ground
model takes over, with rolling friction, braking, airspeed equal to ground speed plus
headwind, and lift-off once the wing carries the weight. Bank, angle of attack and engine
output each follow their commands through first-order lags, standing in for the inner loops
of a full six-degree-of-freedom model. The numbers describe a generic transport, not any
real type.

## Flight management and autopilot

- **Phases**: takeoff, climb, cruise, descent, approach, final, landing, parked, plus holds and
  direct-to on request. Flaps and gear are scheduled like a crew would: gear up with a
  positive rate, approach flaps when slow enough, gear down before the final approach fix.
- **Lateral.** Vector-field guidance (after Beard and McLain's *Small Unmanned Aircraft*)
  flown on the ground track, so it corrects for wind. Fly-by turns start early enough to roll
  out on the next leg.
- **Vertical.** Altitude, path (descent and glide path), speed-on-pitch climbs, and an
  exponential flare. Each becomes an angle of attack by inverting the flight-path equation
  for the lift it needs, plus an integral trim.
- **Thrust.** Speed by autothrottle (drag feedforward plus PI), or fixed settings for
  takeoff, climb, idle and reverse; autobrake to a target deceleration.
- **Annunciation** like an airliner's flight mode annunciator: thrust, roll and pitch modes,
  with FAC and G/P on the RNAV final.

## Systems

Fuel, gear and flap travel, and cabin pressurization. The pressurization model is a
deliberately simplified illustration of a closed-loop controller: bleed air in, an outflow
valve positioned by a PI controller to follow a scheduled cabin altitude within rate limits,
and pre-pressurization on the takeoff roll so there's no bump at lift-off. The cockpit
labels it as a simplified, simulated controller.

## The cockpit

The flight deck is a second render pass in the aircraft's own frame, so the
millimeter-scale interior and the 100 km world each get the depth precision they need.
Its layout is taken from the C-130J main instrument panel drawing: the panel outline,
the four head-down displays, the four avionics management units (AMUs) above them, the
Ref Set and mode annunciator panels, the standby instruments, gear, flap and trim, all
placed and sized from the drawing (1.786 mm per pixel), then the overhead, the center
console and the yokes around them. It is matte black under no flood light at all: what you
see is lit by the displays, the legends and the switches. Each display is part of the
portfolio:

- **HDD 1**, a navigation display: about me, and the route from Shanghai to Boston.
- **HDD 2**, a log with a year tape: experience.
- **HDD 3**, a radar with a sweep and one contact per project: projects.
- **HDD 4**: a live primary flight display in the C-130J's style.
- **AMUs**: contact, skills, strengths and interests.
- **CNI-MUs** on the console: destinations, and education.
- **Head-up display**: who this is, over live flight symbols.
- **Ref Set panels** on the glareshield: the site's own settings (clicks, engine sound,
  music, view, pause, engineering view, destinations, text version, help), with the mode annunciators
  showing their state.

The view follows the mouse: still near the center of the screen, turning further toward
the edges. Hovering a display brightens it a quarter; clicking leans the camera in until
the display fills the view, and the display itself turns to its detail pages, with soft
keys to page, follow links and back out (the wheel pages too). Touch screens drag to look.
For the keyboard, every display, key and link is a real focusable button or link laid
over the canvas, in the panel's order.

## The world

The first world is Boston. Elevation comes from the open Terrain Tiles dataset (SRTM, USGS NED
and others), cut into two grids, 125 m near the route and 1.5 km out to the horizon. They
are quantized to bytes, deflated, and decompressed in the browser with
`DecompressionStream`, about 140 KB in all. Water is set flat and the land smoothed, so the
shoreline and 10 m contours read cleanly as a tactical map. Runways come from OurAirports.
Terrain is still a pure function over that data, plus flattened runway pads and approach
corridors kept clear of the glide path. A Web Worker builds the mesh, fine where flights
are flown and coarse toward the horizon, so the page never stutters.
Runway markings are painted in the shader so they stay crisp at any distance: threshold
bars, designators, aiming points and touchdown zones. The lighting follows FAA practice in
spirit:
- edge, threshold and runway-end lights;
- a simplified approach lighting system with sequenced flashers;
- PAPI units that turn red or white with your angle to the glide path;
- taxiway lights, beacons, and the lights of Boston's neighborhoods, towns and highways.

## Destinations

Every place is a region of its own: a local plane around its airport, real elevation (its
own grid, 40 to 140 KB, fetched only when chosen), real runways, the lights of its towns,
and the same five waypoints, so the page's sections work anywhere. Around a single airport
the waypoints form a loop: out on one radial, around at 14 to 16 NM, back in on another, so
the approach to any runway joins without a reversal. The loop's heading and direction were
chosen per city by planning it in nine winds against the real terrain and keeping one with
no warnings. Mountainous regions store heights on a square-root scale: fine steps on the
low ground, coarser on the peaks. Chicago's water is Lake Michigan, 176 m up. Where the
public runway data was out of date, I checked it: Chifeng's runway was lengthened to
2,800 m.

The flight between regions is drawn on a night globe: Natural Earth coastlines, lakes and
borders, a graticule, and the great circle in amber. The Earth is drawn at a tenth of its
size. The aircraft stays at the origin and the globe turns under it, so nothing needs
precision far from the camera; every line tests the horizon in its shader instead of the
depth buffer. From outside, the aircraft flies 40 km above the drawn globe so its curve
shows; from the flight deck, 3.5 km, so the horizon sits in the windshield. Meanwhile the
destination is fetched, built (its terrain in the worker) and its first flight warmed up a
few seconds at a time, until it is descending into the city. Then it replaces the old
region.

## The real-time loop

Physics runs at a fixed 120 Hz with fourth-order Runge–Kutta, and the autopilot at 60 Hz.
Each animation frame adds its wall-clock time to an accumulator, runs however many fixed
steps that covers, and draws a pose interpolated between the last two states. Long frames
can't trigger a spiral of catch-up steps, and the integrator allocates nothing per step.

## Tested like a simulation

There are 274 tests. They check the properties that matter, not just that code runs:

- **Physics:**
  - a trimmed aircraft stays trimmed;
  - coordinated turns turn at g·tan φ / V;
  - RK4 shows fourth-order convergence;
  - wind drift is exact.
- **Planning:**
  - runway choice and the semicircular rule;
  - the minimum en-route altitude;
  - leg geometry and approach geometry;
  - top of climb and descent;
  - fuel and reserves.
- **Full flights:** both directions in six winds, with:
  - no incidents and every phase in order;
  - touchdown in the touchdown zone below 360 fpm;
  - bank, stall-margin and terrain-clearance limits respected;
  - flown time and fuel close to plan.
- **Requests:** hold, resume and direct-to.
- **Every destination:** flat runways, clear approaches, a clean plan in the site's
  weather, and a full circuit flown without incident.
- **Systems:** fuel burn, gear and flap travel, and pressurization rate and differential limits.
- **Determinism:** bit-for-bit identical runs, and the same physics at any frame rate.

## Fast and accessible first

Every word of the portfolio is plain HTML that works without JavaScript. The 3D scene is an
enhancement and loads only on devices with real WebGL2 hardware:
- a software renderer or data-saver mode starts in Read with a still image and an opt-in;
- reduced motion keeps the camera still: moves cut instead of glide, and it doesn't follow
  the mouse. The flight flies on (pause it on the glareshield, or turn the 3D off in Read).

New sessions open in Fly. The choice is kept for the session, and a link to a section
opens Read at that section. Rendering pauses in background tabs, resolution adapts when
frames run long, and every Fly control is a labeled button that works from the keyboard.
