---
title: Novel Architect
summary: A guided workspace that takes a novel from its first spark to a plan that’s ready for chapter one. Ten stages of questions, answered one at a time, are checked against each other and gathered into a fourteen-part Master Blueprint. It runs as a website, an offline Android app and a server, saves every keystroke, and Playwright tests it end to end.
kind: Personal
period: '2026'
stack: [JavaScript, Python, FastAPI, SQLite, Supabase, Capacitor, Playwright]
order: 4
image: ../../assets/projects/novel-architect.webp
imageAlt: Novel Architect on a laptop and a phone. The laptop shows the Master Blueprint of a sample novel, The Memory Archive, in dark mode, with a Ready to write Chapter One? summary above the project snapshot. The phone shows the Characters question in the warm Parchment theme, with the earlier answers it builds on and a protagonist answer marked Essential and Settled for now.
imageNote: With a sample novel built from the app’s own demo answers.
links:
  - label: Live site
    href: https://jonathanjiwu.github.io/novel_planner/
    kind: live
  - label: Android app
    href: https://github.com/JonathanJiWu/novel_planner/tree/main/releases
    kind: download
  - label: Source on GitHub
    href: https://github.com/JonathanJiWu/novel_planner
    kind: source
---

## What it does

Novel Architect replaces a blank outline with ten connected stages: story identity, reader promise, tone and voice, theme, characters, world and internal logic, conflict and plot, subplots, scenes and chapters, and continuity. Every stage has a purpose, an exercise, a completion standard and common pitfalls. Every question explains what it asks and why, what a strong answer looks like, and a weak one and how to improve it, and shows the earlier answers it builds on.

**One question at a time** walks through the open decisions, essential ones and prerequisites first. On phones and tablets, **Speak or type your answer** opens a full-screen writing space with the keyboard up, ready for the keyboard's voice typing, and the screen stays on while the writer thinks.

Planning stays flexible. Each decision is marked essential, important, optional, deferred or intentionally unknown, and as needing development, provisional or settled. Ideas go into an inbox, and each one records where it went: used, adapted, repositioned, made a subplot, saved for another work or removed. Instead of overwriting an answer, the writer can keep up to six alternatives, each with what it gives the story and what it costs, and swap one in without losing the other. Ten consistency checks put linked decisions side by side, such as the ending and the promise made to readers, for the writer to judge, and a tension holds up readiness until it is resolved or marked deliberate. Imported notes stay source material until the writer decides otherwise.

Everything comes together in the **Master Blueprint**, a fourteen-part plan on screen and in every export, with each decision's status, trade-offs and alternatives. The blueprint, the overview and every export include a **Ready to Write Chapter One?** assessment, built only from the writer's own decisions. There are three looks, Dark, Bright and Parchment, and three text sizes.

## Four ways to run it, one codebase

| Run it as | Where projects live | Accounts |
|---|---|---|
| [Live site](https://jonathanjiwu.github.io/novel_planner/) on GitHub Pages | This browser (IndexedDB), or the writer's account | Optional accounts through Supabase |
| Android app | This phone, offline, or the writer's account | Optional accounts through Supabase |
| Single-user local server | A JSON file on your computer | None |
| Account-based server | SQLite or Supabase | Real accounts |

Planning starts without an account. On the live site and in the Android app, signing in with Google or GitHub moves the work done so far into an account, in a free Supabase project that the site and the app use directly, without a server of their own. Blank answers are filled, nothing is overwritten, and any answer that differs is kept as tentative material. A copy stays on the device, so the project opens and saves offline and syncs when the connection returns. On Android, sign-in opens in the phone's browser and returns to the app through a deep link.

The Android app is a Capacitor wrapper around the same web code, with a small native plugin to save exports, print and color the system bars. It follows Android's Back button through the editor, menu and pages.

## Never losing work

Every keystroke is kept as a draft right away, and the project saves moments later, at once when the writer changes pages or leaves. Saves retry, there's a warning before closing with unsaved changes, and text typed just before a crash is recovered on the next start. Every save carries the revision it was based on, so a save from an outdated tab is rejected and the writer chooses which version to keep. An older draft never overwrites newer work: it is kept as material to review. If the device's storage is full, the save fails with a lasting banner instead of hanging, and the export, built on the device from what's on screen, still works.

## Accounts and data

- Passwords are hashed with scrypt, and sessions are signed tokens that can be revoked.
- Failed logins and registrations are rate-limited.
- Schema changes are applied by numbered migrations at startup, after the server writes a backup of the database.
- With Supabase, Row Level Security limits each user to their own project, tokens are verified with the project's JWKS, and the browser loads the Supabase client, served from the site itself, only in that mode. On the website, deleting an account removes its novel, its profile and its sign-in, and everything of it on the device.
- Without a server, the website and the app save through two database functions that are atomic, revision-checked, size-limited and open only to signed-in users, and are tested on PostgreSQL.
- On the account-based server, signing in works the same way: a visitor's work moves into the account without overwriting anything.
- PDF exports are bounded: refused above 1,000 pages or a minute of work, at most two at a time, and ten a minute per account or visitor. Request bodies are capped, and login attempts count before the password is checked.
- A Content-Security-Policy allows scripts and styles only from the site, and every browser test fails on a policy violation.

Exports come as Markdown or PDF in the Master Blueprint's structure, built from one shared document in Python and in the browser, and PDF exports keep Chinese, Japanese, Korean, Cyrillic and Greek text.

## Tested end to end

- **Python tests** cover the planning model, the API, the database, exports and the servers. A randomized test checks that Python's exports and the browser's agree on tricky text. In CI, the Supabase schema is applied to a real PostgreSQL database, and the run fails if any Python test is skipped.
- **The Playwright suite** starts real servers (local, account-based and the static Pages build) and drives Chromium through the main journeys: autosave and reload, imports, conflicts between tabs, sign-in and sign-out, expired sessions, administration, exports, themes and the phone layout.
- **The account suite** runs the website and the Android app with accounts on against a stand-in for Supabase: sign-up and sign-in, Google and GitHub sign-in completed and canceled, sync and conflicts between two devices, privacy between accounts, expired sessions, offline use and the Android app's browser sign-in.
- **The mobile suite** runs the static build the Android app packages on emulated phones. It checks text sizes and touch targets on every page, the menu drawer and the full-screen editor, voice typing (input-method compositions driven through Chromium, which nothing may interrupt), saving when the app is hidden, recovery after the renderer is killed mid-save, and a full close and reopen.

Pushes to `main` run the full suite, build the static site, deploy it to GitHub Pages and smoke-test the live URL.
