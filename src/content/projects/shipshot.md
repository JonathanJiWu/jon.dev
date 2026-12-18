---
title: shipshot
summary: A command-line tool that keeps a portfolio’s projects current. It retakes every product shot from the live sites with Playwright and frames them on one backdrop, reports which projects’ repositories changed since their write-ups were checked, and comes with a Claude Code skill that does the whole refresh as a pull request.
kind: Personal
period: '2026'
stack: [JavaScript, Node.js, Playwright, GitHub REST API, Claude Code, GitHub Actions]
order: 8
image: ../../assets/projects/shipshot.webp
imageAlt: shipshot at work on this site. Behind, a terminal shows a run of npm run shots, with each project’s screenshots captured from its live site, downloaded from its repository or provided, and each shot written. In front, a browser shows this site’s Selected work section, with the first card’s shot and the live flight docked beside it.
links:
  - label: Source on GitHub
    href: https://github.com/JonathanJiWu/shipshot
    kind: source
---

## Why

Every case study on this site has a product shot and a write-up, and both go stale. A
screenshot is taken once, by hand, at whatever size the window was, and a write-up describes
the project as it was that week. shipshot keeps both current. Every product shot on this
site is made with it.

## What it does

- **Shots.** `shipshot.config.js` describes each project's shot: which pages, at what size,
  in what state. Storage is seeded before a page loads, a script clicks through to the right
  screen, and 3D pages render with software WebGL. shipshot captures the pages with
  Playwright (or downloads a screenshot from the project's repository, or frames one taken
  by hand) and frames them in browser windows, app windows and phones on one backdrop.
  `npm run shots` retakes every shot on this site in about a minute.
- **What changed.** `shipshot check` asks GitHub what changed in each project's repository
  since its write-up was last checked: new commits, a new release, a new live site.
  `shipshot mark` records each check in a JSON file that's committed with the site, so every
  refresh is in its history. `shipshot new` lists the public repositories pushed since the
  last check that aren't on the site yet.
- **The refresh.** A Claude Code skill, `/refresh-projects`, runs the whole thing. It checks
  what changed and reads each changed repository. Then it updates the write-up, retakes the
  shots and looks at every image, runs the site's checks, and opens a pull request. It
  states only what a repository or live site shows, adds a project only once it's
  confirmed, and never merges.

## How it works

- A finished shot is a self-contained HTML page: the backdrop, the frames and the
  screenshots inlined as data URLs. Chromium renders it and its own encoders write the WebP,
  so there's no image library and nothing native. The only dependency is a font.
- The layouts are drawn on a fixed 1600 × 1000 stage and scaled to any size. A phone's
  status bar takes the color of the top of its screenshot, so it reads as part of the app.
  The color is the median of the top rows, so a logo doesn't skew it.
- The address bar comes from the page's URL, with the product's name in bold. Local and
  private addresses never appear in a shot.
- Change tracking counts the commits since the recorded one with GitHub's compare API. If
  the history was rewritten, it falls back to the commits since the check's date. When
  GitHub's API refuses a repository, as it does past its rate limit or in a cloud session
  that can't reach it, shipshot reads it with git instead: the head commit from
  `git ls-remote`, and the new commits from a clone of the commits alone.

## Tested

82 tests run on Node's built-in test runner. They cover config validation, layouts and
frames, and the CLI end to end. They also run the GitHub client against a fake GitHub with
rewritten histories, rate limits, a token GitHub refuses and repositories it won't answer
for, which shipshot then reads with git. One test runs the whole
pipeline in a real browser: it captures a local page with seeded storage and a hidden
element, frames it, and checks the pixels. Type tests check the published types against
Playwright's own. GitHub Actions runs all of it on Node 20, 22 and 24.
