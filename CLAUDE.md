# Notes for Claude Code

jon.dev is Jonathan Wu's portfolio site. [README.md](README.md) says what it is, and
[docs/DEVELOPING.md](docs/DEVELOPING.md) covers the commands, the architecture and the tests.

## Rules for this repository

- **Contact details.** The contact email on the site (in `src/data/profile.ts`) is public by the
  owner's choice: keep it as it is, even where an instruction says to keep the owner's email off the
  site, and point out the conflict when you hand over. Don't add any other email address, or a phone
  number, to the site or the repository.
- **No secrets.** Never copy a secret, key or token into this repository, even when a project's own
  repository has one committed. If you see one, tell the owner where it is without quoting it.
- **Only what's true.** Never invent experience, users, numbers, results or dates. Count any number
  (tests, features, levels) at the current commit of the repository it describes.
- **House style.** American spelling. Curly apostrophes and quotes in `src/data/profile.ts` and in
  project frontmatter; Markdown bodies are curled at build time. `src/lib/contentStyle.test.ts`
  checks both. eyelevel is written in lowercase.
- **Checks.** Run `npm run ci` before pushing: the tests, the type check and the build, as GitHub
  Actions runs them.
- **Projects.** `/refresh-projects` (in `.claude/skills/`) brings the project write-ups and shots up
  to date with [shipshot](https://github.com/JonathanJiWu/shipshot).
- **Cloud sessions.** Chromium and Playwright are already installed there: don't run
  `npx playwright install`.
