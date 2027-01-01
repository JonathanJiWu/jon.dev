// The product shots on the Selected work cards, made with shipshot
// (https://github.com/JonathanJiWu/shipshot):
//
//   npm run shots -- <project>     retake and re-frame one project's shot
//   npm run shots:check            what changed in each project's repo since it was last checked
//
// In Claude Code, /refresh-projects brings the write-ups and shots up to date as a pull request.
import { milvizDisplays } from './shots/milviz-mfd.js';

const GH = 'https://jonathanjiwu.github.io';
const hideDemoNote = '.demo-note { display: none !important; }';
// Isles of Resistance's screenshots, at its 1.5.0 release (the Command Table look).
const islesShots = 'https://raw.githubusercontent.com/JonathanJiWu/Isles-of-Resistance/43be32505f70886284aa1f19a638a9363556f04b/docs/screenshots';

// Novel Architect's own sample novel (novel_architect.py, _demo_answers), so its screens show a
// plan in progress rather than empty forms.
const novel = {
  story_identity: 'A grieving archivist uncovers a hidden history that could either save her city or destroy it.',
  reading_experience: 'A tense, immersive mystery with intimate emotional stakes and a growing sense of dread.',
  genre: 'Literary fantasy thriller',
  target_audience: 'Adult readers who enjoy character-driven mysteries and morally complicated worlds.',
  tone_atmosphere: 'Gritty, atmospheric, intimate, and quietly ominous.',
  core_theme: 'Memory shapes identity; the past cannot be erased without cost.',
  protagonist: 'Mara, a disgraced archivist whose family was destroyed by a government cover-up and who wants to restore the truth at any cost.',
  antagonist: 'The Ministry of Memory, which believes public forgetting is the only true stability.',
  world_system: 'A city built atop memory archives where public records are weaponized to control social order.',
  central_conflict: "Mara must expose the city's hidden history before the ministry burns the archives and remakes reality.",
  plot_architecture: "A mystery-driven rising-stakes plot with a mid-point revelation that turns the protagonist's goal into a larger moral crisis.",
  subplots: "A sibling relationship, a political romance, and a secret apprenticeship all deepen the story's moral complexity.",
  scene_architecture: 'Opening revelation, false hope, collapse, crisis, and final act of truth.',
  narrative_voice: "Third-person limited from Mara's perspective with occasional brief flashes of institutional perspective.",
  style_charter: 'Lean prose, concrete detail, emotional restraint, and sharp insight rather than melodrama.',
  opening_chapter: 'Mara discovers a sealed chamber that contains proof that an official tragedy was staged.',
  consistency_rules: 'Magic, if present, is always tied to memory and cannot rewrite events; all secrets must have emotional consequences.',
  deferred_decisions: 'The exact chapter structure and final epilogue wording will be designed during drafting.',
};
const settled = ['story_identity', 'genre', 'target_audience', 'core_theme', 'protagonist', 'antagonist', 'world_system', 'central_conflict', 'reading_experience', 'tone_atmosphere'];
const novelProject = (theme, states) => ({
  'novel-architect-project': { title: 'The Memory Archive', answers: novel, question_states: states, ideas: [], materials: [], theme },
  'novel-architect-signin-prompt-dismissed': String(Date.now()),
});

/** @type {import('shipshot').Config} */
export default {
  out: 'src/assets/projects',
  sources: 'shots/sources',
  content: 'src/content/projects/{id}.md',
  owner: 'JonathanJiWu',
  // Repos `shipshot new` shouldn't suggest: not projects, turned down or taken off the site on
  // purpose, or eyelevel's earlier versions (its page links the 2021 one).
  ignore: [
    'JonathanJiWu/JonathanJiWu',
    'JonathanJiWu/neetcode-submissions',
    'JonathanJiWu/PongCppRaylib',
    'JonathanJiWu/vector3d',
    'JonathanJiWu/eye-level',
    'JonathanJiWu/eyelevel-v3-frontend',
    'JonathanJiWu/movie-watchlist*',
    'JonathanJiWu/5001_final_project',
  ],
  theme: 'night',
  font: 'node_modules/@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-normal.woff2',

  projects: {
    'c130j-pneumatics': {
      title: 'Aircraft systems for flight-simulator add-ons',
      layout: milvizDisplays,
      glow: ['rgb(90 230 150 / 0.20)', 'rgb(116 201 193 / 0.14)'],
      glowAt: ['50% 8%', '86% 92%'],
      notes:
        'Professional work at Military Visualizations, with no public repository. The add-ons’ own screens are proprietary, so the shot is an illustration of the kind of displays built (shots/milviz-mfd.js) and the card’s caption says so. Never replace it with a real product screenshot.',
    },

    'reddit-listener': {
      title: 'Forum Listener',
      repo: 'JonathanJiWu/forum-listener',
      url: `${GH}/forum-listener/`,
      layout: 'overlap',
      glow: ['rgb(40 150 130 / 0.30)', 'rgb(40 150 130 / 0.14)'],
      glowAt: ['18% 12%', '86% 92%'],
      shots: {
        home: { path: '/', viewport: [1200, 900], css: hideDemoNote },
        listen: {
          path: 'digests/dg_wqnfggnypy/listen/index.html',
          viewport: [1200, 900],
          css: hideDemoNote,
          // A few seconds into the episode, with "Follow along" off so the page stays at the top.
          prepare: async (page) => {
            await page.evaluate(async () => {
              const follow = [...document.querySelectorAll('input[type=checkbox]')].find((i) => /follow/i.test(i.closest('label')?.textContent ?? ''));
              if (follow?.checked) follow.click();
              const audio = document.querySelector('audio');
              audio.muted = true;
              audio.currentTime = 31;
              await audio.play();
            });
            await page.waitForTimeout(1800);
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.waitForTimeout(300);
          },
        },
      },
      notes: 'The listen shot is the AITA thread’s episode in the demo. The demo’s digest IDs change when it’s rebuilt: if the page is gone, take the thread’s new ID from the demo’s home page.',
    },

    'flight-portfolio': {
      title: 'This site',
      repo: 'JonathanJiWu/jon.dev',
      url: `${GH}/jon.dev/`,
      layout: 'browser-phone',
      glow: ['rgb(70 230 130 / 0.22)', 'rgb(70 230 130 / 0.14)'],
      glowAt: ['30% 12%', '86% 92%'],
      shots: {
        // Four minutes into the flight, from the cockpit.
        cockpit: {
          path: '?scene=on&at=240',
          viewport: [1280, 800],
          webgl: true,
          waitUntil: 'load',
          storage: { session: { 'jw:welcome': 'closed' } },
          prepare: async (page) => {
            await page.waitForTimeout(16000);
            await page.mouse.move(640, 400);
            await page.waitForTimeout(1500);
          },
          filter: 'brightness(1.14) contrast(1.04)',
        },
        // The Read view on a phone, with the flight docked above it.
        phone: {
          path: '?scene=on&at=200',
          viewport: [390, 844],
          mobile: true,
          webgl: true,
          waitUntil: 'load',
          storage: { session: { 'jw:view': 'read', 'jw:welcome': 'closed' } },
          wait: 14000,
        },
      },
      notes: 'The site itself; the visitor is already on it, so the card title links to GitHub.',
    },

    'novel-architect': {
      title: 'Novel Architect',
      repo: 'JonathanJiWu/novel_planner',
      url: `${GH}/novel_planner/`,
      layout: 'browser-phone',
      glow: ['rgb(120 160 120 / 0.20)', 'rgb(210 150 80 / 0.26)'],
      glowAt: ['24% 14%', '84% 70%'],
      shots: {
        // The Master blueprint, in the dark theme, for the sample novel.
        blueprint: {
          path: '/',
          viewport: [1280, 800],
          storage: { local: novelProject('dark', Object.fromEntries(Object.keys(novel).map((id) => [id, { certainty: settled.includes(id) ? 'settled' : 'provisional' }]))) },
          prepare: async (page) => {
            await page.waitForTimeout(1200);
            await page.getByText('Master blueprint', { exact: true }).first().click();
            await page.waitForTimeout(900);
            await page.evaluate(() => window.scrollTo(0, 0));
          },
        },
        // The Characters stage on a phone, in the paper theme, at the protagonist's answer.
        phone: {
          path: '/',
          viewport: [390, 844],
          mobile: true,
          storage: { local: novelProject('paper', { protagonist: { certainty: 'settled' }, antagonist: { certainty: 'settled' } }) },
          prepare: async (page) => {
            await page.waitForTimeout(1200);
            await page.locator('button[aria-label="Open menu"]').first().click();
            await page.waitForTimeout(500);
            await page.getByText('Characters', { exact: true }).first().click();
            await page.waitForTimeout(900);
            await page.evaluate(() => {
              const answer = [...document.querySelectorAll('textarea')].find((t) => t.offsetParent && /Mara/.test(t.value));
              const card = answer?.closest('article, section, .question-card, .question') ?? answer;
              if (card) window.scrollTo(0, card.getBoundingClientRect().top + window.scrollY - 64);
            });
            await page.waitForTimeout(400);
          },
        },
      },
    },

    'isles-of-resistance': {
      title: 'Isles of Resistance',
      repo: 'JonathanJiWu/Isles-of-Resistance',
      layout: 'windows',
      glow: ['rgb(40 150 190 / 0.26)', 'rgb(220 70 60 / 0.14)'],
      glowAt: ['22% 14%', '82% 86%'],
      shots: {
        // The Defend Taiwan campaign over the title screen, then a battle turn (Mission 5, turn 3).
        campaign: { download: `${islesShots}/campaign.png`, title: 'Isles of Resistance' },
        crossing: { download: `${islesShots}/crossing.png`, title: 'Isles of Resistance' },
      },
      notes: 'A Windows game: the sources are full-window screenshots (1600×900) from its repository’s docs/screenshots, pinned to the commit of its 1.5.0 release (43be325), so they show a released look. For a newer release, point islesShots at its commit; the game’s tests/screenshots.gd captures more screens, a plain title screen among them.',
    },

    'cyberpunk-2d77': {
      title: 'Cyberpunk 2D77',
      repo: 'JonathanJiWu/Cyberpunk-2D77',
      url: `${GH}/Cyberpunk-2D77/`,
      layout: 'browser',
      glow: ['rgb(0 200 255 / 0.22)', 'rgb(255 140 60 / 0.16)'],
      glowAt: ['24% 12%', '84% 88%'],
      shots: {
        action: { file: 'shots/sources/cyberpunk-2d77/action.webp' },
      },
      notes:
        'The action frame is staged in the real game: a bot played a seeded run to level 7, then a script gathered a crowd and fired the special. shipshot can’t retake it; take a new frame by hand (or with a staging script in the game’s repo) when the game’s look changes.',
    },

    shipshot: {
      title: 'shipshot',
      repo: 'JonathanJiWu/shipshot',
      layout: 'overlap',
      glow: ['rgb(70 230 130 / 0.20)', 'rgb(70 230 130 / 0.12)'],
      glowAt: ['20% 10%', '88% 92%'],
      shots: {
        // A real run of `npm run shots` on this site (shots/terminal.html), in an app window.
        terminal: { url: new URL('./shots/terminal.html', import.meta.url).href, viewport: [960, 690], frame: 'window', style: 'mac', title: 'Terminal' },
        // What it made: the Selected work cards, in Read view, with the flight docked beside them.
        work: {
          url: `${GH}/jon.dev/?scene=on&at=240#work`,
          viewport: [1280, 800],
          webgl: true,
          waitUntil: 'load',
          storage: { session: { 'jw:welcome': 'closed' } },
          wait: 14000,
        },
      },
      notes: 'Its own shot: the terminal is a real run of shipshot on this site, rendered by shots/terminal.html. Re-run `npm run shots` and paste its output there when the output format changes.',
    },

    eyelevel: {
      title: 'eyelevel',
      repo: 'JonathanJiWu/eyelevel',
      url: 'https://eyelevel-pi.vercel.app',
      layout: 'browser-phone',
      glow: ['rgb(230 160 60 / 0.20)', 'rgb(200 90 50 / 0.16)'],
      glowAt: ['26% 14%', '84% 72%'],
      shots: {
        // Discover in the dark theme, from the live site.
        discover: { path: '/', viewport: [1280, 800], colorScheme: 'dark', waitUntil: 'load', wait: 6000 },
        // Interstellar's page on a phone, in the light theme.
        phone: { path: '/movie/157336', mobile: true, colorScheme: 'light', waitUntil: 'load', wait: 6000, crop: 676 },
      },
      notes: 'Captured from the live site, with real posters. The theme follows the browser, so each shot sets colorScheme.',
    },

    'ebook-sync': {
      title: 'ebook_sync',
      repo: 'JonathanJiWu/ebook_sync',
      layout: 'overlap',
      glow: ['rgb(70 140 210 / 0.24)', 'rgb(80 190 130 / 0.14)'],
      glowAt: ['20% 12%', '86% 90%'],
      shots: {
        // The library after a few Syncs: a new edition of the book being read is held back.
        library: { file: 'shots/sources/ebook-sync/library.webp', address: '127.0.0.1:28766' },
        // Just paired over USB: the one line it changed in the Kobo’s settings file.
        paired: { file: 'shots/sources/ebook-sync/paired.webp', address: '127.0.0.1:28766' },
      },
      notes:
        'No live site: the app runs locally, at 127.0.0.1:28766. The frames are staged with the real app, built from the repository and run the way its browser tests run it (e2e/ui.test.js): kobosim plays a Kobo Libra 2, a stand-in plays the Kobo store, and the books are mkfixtures’ sample books. The card’s caption says so. shipshot can’t retake them; stage new ones when the app’s look changes.',
    },

    // The compact cards under More projects: no shot, but their repositories are checked too.
    'star-system': { title: 'Star System', repo: 'JonathanJiWu/star-system' },
    'event-stream-processing': { title: 'Event stream processing', repo: 'JonathanJiWu/Event-Stream-Processing' },
    'motion-simulation': { title: '1D motion as discrete events', repo: 'JonathanJiWu/motionSimulation' },
  },
};
