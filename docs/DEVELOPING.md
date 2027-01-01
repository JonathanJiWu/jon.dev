# Developing jon.dev

The technical side of the site: how to run and check it, how it's put together, how it's
tested and how it's published. The [README](../README.md) says what the site is, in plain
words; [the site's case study](../src/content/projects/flight-portfolio.md) explains how the
simulation works.

## Overview

Jonathan Wu's portfolio, with a live flight simulation. It opens in **Fly**, in the left
seat of a flight deck laid out after the C-130J main instrument panel, at night, whose
displays hold the portfolio: About, Experience and Projects on the head-down displays,
Contact, Skills, Strengths and Interests on the four AMUs above them. Click one and the
view leans in until it fills the screen, and the display itself pages through the detail.
The site's settings (clicks, engine sound, music, view, pause, engineering, text version)
are switches on the Ref Set panels on the glareshield.

Outside, the aircraft (a KC-130J drawn to its flight manual's three-view, flown by a
generic four-engine turboprop model) flies a planned instrument flight from Boston Logan
to Hanscom Field and back, over real terrain drawn as a tactical map. A first visit
starts parked at a stand at Logan: it taxis out to runway 33L and takes off by itself (in
Read too). After takeoff, **Destinations** (on the console's CNI) flies on to Seattle,
Chicago, Portland (Maine), Shanghai, Beijing, Nanjing or Chifeng: a sped-up great-circle
flight over a night globe, then the arrival and a circuit there. Chase and orbit views
too, music if you want it, and every instrument reads the same simulation.

**Read** is a document of its own: a fast, plain-HTML portfolio over the hero's live flight,
which then docks into a small window beside the page (on wide screens) as you read. Each
section is a waypoint; scroll to one and the aircraft holds over it. Two figures show
other kinds of work: the route here, and a cabin-pressure control loop you can tune, flown
by the same code as the cockpit's cabin gauges. Read prints as a three-page résumé, on Letter
or A4: the print rules are under `@media print` in `src/styles/global.css` and in the
components, and anything marked `no-print` stays on screen only. Print to PDF after adding
content to check it still fits. The **engineering view** shows the forces, control loops and
timing underneath.

## Run and check

Requires Node.js **22.23 or newer** (see `.nvmrc`).

```sh
npm install
npm run dev        # http://localhost:4321/jon.dev/
npm test           # unit tests (Vitest)
npm run check      # type-check .astro and .ts files
npm run build      # production build into dist/
npm run preview    # serve dist/ locally
npm run ci         # test + check + build, exactly as CI runs it
```

Useful URL parameters:

| Parameter       | Effect                                                                          |
| --------------- | ------------------------------------------------------------------------------- |
| `?view=fly`     | Open in Fly (the default for a new session) or `?view=read` in Read.            |
| `?at=600`       | Start that many seconds into the flight (deterministic): `?at=610` is on final. |
| `?scene=on`     | Force the 3D scene on, even where the site would decline (software GPU, etc.).  |
| `?poster`       | Capture mode: hides the page and freezes a deterministic frame for stills.      |

In Fly: drag to look around, scroll or pinch to zoom, `C` cycles chase, orbit and
cockpit, arrow keys orbit or look, `R` resets the view, `Esc` leaves an instrument.
Click a cockpit display to lean in to it; click its keys to press them.

## Updating the content

All the text comes from three places. You shouldn't need to touch any markup.

- **`src/data/profile.ts`** holds the intro, bio, facts, what you're looking for, skills,
  strengths, interests, experience (teaching and robotics included) and education. To add
  a role, append to `experience`; its `group` puts it under Software engineering, Teaching
  or Other roles, and `tag` adds a note such as Part-time. The cockpit displays read the same data.
- **`src/content/projects/*.md`** holds the projects, one Markdown file each. The
  frontmatter is validated at build time against the schema in
  `src/content.config.ts`, so a typo fails the build instead of shipping:

  ```yaml
  ---
  title: eyelevel
  summary: One or two sentences for the card.
  kind: Personal            # Professional | Personal | Study | Teaching
  period: Since 2025
  stack: [React Native, Expo, TypeScript]
  order: 5                  # card order, ascending
  featured: true            # true: card with screenshot + its own page; false: compact card
  status: In progress       # optional tag
  image: ../../assets/projects/eyelevel.webp   # optional; needs imageAlt
  imageAlt: What the screenshot shows, for screen readers.
  imageNote: Optional caption under the screenshot.
  figure: cabin-loop        # optional: an interactive figure after the case study
  links:
    - { label: Live site, href: https://example.com, kind: live }   # live | play | download | source | other
  ---
  The case study, in Markdown (featured projects only).
  ```

  The card's title links to the first `live` or `play` link, otherwise to the `source`
  link, otherwise to the case study. Every link also appears as a button.
- **`src/content/writing/*.md`** holds the dev blog, one Markdown file per post, each with
  its own page at `/writing/<file name>/`. A post that names a project links back to its
  case study, and the case study links to the post:

  ```yaml
  ---
  title: The post's title
  summary: One or two sentences, under the title and in link previews.
  date: 2026-12-19          # the day it was published
  project: eyelevel         # optional: the project's file name in src/content/projects/
  ---
  The post, in Markdown.
  ```
- **The product shots** in `src/assets/projects/` (1600×1000) are made with
  [shipshot](https://github.com/JonathanJiWu/shipshot) from `shipshot.config.js`: which
  pages each shot shows, at what size and in what state. Astro resizes and converts them at
  build time. Like the stills below, shipshot needs Playwright.

  ```sh
  npm run shots                      # retake and frame every shot
  npm run shots -- reddit-listener   # just one project
  npm run shots:check                # which projects' repositories changed since their write-ups were checked
  ```

  In Claude Code, `/refresh-projects` (in `.claude/skills/`) brings the write-ups and shots
  up to date and opens a pull request for you to review. Checks are recorded in
  `.shipshot/state.json`.

## Stills

After changing how the scene *looks*, regenerate the still image and the social card:

```sh
npm run build && npm run poster   # needs: npm i -D playwright && npx playwright install chromium
```

## Architecture

```text
src/
  sim/        Plain TypeScript, no DOM, no three.js:
                dynamics.ts, ground.ts      flight model (RK4) and ground roll
                planner.ts, navdata.ts      flight planning, runways, wind, geometry
                fms.ts, autopilot.ts        phases, LNAV/VNAV, holds, direct-to; control loops
                systems.ts                  fuel, gear, flaps, simplified pressurization
                flightData.ts               the one snapshot every display reads
                simulation.ts               fixed-step loop tying it together
  world/      Terrain, airports and fixes: pure functions shared by physics and graphics.
                regions.ts                  Boston and the seven destinations: airports, waypoints, towns
                dem.ts, geo.ts              elevation grids; lat/lon ↔ local plane; great circles
                data/airports.ts            runways from OurAirports (generated, Chifeng corrected)
  scene/      three.js rendering. Reads the simulation, never writes to it:
                main.ts                     render loop, input, Fly/Read
                cameraRig.ts                chase / orbit / cockpit, blended transitions
                aircraftModel.ts, airframe.ts   the aircraft, and the shape it shares with the cockpit
                cockpit/                    flight deck geometry and the six canvas displays
                terrainMesh.ts, terrain.worker.ts, groundLights.ts, airportLayout.ts
                globe.ts                    the night globe for flights between regions
                hud.ts, routeViz.ts, labels.ts, engineering.ts
  scripts/    boot.ts: Fly/Read, section tracking, the "should this device run 3D?" decision.
  components/ Astro components (hero, sections, Fly HUD, flight plan, engineering panel…).
  data/       profile.ts: the résumé content.
  content/    Markdown case studies and dev blog posts.
  pages/      index, /projects/[slug]/, /writing/[slug]/, 404, robots.txt.
```

**Why the split.** The simulation has no rendering dependency, so it runs and is tested
in Node. The terrain function that builds the mesh also feeds the planner's minimum
altitudes and the flight's terrain checks, so the graphics and the physics can't disagree.
And every instrument reads one `FlightData` snapshot per frame, so no two can disagree.

**The real-time loop.** Physics runs at a fixed 120 Hz using RK4, and the autopilot at
60 Hz. Each animation frame adds its wall-clock time to an accumulator, runs however
many fixed steps that covers, then draws a pose interpolated between the last two
states. The physics is identical at any frame rate, and a test proves it.

**Fly and Read.** A small inline script picks the view before first paint, so nothing
flashes. New sessions fly; the choice is kept for the session; a link to a section reads.
`boot.ts` (about 7 KB gzipped) then decides whether to fetch the 3D chunk (about 230 KB gzipped):

```text
no WebGL2 ............................ Read with a still image, no Fly/Read switch
software renderer (no GPU) ........... Read with a still image + "Fly anyway"
Save-Data ............................ Read with a still image + "Fly anyway"
prefers-reduced-motion ............... camera moves cut, not glide; no mouse look
visitor turned the backdrop off ...... Read with a still image + "Turn it on" (this session)
otherwise ............................ the live scene fades in over the still
```

Without JavaScript there is only Read.

While it runs, the scene pauses in background tabs, lowers its resolution when frames
run long, and falls back to the still image if the GPU context is lost.

## Deploying

The site deploys to **GitHub Pages** through GitHub Actions (`.github/workflows/deploy.yml`).
Pull requests are tested, type-checked and built. Pushes to `main` also deploy.

Pages is set to build from GitHub Actions (**Settings → Pages → Build and deployment →
Source**); a fork needs that setting once. Merging to `main` publishes to
`https://jonathanjiwu.github.io/jon.dev/`.

The URL is detected automatically by `actions/configure-pages`, so these later changes
need no code edits:

- **Custom domain.** Buy one, add it under Settings → Pages → Custom domain, and point
  DNS at GitHub as GitHub's instructions describe. The base path becomes `/` on its own.
- **Root URL on github.io.** Rename this repository to `JonathanJiWu.github.io`. That
  name is currently used by the Per Scholas homework repository, which would need
  renaming first.

To deploy somewhere other than GitHub Pages, run `npm run build` with
`SITE_URL=https://your.domain BASE_PATH=/` and upload `dist/`. Any static host works,
for example Cloudflare Pages, Netlify or Vercel.

## Testing

`npm test` runs 275 tests in about 10 seconds: 262 on the simulation and the world, and 13
on the site itself (the cabin-pressure figure, the house style of its text and the dev blog's,
and where project links go). The simulation and world tests cover:

- physics: ISA against standard tables; trimmed flight stays trimmed; coordinated turns at
  g·tan φ / V; RK4 fourth-order convergence; exact wind drift; flaps, gear and thrust lapse;
- ground roll: rotation distance matches the planner, braking never rolls backward;
- navigation: bearings, magnetic variation, runway designators, the E6B wind triangle,
  runway selection;
- planning, in six winds each way: runway into the wind, semicircular cruise altitudes,
  minimum en-route altitude, leg order, approach geometry and entry, top of climb/descent,
  fuel and reserves, no warnings;
- full flights both ways in five winds: no incidents, every phase in order, touchdown in
  the touchdown zone below 360 fpm, envelope and terrain clearance, time and fuel near plan;
- hold, resume and direct-to; systems limits; the FlightData snapshot against the state;
- determinism, frame-rate independence, warm-up, and the terrain (flat runways, clear approaches);
- every destination: its elevation data, flat runways, clear approaches, a clean plan and a
  full circuit flown without incident.

## Data

Runways come from [OurAirports](https://ourairports.com/data/) (public domain). Elevation
in `public/data/bos.dem` is derived from the [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)
open dataset on AWS (Mapzen; SRTM, USGS NED, ETOPO1 and other sources, see its
attribution); `scripts/build-dem.py` rebuilds them (`public/data/*.dem`, one per region).
Coastlines, lakes and borders on the globe (`public/data/world.bin`, from
`scripts/build-world.py`) are from [Natural Earth](https://www.naturalearthdata.com/)
(public domain). Simulated, not for navigation.

Credits for the music and the data are in the [README](../README.md#credits). The code is
MIT-licensed (see [`LICENSE`](../LICENSE)).
