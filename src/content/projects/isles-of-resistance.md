---
title: Isles of Resistance
summary: A turn-based air-defense strategy game in Godot, with a six-mission campaign on a hand-built map of Taiwan and a skirmish sandbox on generated archipelagos, against an AI that adapts to your defenses. Its deterministic simulation core is tested by bots that play whole campaigns, and CI ships Windows installers.
kind: Personal
period: 2025 – 2026
stack: [Godot 4.8, GDScript, Game AI, Procedural generation, GitHub Actions, NSIS]
order: 5
image: ../../assets/projects/isles-of-resistance.webp
imageAlt: Isles of Resistance on Windows, in two game windows, in its 1.5 look. Behind, the Defend Taiwan campaign’s six missions, with their stars, open over the title screen. In front, a battle turn under a Wave 1 of 4 Inbound alert, with the construct and operations panels, a hex map of Taiwan with counters, the threats panel and the turn log.
links:
  - label: Download for Windows
    href: https://github.com/JonathanJiWu/Isles-of-Resistance/releases/latest
    kind: download
  - label: Source on GitHub
    href: https://github.com/JonathanJiWu/Isles-of-Resistance
    kind: source
---

## The game

Isles of Resistance is a single-player, turn-based air-defense game on a hex map. On your turn you place defenses, research weapons, fly squadrons and launch operations. In the enemy phase, waves of drones, cruise and ballistic missiles, fighters, gunships and bombers fly at your islands while your defenses fire on their own, played out as real-time animations.

It has two modes:

- **Campaign: Defend Taiwan.** Six short missions on a hand-built map of Taiwan and the strait tell the story of the first two weeks of a war, with real places and weapon types and invented characters. Each mission opens with a briefing, adds a few new tools, and ends with a debrief that awards up to three stars. A prologue, calls from cities as they are hit, a note from home in each debrief and an epilogue forty days on follow six invented civilians living through the war.
- **Skirmish.** The full sandbox on an archipelago generated from a seed, with research, cyber operations, carriers, four difficulty levels and a Hall of Fame.

On `main`, not yet in a release, the whole game can also be played by touch on a Windows tablet: drag and pinch the map, hold a finger on anything to see what it is, and give an order in two taps, the first to aim it.

## Systems worth a look

- **A deterministic simulation core.** The game logic lives in `Scripts/core`, independent of the engine: campaign, game state, map generation, pathfinding and enemy AI. It emits event streams that the view layer animates, so the rules never depend on how a frame is drawn.
- **An enemy with its own fog of war.** The AI knows only what its aircraft have seen, plus any defense that fired at them. It routes around known air defenses, remembers where it took losses, shifts its approach between waves, and rebalances each wave against your favorite weapons. Every wave arrives with an intelligence report on how it's adapting.
- **Altitude and terrain that matter.** Flak shreds low flyers but barely touches high bombers, SAMs are the opposite, and lasers hit everything. Radar coverage adds accuracy to every weapon in range. Hills extend weapon range, forests hide structures, and mountains carry long-range radar and force low flyers to detour.
- **A story that feeds back into the rules.** A skirmish runs in four acts of political directives, each with explicit consequences for supplies, research, enemy wave strength and what the enemy knows.
- **No external assets.** Since version 1.5 the game looks like a board war game on a command table: a relief map printed in muted inks, laminated counters and tokens, and a console of metal keys and lamps, all drawn in code. Every sound is synthesized, and three procedurally composed music cues crossfade between planning and battle.

## Tested like a simulation

- A headless GDScript test suite plays simulated full campaigns, and rendered playtests drive the real interface with mouse and keyboard and by touch.
- The four difficulty levels were tuned with simulated campaigns, so each one ramps evenly.
- GitHub Actions runs the suite on every push. A new version on `main` is tagged and released on its own: the release job runs the tests again, builds Windows x64 and ARM64 installers, installs and plays each one on Windows x64 and ARM64, and only then publishes a GitHub release with SHA-256 checksums.
- The game runs on Godot 4.8's GL Compatibility renderer for modest GPUs, and falls back to Direct3D 11 where OpenGL isn't available, as on many ARM laptops.
