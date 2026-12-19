---
title: The movie takes two hours. Choosing it took longer.
summary: Why I keep rebuilding eyelevel, the movie app I first built as a bootcamp midterm project five years ago, and the small problems that turned out to matter most.
date: 2026-12-19
project: eyelevel
---

eyelevel exists because my wife and I love watching movies together, and could rarely agree on what to watch.

Watching a film together is one of the ways we connect. But our tastes are very particular, and each of us has our own favorite kinds of film. Some nights, picking something we both wanted took longer than the movie itself.

I'm a developer, so I did what developers do with a problem that keeps coming back: I treated it as an engineering problem. This is the story of that problem, five versions of the app, and what I learned along the way.

## Five versions in five years

eyelevel started in 2021 as my midterm project in a coding bootcamp. It was my first real CRUD app and my first full stack: a React and Material UI frontend over a [Spring Boot, Hibernate and MySQL backend](https://github.com/JonathanJiWu/movie-watchlist-react-springboot-mysql).

Since then I've rebuilt it at least four times, each time with a different stack and framework. A project you care about is a good place to learn a new stack, because you already know exactly what it should do.

The stacks changed every time. The problem never did: two people, one evening, and too many films.

## What eyelevel does now

Today eyelevel finds a film that everyone in the room wants to watch, in two ways:

- **Watch together** puts your watchlists side by side and shows the films you all want, with filters and *Pick for us*. Private lists never count, and the matching runs on your own device.
- **Swipe together** is for when you're on the same couch. Everyone swipes the same ten films on their own phone, and the films you all said yes to appear as matches.

It's one Expo (React Native) codebase that runs as a website and as an Android app. Accounts and data live in Firebase, guarded by security rules that decide who can read and write what. Film data comes from TMDB through a small server on Vercel, so the API key never reaches a browser.

GitHub Actions tests every push: the whole suite in Chrome, and the main flows in Safari's engine and Firefox too. It also publishes the database rules after I approve them, cleans up old rounds every night, and builds signed Android releases.

## Stories from the build

Most of the work wasn't the headline features. It was small problems that each stood between one real person and a movie.

### A code you can read across the room

Every round has a six-character code to read out loud. It uses 31 symbols, with no 0 or O and no 1, I or L, so nobody mishears it. That's 31 to the sixth power, about 887 million codes, for rounds that last a day.

People type codes in every way imaginable, so the app reads them all: lower case, with spaces or dashes, or the whole link pasted in. It also reads codes typed on a Japanese keyboard, which produces full-width letters, and Cyrillic or Greek letters that look Latin.

### The phone that pretends to be a sticker

I wanted joining to be a tap: hold your phone to mine and the round opens. iPhones can read NFC tags but can't act as one, and websites can't use NFC at all, except in Chrome on Android.

So in the Android app, the host's phone pretends to be an NFC tag holding the round's link. A small Kotlin module answers the reading phone's commands the way a real tag would. Any phone that reads tags, Android or iPhone, opens the link in its browser.

The friend who joins needs no app and no account. Guests sign in anonymously behind the scenes, and the security rules keep them inside their round.

### Staying free

Rounds should disappear a day after they close. Firestore can delete documents on a timer, but only on a paid plan, and I wanted eyelevel to stay free.

So a GitHub Actions job runs every night instead. It signs in to Google without any stored key, as an account that can only read and delete, and removes the closed rounds. Its first dry run found nothing to delete, which was exactly right: the only round left was a test from that same day.

### Old phones, other languages, tiny screens

Before calling this version done, I audited it on other devices and in other languages. iPhones stuck on iOS 15, the last version for the iPhone 6s and 7, couldn't switch tabs: the navigation library used newer JavaScript those phones lack. A few lines that add the missing methods fixed it.

Chrome's "Translate this page" swaps the page's words behind React's back, which froze the swipe counter at "1 of 10". Counts and headings now render fresh each time, so translated pages keep counting. And the swipe card now fits a folding phone's 280-pixel cover screen.

### The arrow that was bigger than it looked

Dragging a card with a mouse feels awkward, so I added small arrows beside it. On phones they're smaller and fainter, so a swipe won't press one by accident.

The tests found a surprise: a tap four pixels outside the arrow still pressed it. Phone browsers snap a finger's touch onto the nearest button, which would also have grabbed swipes that started at the card's edge. The fix makes the arrow invisible to that correction: it reads its own taps, and the browser no longer sees a button.

None of these show up in a feature list. Each one was a person who would otherwise have given up and gone back to scrolling.

## A first semester of theory and depth

This version came together during my first semester as a graduate student at Northeastern. That semester gave me hope, and the knowledge to do better in tech.

My professors are great. The CS foundations, Python and discrete math, turned out to be fascinating in their own right, and I can't wait to learn more.

Once you look, eyelevel is full of that math. A match is the intersection of everyone's yes sets. A round code is a counting problem, and a security rule is a logical statement about who is asking.

I think theory and depth will matter more as writing code stops being the bottleneck. When a tool can write the function, what's left is knowing which function to write, why it's correct and what it costs. That's exactly what I wanted from an education.

## Working with AI, and focusing on the product

I built this version working closely with AI, and it changed where my time went. Picking up unfamiliar parts became much easier:

- CI, deployment methods and servers
- OAuth and handling user data
- Different APIs, from film data to NFC
- Porting a web app to Android
- Connecting services into bigger features

The hard decisions stayed mine. Should automatic deletion cost money, or should eyelevel stay free with a nightly job? How quiet should the arrows be on a phone, and how does a friend with no account join in one tap?

The tools changed how much one developer can take on. They didn't change what the app is for.

## More time together

eyelevel is free at [eyelevel-pi.vercel.app](https://eyelevel-pi.vercel.app), and the Android app is on its [releases page](https://github.com/JonathanJiWu/eyelevel/releases/latest). The code is open on [GitHub](https://github.com/JonathanJiWu/eyelevel).

The stack will probably change again; it always has. The goal won't: less time picking, and more time on the couch with my wife and a movie we both want to watch.
