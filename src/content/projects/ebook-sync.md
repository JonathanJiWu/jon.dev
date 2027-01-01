---
title: ebook_sync
summary: Sends DRM-free books to a Kobo e-reader over Wi-Fi, from a computer or a home server, and updates them in place, on the Kobo’s stock firmware. Pairing once over USB changes one line in the Kobo’s settings; after that, the Kobo’s own Sync button brings new books, new editions and deletions, while store purchases keep syncing.
kind: Personal
period: '2026'
stack: [Go, SQLite, JavaScript, Playwright, Docker, GitHub Actions]
order: 9
status: Not yet tested on a real Kobo
image: ../../assets/projects/ebook-sync.webp
imageAlt: ebook_sync’s app in two browser windows. Behind, in the dark theme, the library, with “The Lighthouse Keeper” showing “Version 2 held back”, “Salt and Iron” on the Kobo, and the paired Kobo Libra 2, last synced just now. In front, in the light theme, the card shown after pairing over USB, with the one line changed in the Kobo’s settings file, api_endpoint, from the Kobo store’s address to this computer’s, and where the copies of the original file are kept.
imageNote: Staged with the project’s sample books and simulated Kobo.
links:
  - label: Windows app
    href: https://github.com/JonathanJiWu/ebook_sync/releases/latest
    kind: download
  - label: Source on GitHub
    href: https://github.com/JonathanJiWu/ebook_sync
    kind: source
---

## What it does

ebook_sync sends DRM-free EPUB, Kindle and TXT books from a computer to a Kobo Libra 2 over
Wi-Fi, and keeps them up to date, with the Kobo on its stock firmware. Pairing it once over USB
changes one line in the Kobo's settings, so that its sync comes to ebook_sync. From then on,
the Kobo's own Sync button brings new books, new editions and deletions. Everything else
passes through to the Kobo store, so store purchases keep syncing as before.

- **Books.** EPUB 2 and 3, TXT, and Kindle's MOBI 6 and KF8 (AZW3) become KEPUB, for the
  Kobo's own renderer, or stay EPUB if you choose. For TXT it detects the encoding, reflows
  hard-wrapped lines and finds the chapters. DRM-protected files are refused with a message, and
  so is a damaged or crafted one that can't be read, without stopping anything else. Scripts
  and remote content are removed from books.
- **Editions.** A book keeps one ID across editions: by its identifier, then by content
  fingerprints, then by title and author. A new edition updates the same entry on the Kobo
  instead of adding a duplicate. An update that would change the chapter you're reading waits
  until you send it. Every edition is kept, and rolling back republishes an earlier one.
- **Deletions.** A book deleted in the app leaves the Kobo at the next Sync and can be
  restored for 30 days. A book removed on the Kobo isn't sent again unless you ask.
- **Online.** `ebsync host` runs the app and the Kobo's sync endpoint at one https address,
  behind a password, on a home NAS or a small server, so the Kobo syncs from anywhere with the
  computer off. Chrome or Edge pairs the Kobo from the browser, and on Android the app installs
  from Chrome and takes books from the Share menu.

Version 1.2.0, from a review of the whole program, is on GitHub. On Windows, double-click
`ebsync.exe`, and the app opens in the browser and walks through pairing. To run it online, a
container image for x86-64 and ARM comes with compose files for a home NAS behind Tailscale
Funnel or a server behind Caddy.

## Careful with the Kobo

No one can promise that a tool is safe for a Kobo without trying it on one, and ebook_sync
hasn't been tried on a real Kobo yet. So it changes as little as it can, checks its work, and
says how to undo it.

- **One line.** Pairing changes `api_endpoint` in the Kobo's settings file, and never writes
  the Kobo's database or firmware. Copies of the file are kept on the Kobo and on the computer,
  and unpairing puts the file back byte for byte.
- **Read as the Kobo reads it.** The Kobo reads its settings with Qt 5.2.1, so ebook_sync
  follows Qt 5.2.1's rules. Tests compare it with a statement-by-statement port of Qt's own
  code, on tricky files and on 21 million generated ones. A file the Kobo could read
  differently is refused, and nothing is changed.
- **Copies first.** It saves the copies and reads each one back. Then it writes the new file
  to a temporary file, flushes it to the disk, puts it in place of the old one and reads it
  back. If any step fails, the original goes back.
- **Books the Kobo can open.** A table of contents over 2,000 entries is shortened evenly,
  since a Libra 2 has been reported to restart over a book with more than 5,000.
- **Small, acknowledged syncs.** Changes go out in small batches that the Kobo acknowledges,
  so a lost reply or an interrupted download is repaired at the next Sync, and nothing is
  announced twice. Every reply states its length, since replies without one have been reported
  to break a Kobo's sync, and a download is exactly the size the Kobo was told.
- **No made-up settings.** Until the Kobo store has been reached once, ebook_sync answers the
  Kobo's first Sync with an error, as if the Kobo were offline. The Kobo would save a partial
  list of settings, and a setting left out of one has been seen to be erased.
- **How to undo it.** The README says what changes on the Kobo, what can still go wrong
  (highlights in your own books may not last), how to undo it with or without ebook_sync, and
  Kobo's own steps for a Libra 2 that's stuck or won't start.

## How it works

- **One Go program**, built without C, so it cross-compiles for Windows, macOS and Linux.
  Double-clicked, it starts the hub and opens the app; the same program is a command-line tool.
- **The hub answers the Kobo's sync API itself:** initialization, sync tokens and batches,
  downloads, covers and reading state. Everything else goes to the Kobo store unchanged, with
  the Kobo's own credentials, and ebook_sync's book IDs are taken out of analytics requests
  before they're forwarded.
- **The library** is SQLite and content-addressed files that are never changed in place. Every
  edition is a revision, and a ledger per Kobo records what each one has been sent. Reading
  status comes back from the Kobo, which is how ebook_sync knows what you're reading. Seven
  daily copies of the database are kept, and the newest good one replaces a damaged database; a
  damaged book file is made again from the original. With 5,000 books, each step of a Sync
  takes about a tenth of the time it took in 1.1.0.
- **The app** is a page served on 127.0.0.1 only, behind a sign-in cookie, with a strict
  Content Security Policy and checks against DNS rebinding and cross-site requests. It can be
  used with the keyboard alone and with large text. The Kobo's address carries a 256-bit token,
  of which ebook_sync keeps only the SHA-256.

## Tested

Everything runs against kobosim, a simulated Kobo that makes a Kobo Libra 2's requests and is
as strict as a Kobo is reported to be: it refuses a reply without a length, and a download
that isn't the size it was told. A passing test shows that ebook_sync keeps its side of the
protocol. It doesn't show that a real Kobo behaves the same way; a checklist in the repository
says, step by step, what to try first on a real one.

- **357 Go tests** cover the sync gateway against kobosim, pairing, the library, the book
  pipeline, the app's server and the program itself. Files made to break each book reader must
  be converted or refused in little time and memory, and one test kills the program again and
  again while it adds books and a Kobo syncs. Eight fuzz targets cover books, pictures and the
  settings-file editor.
- **72 browser tests** build the program, start it as a double-click does, and drive the app
  in Chromium while kobosim plays the Kobo: setup and pairing, Syncs, adding, editing, holding
  back and deleting books, the keyboard alone, light, dark and narrow windows, and unpairing,
  after which the Kobo's settings file must be byte for byte what it was. The online tests also
  pair from the browser, install the app, and share books to it as Android does. Every page
  they reach is also checked against axe-core's WCAG 2.2 A and AA rules.
- **GitHub Actions** runs the tests on Linux, Windows and macOS, the race detector and a 32-bit
  build on Linux, and the browser tests on Linux and Windows. It builds the container image and
  starts it, and builds the Windows release zip and runs it on Windows. The release build is
  reproducible: the same commit, tag and Go version give the same zip. Every Monday, govulncheck
  checks Go and the libraries for known vulnerabilities.
