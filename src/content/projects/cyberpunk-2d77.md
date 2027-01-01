---
title: Cyberpunk 2D77
summary: A neon action platformer with roguelite runs, playable in the browser and as a desktop app. Five playable characters, thirteen enemy types, three bosses and two-player local co-op, in plain JavaScript, with 189 automated browser tests gating every deploy.
kind: Personal
period: 2021 – 2026
stack: [JavaScript, HTML5 Canvas, Web Audio, Gamepad API, Electron, Playwright, GitHub Actions]
order: 6
image: ../../assets/projects/cyberpunk-2d77.webp
imageAlt: Cyberpunk 2D77 running in a browser. Paine, at level 7, burns inside a ring of fire on a neon street at night, surrounded by drones, robot dogs and a riot-shield trooper, beneath a giant hologram advertising Verity Companion, “everything you want to hear”. The HUD shows health, heat, the run timer, a boss arriving in 21 seconds and 251 kills.
links:
  - label: Play it
    href: https://jonathanjiwu.github.io/Cyberpunk-2D77/
    kind: play
  - label: Desktop app
    href: https://github.com/JonathanJiWu/Cyberpunk-2D77/releases
    kind: download
  - label: Source on GitHub
    href: https://github.com/JonathanJiWu/Cyberpunk-2D77
    kind: source
---

## The game

Cyberpunk 2D77 is a side-scrolling action platformer built around timed, roguelite runs through a tall, scrolling neon city. Each run goes like this:

1. Pick one of five Individual Contributors, each with two weapons: PAINE's cyber bow, TETSU's twin monoblades, SUDO's EMP blaster, CHROME's hydraulic hammer or FLYER's drones.
2. Drop into the city and fight off growing hordes of thirteen kinds of enemies, which drop XP as RAM sticks, SSDs and CPUs. Every level-up offers three hardware upgrades, from six perks.
3. At 2:30 the Overseer arrives. Next comes NULL, the assassin who isn't there. Once it falls, the Demon GOAT comes for the final fight.

It plays with keyboard and mouse, a game controller or touch, and a second player can join with a controller for local co-op on one screen. There's a desktop app for Windows, macOS and Linux too.

## Engineering

- **Plain JavaScript, no framework.** About 35 modules over an HTML5 canvas cover the world, players, enemies, enemy navigation, bosses, upgrades, input, co-op, rendering and sound.
- **Data-driven tuning.** Balance numbers live in `config.js`, and characters, enemies, bosses, weapons and perks in `database.js`, so tuning the game doesn't mean touching game logic.
- **Enemies that can find you.** Each kind of mover gets a platform graph built from the real jump physics, with cached route fields, so every walker and every boss reaches a player on every platform, the moving ones included.
- **Sound made in the browser.** An original darksynth soundtrack is generated live with Web Audio and gets nastier during boss fights, and the sound effects are synthesized too.
- **Controllers and co-op.** The standard Gamepad API drives play and every menu, with button prompts for the pad in use and rumble. In co-op, enemies go after the nearest player, and the two share their lives and level-ups.
- **Difficulty tuned with bots.** Bot runs play full games with each character to tune the curve.
- **189 automated browser tests.** Playwright plays the game in headless Chromium on a desktop and an emulated phone: controls, every character's kit, all three bosses through to a win, controllers and co-op with mocked pads, enemy navigation soaks, the art pipeline, performance mode and real audio under Chrome's autoplay policy. Another 7 tests play the packaged desktop app, and a Node check covers which files it may serve. GitHub Actions runs the suite in four parallel shards on every push and deploys to GitHub Pages only when it passes. Pushing a version tag builds the desktop installers and attaches them to a GitHub release.

## Since 2021

The first commit landed in August 2021, and the game has grown through more than 300 commits since. Version 3.0, *The Individual Contributor Update*, shipped in November 2026; version 3.4, *The Arsenal Update*, turned each character's primary and special into weapons that level up after boss fights and from rare weapon crates, and added CHROME and FLYER. Version 3.6, *Perks*, in December 2026, turned the level-up upgrades into perks that climb half as fast. Every character now turns to the aim, every enemy sounds like what it's made of, and FLYER's drones fight on their own. Version 3.6.1, a release audit, changed nothing in how it plays: the game fails safer, its first load is 13% smaller, and it works better from a keyboard and with a screen reader. The full history is in the repository's `PATCH_NOTES.md`.
