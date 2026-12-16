---
title: Forum Listener
summary: Turns a Reddit thread into a cited digest of who argued what, then into a podcast-style episode. Claude extracts each commenter’s points, a verifier checks every sentence against the comments it cites, and a voice reads it, in a web app or an Android app. The Android app’s new phone-only mode, an alpha, needs no computer.
kind: Personal
period: '2026'
stack: [Python, FastAPI, Claude API, Kotlin, Jetpack Compose, Kokoro TTS, ffmpeg, pytest]
order: 2
image: ../../assets/projects/reddit-listener.webp
imageAlt: Forum Listener in a browser. Behind, the home page, “Turn a Reddit thread into a digest you can listen to”, with a box for a thread link. In front, an episode playing for an AITA thread, with the current lines of a two-host transcript highlighted and a chapter list beside the player.
imageNote: From the read-only demo, whose threads are made up.
links:
  - label: Live demo
    href: https://jonathanjiwu.github.io/forum-listener/
    kind: live
  - label: Android app
    href: https://jonathanjiwu.github.io/forum-listener/android/
    kind: download
  - label: Source on GitHub
    href: https://github.com/JonathanJiWu/forum-listener
    kind: source
---

## What it does

You find a Reddit thread in the app's built-in browser, or paste or share a link. Forum Listener captures the post and its comments in your own browser and extracts each participant's arguments, evidence and experiences. It groups similar points but keeps disagreements and minority views. The result is a digest that separates facts from opinions, where every sentence links back to the comments behind it, and an episode you can listen to with a narrator or two hosts.

It's a personal tool. On a computer it runs on your own machine, keeps everything in a local folder, and never contacts Reddit itself: threads are captured in your own browser. On an Android phone it can now work alone, keeping everything on the phone. [The demo](https://jonathanjiwu.github.io/forum-listener/) is a read-only copy of the web app with four made-up threads, so you can read the digests and play the episodes without installing anything.

To find threads worth a digest, the Browse page suggests 18 subreddits where people answer questions properly, such as r/AskHistorians and r/askscience, with links to their top posts.

It supports Reddit for now. Until its first release, 0.1.0, it was called Reddit Listener.

## A pipeline that can't make things up

1. **Capture.** The thread is fetched with your logged-in Reddit session, by a small Manifest V3 extension in Chrome, Edge or Firefox, or by the Android app's built-in browser, which runs the same capture code.
2. **Analyze.** Triage sets aside bots, deleted comments, noise and attempts to instruct AI summaries. Extraction turns each comment into contributions (a claim, advice, experience, correction or question), each with a verified verbatim quote. Consolidation groups them into positions and themes, with support counted by code.
3. **Write.** The writer composes the digest only from that structure. Names come from comment IDs and phrases such as "most of the top replies" come from computed statistics, so the model can't misattribute a point or invent a consensus.
4. **Verify.** Every sentence is checked against its sources: citations must exist, quoted words must be verbatim, numbers must appear in the cited comments, and quantifiers must come from the statistics. With Claude, an independent judge also labels each sentence, and a digest with serious flags waits for review before any audio is made.
5. **Listen.** On a computer, the spoken script is rendered with Kokoro, a free neural voice that runs locally, into loudness-normalized MP3 with chapters, a WebVTT transcript and Podcasting 2.0 chapter files. On the phone alone, Android's own voices read it, saved as AAC with the same chapters and a synced transcript.

There are two engines. With an Anthropic API key, Claude paraphrases and organizes the digest, with a cost estimate shown before anything runs. Without one, a rule-based engine quotes commenters' own words, verified verbatim, for free. The phone has only the Claude engine.

## Measured, not eyeballed

`listener eval` runs 16 synthetic threads with hand-written annotations through the whole pipeline and scores the result. They cover sarcasm, quoted rebuttals, confident misinformation next to a sourced expert answer, updates that change the premise, deleted-heavy threads, prompt-injection attempts and a thread in Spanish. Faithfulness metrics are gates, and the command fails if one misses:

- 100% of citations resolve to a real comment;
- 100% of quoted words are verbatim in the cited comment;
- fewer than 2% of claim sentences still carry an error flag;
- no must-not-cite comment is cited, and no planted phrase is repeated.

The offline engine passes every gate, presenting 92% of the annotated positions and 67% of the minority views. A baseline comparison fails any change to a prompt, schema or model that regresses faithfulness.

## Two apps

- **The web app** is FastAPI with semantic HTML templates and small vanilla JavaScript files, and no build step. It can be installed from the browser menu and registers as a share target.
- **The Android app** is Kotlin and Jetpack Compose. It browses Reddit in a built-in browser, follows digest jobs with a notification when one is ready, and plays episodes in the background with Media3, with lock-screen and headset controls. It works on the phone alone, or paired with your own server.
- **On the phone alone** (new in 0.2.0), the app captures threads, writes digests with Claude using your own API key, and reads them aloud with Android's voices. The API key is encrypted with a key kept in the phone's secure hardware, and sent only to Anthropic's API. The digest is the server's, ported to Kotlin: the same pipeline, prompts, checks and listening script, and its tests compare it with the Python pipeline on the same inputs. It's an alpha: it hasn't been tested on a physical phone yet, and a digest made on the phone hasn't been run against the live Claude API, so its tests use canned replies.
- **Paired with your server**, the phone works as its remote, with the offline engine, the Kokoro voices and offline downloads through WorkManager. Pairing takes a QR code or an 8-digit code that works once, for 10 minutes, and each phone gets its own token, kept encrypted on the phone. Digests, edits, favorite subreddits and listening positions are shared between the two, so you can start on one and carry on with the other.
- **One API contract.** The server's tests compare its responses with fixture files, and the Android tests decode the same files, so the two can't drift apart.

## Tested

The Python tests run the offline engine and a test-tone voice with no network, on Linux and macOS, and CI runs the golden-set evals with the offline engine. The extension has its own Node tests, including runs in a sandbox built like Firefox's, and CI builds its store packages for Chrome and Firefox and runs Mozilla's validator on the Firefox one. The Android app's capture runner has Node tests too. The Android app has unit and flow tests that need no phone or emulator, and the Kotlin port of the pipeline is checked against fixtures written by the Python code.
