<div align="center">

# jon.dev

**Jonathan Wu’s portfolio, set in the cockpit of a plane flying over Boston at night.**<br>
Each screen in the cockpit holds part of the portfolio. Prefer a plain page? Switch to Read.

**[Open the site](https://jonathanjiwu.github.io/jon.dev/)** &nbsp;·&nbsp; [Read view](https://jonathanjiwu.github.io/jon.dev/?view=read)

<br>

<a href="https://jonathanjiwu.github.io/jon.dev/"><img src="docs/images/hero.webp" width="100%" alt="The site in a browser and on a phone. The browser shows the cockpit at night: a head-up display over the windshield and a panel of glowing green screens, each holding part of the portfolio. The phone shows the Read view: Jonathan Wu’s name and introduction over the live flight."></a>

</div>

## Two ways in

- **Fly** is where the site opens. You’re in the pilot’s seat, and the plane flies itself: on your first visit it taxis out at Boston Logan and takes off, then it flies to Hanscom Field, lands and flies back. The screens in front of you hold the portfolio: about, experience, projects, skills, contact and more.
- **Read** is the same portfolio as a regular web page. It’s quick to load, easy to link to, and it prints as a résumé.

Switch between them with the **Fly | Read** button at the top of the page.

## Things to try

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/screen.webp" width="100%" alt="One cockpit screen opened full size: the About page, with buttons to turn its pages, between the autopilot buttons and a checklist.">
      <br><b>Click a screen to open it</b><br>
      It fills the view, and its buttons turn the pages. Press Esc to step back.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/outside.webp" width="100%" alt="The plane seen from behind at night with its wingtip lights on, over a green map of the land with city lights on the horizon.">
      <br><b>Step outside</b><br>
      Press C to watch the plane from behind, or from any angle you like.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/globe.webp" width="100%" alt="The plane above the curve of the Earth at night, which glows green, on its way from Boston to Shanghai, with the distance and time still to go.">
      <br><b>Fly somewhere else</b><br>
      Pick a city on the Destinations screen: Seattle, Chicago, Portland (Maine), Shanghai, Beijing, Nanjing or Chifeng. The plane flies there over the globe, sped up, then flies a loop around the new city.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/read.webp" width="100%" alt="The Read view: the About section as a page of text, with a small live window of the flight and the flight plan beside it.">
      <br><b>Or just read</b><br>
      On a wide screen, the flight keeps going in a small window beside the page, and the plane circles over whichever section you’re reading.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/chart.webp" width="100%" alt="A chart of the plane’s altitude and the cabin’s pressure altitude through a climb, a cruise and a descent, with sliders for the controller’s settings.">
      <br><b>Play with the cabin pressure</b><br>
      A chart of how a plane keeps its cabin pressure steady through a whole flight, with sliders to change how it reacts. It’s the same code that moves the cockpit’s cabin gauges.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/engineering.webp" width="100%" alt="The engineering view: arrows showing the forces on the plane, and a panel of live flight numbers such as altitude, speed and autopilot modes.">
      <br><b>Look under the hood</b><br>
      Turn on the engineering view to see what the simulation is doing: the forces on the plane, what the autopilot is aiming for, and the live numbers behind the instruments.
    </td>
  </tr>
</table>

## Controls

| To | Do this |
| --- | --- |
| Look around | Move the mouse, or drag. Arrow keys work too. |
| Open a screen | Click it. On a touch screen, tap it. With a keyboard, Tab to it and press Enter. |
| Go back | Esc |
| Change the view | C switches between the cockpit, behind the plane, and a view you can swing around it. |
| Zoom | Scroll, or pinch. |
| Reset the view | R |
| Sound, music, pause | The switches at the top left of the instrument panel. Music stays off until you turn it on. |

It works on any device. Phones and tablets get the same cockpit, with touch controls. On a computer without a graphics card, or with data saver on, the site opens in Read with a still picture, and a button to fly anyway. If your device asks for less motion, the camera cuts instead of gliding. And without JavaScript, you still get the Read page.

## Run it on your computer

You need [Node.js](https://nodejs.org/) 22.23 or newer.

```sh
npm install
npm run dev
```

Then open <http://localhost:4321/jon.dev/>. Before you push a change, `npm run ci` runs the same checks GitHub runs: the tests, the type check and a full build.

## Change what it says

You won’t need to touch any page layouts.

- **About me, experience, skills and education** are all in [`src/data/profile.ts`](src/data/profile.ts). The cockpit screens and the Read page both use it.
- **Projects** are in [`src/content/projects/`](src/content/projects/), one file each. If a file’s details have a mistake, the build stops and says where, instead of publishing it.
- **Project screenshots** are retaken with `npm run shots`, using [shipshot](https://github.com/JonathanJiWu/shipshot). `npm run shots:check` lists the projects whose code has changed since their write-ups were last checked. In Claude Code, `/refresh-projects` updates the write-ups and screenshots and opens a pull request for you to review.

## Publish

Merge into `main`, and GitHub Actions publishes the site to GitHub Pages. Pull requests are built and checked too, but not published.

## More detail

- How it’s built, every command, the tests, and hosting it somewhere else: [docs/DEVELOPING.md](docs/DEVELOPING.md)
- How the flight simulation works: [the site’s own case study](src/content/projects/flight-portfolio.md)
- What’s next: [docs/ROADMAP.md](docs/ROADMAP.md)

## Credits

- **Music:** “Slow Burn” by Kevin MacLeod ([incompetech.com](https://incompetech.com)), licensed under [Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/), re-encoded to 112 kbps (`public/audio/slow-burn.mp3`).
- **Runways:** [OurAirports](https://ourairports.com/data/) (public domain).
- **Terrain:** the [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) open dataset on AWS (Mapzen; SRTM, USGS NED, ETOPO1 and other sources, see its attribution).
- **Coastlines, lakes and borders** on the globe: [Natural Earth](https://www.naturalearthdata.com/) (public domain).

The flight is simulated and not for navigation. The code is under the MIT license (see [`LICENSE`](LICENSE)).
