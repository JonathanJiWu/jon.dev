---
title: eyelevel
summary: A movie app for finding a film you and your friends all want to watch. Everyone in the room swipes through the same ten films to find a match, or Watch together lines up a group’s watchlists. It also has typo-tolerant search, filters for cinephiles, streaming availability, a film diary and Editor’s Choice lists, on web, iOS and Android from one React Native codebase. Its own server fetches the movie data, so the TMDB key never reaches a browser.
kind: Personal
period: 2025 – 2026
stack: [React Native, Expo Router, TypeScript, Firebase, Node.js, Playwright, Jest]
order: 7
image: ../../assets/projects/eyelevel.webp
imageAlt: eyelevel’s live site on a laptop and a phone. The laptop shows Discover in the dark theme, with a What are we watching? card to start swiping or join with a code, an Editor’s Choice row with World War II in Cinema, Lost Money, Won Hearts and The Non-English 25, and lens cards such as Hidden gems, The canon and The internet hated it, above tabs for Discover, Watch together, My lists, Friends and Profile. The phone shows the Interstellar page in the light theme, with its tagline, score, genres and Add to watchlist button.
links:
  - label: Live site
    href: https://eyelevel-pi.vercel.app
    kind: live
  - label: Android app
    href: https://github.com/JonathanJiWu/eyelevel/releases/latest
    kind: download
  - label: Source on GitHub
    href: https://github.com/JonathanJiWu/eyelevel
    kind: source
---

## What it does

- **Swipe together.** For a group in one room. One person starts a round of ten films and shares it by QR code, a six-character code or a link, and everyone swipes the same ten in the same order; the films everyone liked are the matches, and *Ten more* deals another round without repeats. Guests join with just a first name. In the Android app, a friend's phone held to yours opens the round over NFC, and Chrome on Android can write the link to an NFC tag. A round closes after a day and is deleted with everyone's swipes.
- **Watch together.** Pick one friend or up to ten, and eyelevel lines up your watchlists: the films you all want, the ones some of you want, and a match score. The whole Discover filter sheet narrows them down, *Pick for us* chooses one at random, favoring films more of you want, and *New to all of you* suggests films nobody in the group has saved or seen. It uses only what friends share: private lists never count, and the matching happens in the browser or app, with nothing new stored.
- **Discover.** Popular movies, fast search that matches partial titles and tolerates typos, and infinite scroll. Filters work together with a search and live in the URL, so results survive a reload and can be shared.
- **Filters for cinephiles.** Browse a filmography by who made it (director, cinematographer, composer, writer, editor or cast), combine up to three people to find the films they made together, include or exclude genres, and pick themes and movements, studios, countries and decades back to the silent era. One-tap lenses, chosen by the editors, such as *Hidden gems*, *The internet hated it* or *Under 90 minutes*.
- **Movie pages** with full credits, the trailer and recommendations, and which friends saved the film. Every name is a link: tap a cinematographer to see everything they shot.
- **Where to watch.** Every movie page shows where the film streams, is free, rents or sells in the viewer's country, with their own services first, using JustWatch's data through TMDB. An *On my services* filter narrows Discover, search and watchlists to what they can watch tonight.
- **Editor's Choice.** Hand-picked watchlists, written and published from an editor's desk inside the app, which also programs the top of Discover. Eleven are built in: two long-form histories in chapters, with a note on every film and when and where its story is set (*World War II in Cinema*, 69 films, and *The Coming-of-Age Canon*, 34), and nine lists no filter could find, such as *Lost Money, Won Hearts* and *The Sequel Was Better*.
- **Watchlists, a diary and friends.** Several lists per person, watched marks, half-star ratings and hearts. The diary logs each viewing with its date, rating and review, and the Friends tab shows friends' logs and reviews, to like or comment on. Friends are found by username, from contacts, by email or with an invite link, and requests arrive live.
- **Import from Letterboxd and IMDb.** On the web, the export files are read in the browser and never uploaded: only each film's title, year and IMDb id are sent, to find it in TMDB.
- **Privacy.** Each list and diary log is private or shared with friends, and you choose what friends can see and whether people can find you. Your email is never shown to anyone, and a privacy page says what is stored and how to delete it.

## How it's built

- **One codebase, three platforms.** Expo SDK 58 with Expo Router, React 19 and React Native 0.88. The same code runs as a website (pre-rendered pages and API routes) and as iOS and Android apps built with EAS. The website is live on Vercel, and GitHub Actions publishes the Android app on GitHub Releases, signed with the project's own key. The app's NFC tag is a small Expo module in Kotlin.
- **Movie data through the app's own server.** The app calls its own `/api` routes, which call TMDB with caching, retries and per-visitor rate limiting, so the TMDB key never reaches a browser.
- **Firebase for accounts and data.** Firebase Authentication for email and Google sign-in, with GitHub and Facebook built in for when they're turned on, and connecting a new provider to an existing account. Cloud Firestore holds profiles, lists, diary logs and friendships, checked by security rules. Friends never read each other's private data: they can read one shared index document per user, holding only what that user chose to share, and the diary logs marked for friends, and the rules allow nothing more. Guests in a round use Firebase's anonymous sign-in, which the rules allow only there, and a nightly GitHub Actions job deletes closed rounds, signing in to Google without a stored key.
- **A strict Content-Security-Policy.** Scripts only from the site itself, images only from TMDB's image CDN, and network access only to the API and Firebase.

## Tested

- Unit and API tests cover filters, search ranking, validation, rate limiting, the diary and imports, and the real API routes against a mock TMDB server.
- Security-rules tests check every Firestore rule, and the app's data layer, against the Firestore emulator.
- Playwright tests run a production build against the emulators and the mock API: sign-up and sign-in, password reset, search, filters and lenses, watchlists, Watch together, Swipe together (two phones in one round, joining by QR code or code), the diary, finding friends, Editor's Choice and the editor's desk, privacy boundaries, and layouts at phone, tablet and desktop sizes.
- GitHub Actions runs all of them on every push and builds a release APK when the native configuration changes. A version tag publishes the signed APK as a GitHub release, and a change to the security rules is tested again and published to Firebase once the owner approves it.

## History

eyelevel is the latest version of a movie watchlist I first built in 2021. That version was my first full-stack app: a React and Material UI frontend over a [Spring Boot, Hibernate and MySQL backend](https://github.com/JonathanJiWu/movie-watchlist-react-springboot-mysql). The 2025 rebuild moved it to mobile, with Firebase for accounts and sync.
