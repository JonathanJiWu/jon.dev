---
title: EyeLevel
summary: A movie app for web, iOS and Android from one React Native codebase, live on the web. It has typo-tolerant search, filters for cinephiles, where each film is streaming, curated Editor's Choice lists and watchlists shared with friends on Firebase, and serves movie data through its own server, so the TMDB key never reaches a browser.
kind: Personal
period: 2025 – 2026
stack: [React Native, Expo Router, TypeScript, Firebase, Node.js, Playwright, Jest]
order: 7
image: ../../assets/projects/eyelevel.webp
imageAlt: EyeLevel's live site on a laptop and a phone. The laptop shows Discover in the dark theme, with lens cards such as Hidden gems, The canon, Neo-noir and French New Wave above a Now showing grid of posters, and tabs for Discover, Editor's Choice, My lists, Friends and Profile. The phone shows the Interstellar page in the light theme, with its tagline, score, genres and Add to watchlist button.
links:
  - label: Live site
    href: https://eyelevel-pi.vercel.app
    kind: live
  - label: Source on GitHub
    href: https://github.com/JonathanJiWu/eyelevel
    kind: source
---

## What it does

- **Discover.** Popular movies, fast search that matches partial titles and tolerates typos, and infinite scroll. Filters work together with a search and live in the URL, so results survive a reload and can be shared.
- **Filters for cinephiles.** Browse a filmography by who made it (director, cinematographer, composer, writer, editor or cast), combine up to three people to find the films they made together, include or exclude genres, and pick themes and movements. One-tap lenses such as *Hidden gems*, *Neo-noir* or *Under 90 minutes*.
- **Movie pages** with full credits, where every name is a link: tap a cinematographer to see everything they shot.
- **Where to watch.** Every movie page shows where the film streams, is free, rents or sells in the viewer's country, with their own services first, using JustWatch's data through TMDB. An *On my services* filter narrows Discover, search and watchlists to what they can watch tonight.
- **Editor's Choice.** Curated watchlists in chapters, with a note on every film and when and where its story is set, written and published from an editor's desk inside the app. The first two, *World War II in Cinema* (69 films) and *The Coming-of-Age Canon* (34 films), ship as drafts.
- **Watchlists and friends.** Several lists per person, watched marks and ratings, friend requests with live updates, and a comparison with one friend or several (what everyone wants to watch), with a match score.
- **Privacy.** Each list is private or shared with friends, and you choose what friends can see. Your email is never shown to anyone, and a privacy page says what is stored and how to delete it.

## How it's built

- **One codebase, three platforms.** Expo SDK 58 with Expo Router, React 19 and React Native 0.88. The same code runs as a website (pre-rendered pages and API routes) and as iOS and Android apps built with EAS. The website is live on Vercel.
- **Movie data through the app's own server.** The app calls its own `/api` routes, which call TMDB with caching, retries and per-visitor rate limiting, so the TMDB key never reaches a browser.
- **Firebase for accounts and data.** Firebase Authentication for email and Google sign-in, with GitHub and Facebook built in for when they're turned on, and connecting a new provider to an existing account. Cloud Firestore holds profiles, lists and friendships, checked by security rules. Friends never read each other's private data: each user keeps one friends-readable shared index document, holding only what they chose to share, and the rules let friends read that and nothing else.
- **A strict Content-Security-Policy.** Scripts only from the site itself, images only from TMDB's image CDN, and network access only to the API and Firebase.

## Tested

- Unit and API tests cover filters, search ranking, validation, rate limiting and the real API routes against a mock TMDB server.
- Security-rules tests check every Firestore rule, and the app's data layer, against the Firestore emulator.
- Playwright tests run a production build against the emulators and the mock API: sign-up and sign-in, password reset, search and filters, watchlists, friends and privacy boundaries, and layouts at phone, tablet and desktop sizes.
- GitHub Actions runs all of them on every push, and builds a release APK when the native configuration changes.

## History

EyeLevel is the latest version of a movie watchlist I first built in 2021. That version was my first full-stack app: a React and Material UI frontend over a [Spring Boot, Hibernate and MySQL backend](https://github.com/JonathanJiWu/movie-watchlist-react-springboot-mysql). The 2025 rebuild moved it to mobile, with Firebase for accounts and sync.
