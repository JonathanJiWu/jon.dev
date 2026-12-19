# Roadmap

The site is built in stages. Each one is shippable on its own, and the plain-HTML
résumé always works no matter what the 3D is doing.

## Done

### Milestone 1: the content-first site
- Astro 7 + strict TypeScript. Every section is plain HTML that works without JavaScript.
- Content from the résumé in `src/data/profile.ts`; case studies as validated Markdown.
- SEO: canonical URLs, Open Graph card, Person structured data, sitemap.
- Accessibility: skip link, visible focus, semantic landmarks. axe-core reports 0
  violations (WCAG 2.2 AA + best practices) on the home page, both case studies and the 404.

### Milestone 2: the flight simulation
- 3-DOF point-mass flight model with an ISA atmosphere, integrated by RK4 at a fixed 120 Hz.
- Vector-field guidance, a three-loop autopilot, and terrain clearance.
- 25 unit tests, including determinism and frame-rate independence.

### Milestone 3: the scene
- Terrain drawn like a synthetic-vision display, with contour lines computed per pixel.
- A dusk sky. Fog uses the same sky function as the dome, so distant hills fade into the matching sky color.
- A procedural four-turboprop transport with correct navigation lights.
- The flight plan drawn in the world: route, active leg, hold and fix beams.
- Sections are waypoints: scrolling sends the aircraft direct to each one.
- A capability check, a still-image fallback, adaptive resolution and pausing in background tabs.

### Milestone 4: the engineering view
- Force vectors, autopilot readouts, a strip chart of loop response, and real-time loop stats.
- Sim-rate control (×1, ×2, ×4).

### Deployment
- GitHub Actions: test, type-check and build on pull requests; deploy to Pages from `main`.

### Milestone 5: a real flight, Fly by default, and a cockpit
- **Simulation:** flaps and gear aerodynamics, fuel-burn mass, thrust lapse and reverse,
  steady wind, and a ground roll with braking.
- **Planner:** runway into the wind, VA/DF/TF legs, MEA from terrain, IFR semicircular
  cruise, TOC/TOD, an RNAV-style approach with TAA-style entry, per-segment time and fuel,
  METARs and a briefing.
- **FMS:** takeoff to parked, fly-by and fly-over turns, holds, direct-to, an FMA; a
  simplified pressurization controller; one FlightData snapshot for every display.
- **World:**
  - two airports with marked runways, taxiways and aprons (fictional at first, Boston since Milestone 6);
  - edge, threshold and end lights, sequenced approach lights and PAPI;
  - a terrain mesh built in a Web Worker.
- **Aircraft:** a lofted fuselage with a livery; airfoil wings; moving flaps, ailerons,
  elevators and rudder; retracting gear; landing lights.
- **Views:** Fly by default (session-remembered) and Read; chase, orbit and cockpit cameras
  with blended transitions; drag, zoom, pinch and keyboard.
- **Cockpit:** PFD, ND, engines, MFD (engines, fuel, pressurization, vertical profile), CDU
  (legs, progress, performance, direct-to, hold) and MCP, all live and clickable.

### Milestone 6: a tactical cockpit over Boston
- **Look:** a night palette from C-130J instrument lighting: matte black, green, muted
  cyan for selection, amber for targets. No white or purple. Terrain drawn as a tactical
  map: 10 m contours, a bright shoreline, a 2 km grid.
- **Cockpit first:** Fly opens in the left seat; the view follows the mouse. The displays
  hold the portfolio (PFD experience, radar projects, engines skills, moving map about,
  datalink contact, keypad education), and clicking one leans in and opens an accessible
  panel.
- **Boston:** real elevation (Terrain Tiles) and real runways (OurAirports) for Logan and
  Hanscom; the city's neighborhoods, towns and highways in lights; the route a U up the
  North Shore and the Merrimack Valley.
- **Takeoff:** a session's first visit starts on Logan's runway 33L, with a skip button;
  later visits, Read and reduced motion start airborne. (Milestone 8: from a stand, taxiing
  out first, in Read too.)

### Milestone 7: destinations and sound
- **Destinations** after takeoff: Seattle, Chicago, Portland (Maine), Shanghai, Beijing,
  Nanjing and Chifeng, each a region with its own elevation data, runways, town lights and
  waypoint loop (chosen per city against the terrain in nine winds).
- **The flight between** on a night globe (Natural Earth lines, great-circle route), sped up
  20 to 90 seconds, with the next region built and warmed up meanwhile; skippable; the
  session remembers where you are.
- **Music:** "Slow Burn" by Kevin MacLeod (CC BY 4.0), off unless chosen, credited.
- Planner: in hilly country the intermediate fix moves out until the descent is 3.5° or less.

### Milestone 8: the flight deck, honestly
- **The panel** laid out after the C-130J main instrument panel drawing (positions and
  proportions at 1.786 mm per drawing pixel): four HDDs, four AMUs, the Ref Set and mode
  annunciator panels, standby instruments, gear, flap and trim, hydraulics, the overhead,
  the center console with CNI-MUs and throttles, ram's-horn yokes. Matte black; no flood
  lights, only the displays, legends and lit switches.
- **Displays are the content:** HDD 1 About, HDD 2 Experience, HDD 3 Projects, HDD 4 a
  C-130J-style PFD; AMUs Contact, Skills, Strengths, Interests; CNIs Destinations and
  Education. Hover brightens a display; a click leans in until it fills the view and the
  display pages through the detail (no pop-up panel). Keyboard: every display, key and
  link is a focusable target over the canvas.
- **Settings on the glareshield:** the Ref Set panels replace the toolbar (only Fly | Read
  stays in the header).
- **Taxi:** a first visit starts parked at a stand and taxis out (a path of straight legs
  and arcs the aircraft follows exactly) before the takeoff, in Fly and in Read.
- **World:** town and house lights in greens, more stars and a faint Milky Way.
- **Exterior:** the KC-130J to the flight manual's three-view at full scale (29.79 m long,
  40.41 m span, 11.94 m tall): C-130 wing planform, AE2100 nacelles with six-blade
  props, external tanks and refueling pods, the upswept tail and swept fin. Known gaps:
  the fixed nose section makes the fuselage about 0.5 m too tall, and the engines hang a
  little low to keep the props' ground clearance.

### Milestone 9: Read, a document of its own
- **A document, not a cockpit:** the same palette, but a calmer reading ink, Plex Sans
  headings, numbered sections with the leg's fix and distance on their rule, and open
  typography in place of boxed panels: a logbook for experience, a spec table for skills.
- **The flight docks:** past the hero, the canvas shrinks into a live window above the
  flight plan, framed for its size (on wide screens; narrow ones put it away while it
  flies on). Read draws far fewer pixels as a result.
- **Figures:** the route here (Shanghai, Beijing, Chicago, Boston: a route, not a scaled
  timeline), and a cabin-pressure loop: the simulation's own controller flown through a
  39-minute flight, with its gains, rate limit, feedback and a bleed-air drop to play
  with. Static without JavaScript; the controls load when the figure is near.
- **Print:** a résumé on paper, with contact details at the top and the links spelled out.

### Projects that stay current
- **shipshot**, a tool of its own ([JonathanJiWu/shipshot](https://github.com/JonathanJiWu/shipshot)),
  makes every product shot from `shipshot.config.js`: `npm run shots` retakes them all from
  the live sites in about a minute.
- `npm run shots:check` lists the projects whose repositories changed since their write-ups
  were last checked; the checks are recorded in `.shipshot/state.json`.
- In Claude Code, `/refresh-projects` does the whole refresh and opens a pull request. Run
  it when you ship something, or on a monthly schedule.
- shipshot is a case study too, with a shot of itself at work on this site.
- A monthly scheduled task in Claude Code runs `/refresh-projects` on the 1st and, when something
  changed, opens a pull request for review.

### Documentation and checks (December 2026)
- The README says what the site is in plain words, with a picture of each view; the
  technical detail is in [`DEVELOPING.md`](DEVELOPING.md).
- [`CLAUDE.md`](../CLAUDE.md) holds the rules every Claude Code session here follows: the
  contact email stays, no secrets, only facts counted at the current commit, the house style.
- Checked on December 16, 2026: axe-core reports 0 violations (WCAG 2.2 AA and best
  practices) on the home page in Read and Fly at desktop and phone widths, on every case
  study and on the 404. Lighthouse scores the home page 99 for performance on an emulated
  phone and 100 on a desktop, and 100 for accessibility, best practices and SEO on both.

## Your turn (content only you can write)

1. **Rewrite the bio** in `src/data/profile.ts` (`about`) in your own voice. The current
   text is a factual draft built from your résumé. A line or two about what draws you to
   simulation would do a lot.
2. **Deepen the C-130J case study** (`src/content/projects/c130j-pneumatics.md`). Cover
   how the pressurization loop was structured, how you validated it, the hardest bug,
   and what you'd do differently. Recruiters remember specifics.
3. ~~Pick GitHub projects to feature.~~ Done, and refreshed in December 2026:
   - **Case studies, in order:** the MilViz flight-simulator work, Forum Listener (formerly
     Reddit Listener), this site, Novel Architect, Isles of Resistance, Cyberpunk 2D77,
     eyelevel, shipshot and ebook_sync.
   - **Compact cards:** Star System, Event Stream Processing and motionSimulation. Pong
     and vector3d came off the site: both were early and are overshadowed by the rest.
   - **Card titles link to the product:** the live site or playable build if there is
     one, otherwise the GitHub repository (`primaryLink` in `src/lib/projectLinks.ts`).
     The MilViz card has neither, so its title opens the case study.
   - **Product shots** are 1600×1000 WebP compositions: real screenshots in browser,
     phone and desktop frames on one shared backdrop, made with shipshot (see above). The
     MilViz one is an illustration, because the add-ons' own screens are proprietary; the
     caption says so (`imageNote`).
4. **eyelevel update notes** (`src/content/projects/eyelevel.md` is the page to refresh as it changes):
   - ~~Move the TMDB key out of the client.~~ Done: the app's own `/api` routes call TMDB.
     The old key is still in the repository's history, so rotate it in your TMDB account
     settings if you haven't.
   - ~~Upgrade from Expo SDK 52.~~ Done: SDK 58.
   - ~~A live demo would lift the card.~~ Done: eyelevel is live at
     <https://eyelevel-pi.vercel.app>, the card's title opens it, and the shot is taken from it.
   - Consider archiving the older watchlist repos (`eye-level`, `eyelevel-v3-frontend`,
     `movie-watchlist*`) so visitors land on the current one. Keep
     `movie-watchlist-react-springboot-mysql` public: the eyelevel page links to it as the 2021 version.
5. **Small fixes on GitHub** (optional now that neither repo is on the site):
   - `vector3d/README.md` lists subtract, dot product and normalize as done, but they're
     commented out in `vector3d.py`.
   - `PongCppRaylib` has a known velocity bug noted in `Ball.cpp`.
6. **Own the flight model.** Read `src/sim/`. It's your domain. Re-tune the parameters in
   `aircraft.ts` and the gains in `autopilot.ts`, and keep `npm test` green. That makes it
   genuinely yours to discuss in interviews.

## Next

- ~~**Pressurization in the C-130J case study.**~~ Done: the cabin-pressure figure from Read
  (Milestone 9), the version you can disturb (gains, a rate limit, feedback and a bleed-air
  drop), is also at the end of the MilViz case study, labeled as this site's own controller.
- **"Take the controls".** Keyboard, touch or gamepad flying, with the autopilot
  as a stability augmentation you can switch off. Opt-in, never in the way of reading.
- **Polish.**
  - a custom domain;
  - Lighthouse CI budgets on pull requests (the December 2026 scores above make a baseline);
  - privacy-friendly analytics (e.g. Plausible or GoatCounter);
  - ~~optional ambient sound~~ done: engine sound and music are switches on the
    glareshield, off by default;
  - an RSS-driven "Writing" section from Critical Bits (the site links to it today).
- **Maybe:** a 6-DOF rigid-body model behind the same interface; a WebGPU renderer once
  it's the safe default.
