# Contributing to UberExile

Thanks for wanting to help! Bug reports, game samples, ideas and small fixes are all welcome. Contributions are accepted under the project licence (GPL-3.0-or-later). There is no CLA and no sign-off.

UberExile is in the middle of moving here from a private repository (see the [README](README.md#migrating-from-private-to-open)). Until that is done, most tools aren't in this repository yet, so for those a bug report is the way to help.

## What I accept

Welcome:

- **Bug reports**, especially items and log lines UberExile misreads after a patch (see [Game data](#game-data)).
- **Ideas and feedback**, as a [feature idea](https://github.com/DubskySteam/uberexile/issues/new?template=feature.yml) or on [Discord](https://discord.gg/sPABykE3js). If an idea fits, I'll build it.
- **Small fixes** as pull requests: a bug fix, a parser fix after a patch, a typo, a missing acknowledgement. Small means one behaviour in a few files.

Not accepted as pull requests, however good the code is:

- entire new tools, features, pages or widgets
- refactors, restyles, new dependencies, or anything else beyond a small fix that wasn't agreed in an issue first

Not sure whether something counts as small? Ask in the issue before you write code.

## Ground rules

A pull request that breaks one of these is closed, however small it is.

1. **Game rules first.**
   - No reading game memory, no packet inspection, no gameplay automation.
   - At most one server action (one chat command) per key press or click, and only when the player presses it.
   - All HTTP goes through the shared rate limiter in `core/net`.
2. **No personal data.** Never commit log lines, items or screenshots that contain your character or account name, or anyone else's. Test fixtures are `syn-*` (invented), `rec-*` (recorded, then trimmed or anonymised) or `real-*` (byte-exact public game text).
3. **Architecture boundaries** are checked by `pnpm lint:boundaries`: tools never import each other, platform services are used through `@/core/<group>`, and the overlay window only loads overlay-safe code. If a check fails, don't work around it; ask in the issue.
4. **Saved identifiers are frozen.** Feature ids, settings keys, data file names and the install identity never change without a migration, because existing installs depend on them.

## Setup

You need:

- Windows 10 or 11 (WebView2 is built in)
- Node.js 26 or newer (see `.nvmrc`)
- pnpm 10
- Rust with the MSVC toolchain, through rustup: the repo's `rust-toolchain.toml` pins the version, and rustup installs it on the first build (or run `rustup toolchain install`)

[Fork the repository](https://github.com/DubskySteam/uberexile/fork) on GitHub, clone your fork, then:

```sh
pnpm install
pnpm dev
```

For UI work you don't need Rust or the game: `pnpm preview` serves the main window at <http://localhost:1430> in your browser, with the desktop side faked. `?scenario=fresh` shows a first start instead of a running game, `?scenario=poe2` a running Path of Exile 2, and `?page=trade-manager` (or any tool id, `settings`) opens that page directly.

Pages have to fit a 1280×720 window without scrolling. `pnpm test:pages` checks that for every page in every scenario (CI runs it too) and saves a screenshot of each to `apps/desktop/test-results/pages/`. The first run needs a browser: `pnpm -F @uberexile/desktop exec playwright install chromium`.

## Testing without the game

You don't need Path of Exile running to work on most tools.

- **Log-driven tools** (Dashboard, Trade Manager, the network page): start `pnpm dev`, open the Dev panel in the sidebar and click "Use .dev/Client.txt". Then `pnpm sim:log <scenario>` writes a scripted session into that file, a line every 600 ms: `zones` (zone changes, a map, a death, a level-up), `trade` (trade whispers and a finished trade) or `server` (instance server lines). The scenarios live in `packages/domain/fixtures/poe1/logs/scenarios/`; `pnpm sim:log` with no argument lists them.
- **Hotkeys, chat commands and the overlay:** start the app with `UBEREXILE_FAKE_GAME_EXE` set to another program, and UberExile treats that program as the game. With Notepad open:

  ```powershell
  $env:UBEREXILE_FAKE_GAME_EXE = 'notepad.exe'; pnpm dev
  ```

  The overlay follows the Notepad window, hotkeys fire while it has focus, and a chat command arrives as one typed line. For a price check, paste an item text from `packages/domain/fixtures/poe1/items/` into Notepad, select it and press the hotkey.

Say in your pull request when you only tested this way. Real game samples beat simulated ones, so a copied item or a few `Client.txt` lines from the real game are always welcome (see [Game data](#game-data)).

## Finding your way around

| Path | What lives there |
|---|---|
| `apps/desktop/src/shells/` | the main window and the overlay window |
| `apps/desktop/src/core/` | platform services shared by every tool (settings, log, input, network, …) |
| `apps/desktop/src/features/` | one folder per tool |
| `apps/desktop/src/shared/ui/` | UI primitives built on the design tokens in `styles.css` |
| `apps/desktop/src-tauri/` | Rust: only what a webview can't do (files, windows, input, tray) |
| `packages/domain/` | everything that understands the game, in pure TypeScript with fixture tests |
| `apps/site/` | the website: static pages with no build step, deployed by the Pages workflow. Its links come from `package.json` via `pnpm gen:project` |
| `docs/releases/` | release notes, plus `unreleased/` for changes since the last release |

Not sure where something belongs? Ask in the issue or on [Discord](https://discord.gg/sPABykE3js) before you write a lot of code.

## Making a change

Every change reaches `master` through a pull request from your fork. Nobody pushes to this repository directly, and I review and merge every pull request myself.

1. **Start from an issue**, and say there that you'd like to fix it, so two people don't fix the same thing. Anything beyond a small fix needs my go-ahead in the issue first (see [What I accept](#what-i-accept)).
2. **Branch in your fork** from an up-to-date `master`, named after the change: `git switch -c fix/142-whisper-parse master` (see [Branches](#branches)).
3. **Write code and tests together.** Game logic belongs in `packages/domain`, tested with fixture pairs (`<name>.txt` + `<name>.expected.json`).
4. **Run the checks:** `pnpm check`, plus `pnpm check:rust` if you touched Rust. CI runs the same.
   - If you changed how the app starts (Rust setup, a boot service, either window's entry), also run `pnpm test:smoke`. It builds the app (`--release` for the build players get, as CI does) and starts it clean, with a broken settings file and with a missing Client.txt; each start has to boot and exit on its own. It uses its own data folder, not yours. CI runs it on every pull request.
   - After changing a Rust command or event, run `pnpm gen:bindings` and commit the regenerated `core/ipc/bindings.ts`. Never edit that file by hand.
5. **Add a release note** for anything players will notice: one line in `docs/releases/unreleased/<short-name>.md`, written for players.
6. **Commit per step** in the [commit format](#commit-messages). Every commit of your branch ends up on `master`, so history shows how a change was built: one commit per logical step (for example the parser and its tests, then the UI, then the release note), each building on its own and with a proper message. A one-line fix is one commit. Fold fixes into the commit they belong to (`git commit --fixup <commit>`, then `git rebase --autosquash master`) instead of adding "fix typo" commits.
7. **Push to your fork and open a pull request** against `master`. Its title sums up the whole change in the commit format, and isn't a copy of one commit subject: it becomes the merge commit. Fill in the template. A draft is fine if you want early feedback.
8. **Review.** CI has to pass, and I may ask for changes. Fold them into the right commit and push with `git push --force-with-lease`. If `master` moved on, rebase (`git rebase master`); don't merge `master` into your branch.
9. **I merge it with a merge commit.** Your commits land on `master` as they are, and the merge commit takes the pull request title as its subject, so `git log --first-parent` reads as one line per pull request. CI checks the title and every commit message, runs the full build on the pull request, and again on `master` after the merge.

## Commit messages

Commits follow [Conventional Commits](https://www.conventionalcommits.org):

```text
<type>(<scope>): <summary>

<body: what changed and why, wrapped at 72 characters>

Fixes #123
```

| Type | For |
|---|---|
| `feat` | something new that players can see or use |
| `fix` | a bug that players can run into |
| `perf` | faster or lighter, with the same behaviour |
| `refactor` | a code change with no change in behaviour |
| `test` | tests and fixtures only |
| `docs` | documentation only |
| `build` | build setup, packaging and dependencies |
| `ci` | GitHub workflows |
| `chore` | repository upkeep and releases |
| `revert` | undoing an earlier commit |

**Scope** names the area in kebab-case. Leave it out when a change touches everything.

- a tool: `dashboard`, `item-inspector`, `trade-manager`, `regex-generator`, `socket-helper`, `hotkeys`, `overlays`, `discord-presence`
- a platform service, by its `core/` folder: `log`, `settings`, `net`, `ipc`, `theme`, …
- `shell` (the two windows), `ui` (`shared/ui`), `domain` (game logic shared by several tools), `rust` (the Rust side as a whole), `site`, `deps`, `release`

**Summary:** imperative ("add", not "added"), lower case unless it starts with a name, no full stop. The whole first line stays within 72 characters.

**Body** (optional): what changed and why, for whoever reads `git log` a year from now. A new dependency always gets a sentence on why it is needed.

**Footer:** `Fixes #123` closes an issue, `Refs #123` only links it.

A `!` after the type or scope (`feat(settings)!: …`) marks a change that migrates saved settings or data. The body then says what moves where.

```text
feat(trade-manager): show the buyer's stash tab on whisper cards
fix(item-inspector): price gems by level and quality
perf(log): read only the new bytes of Client.txt
build(deps): bump vite to 8.1
chore(release): 0.7.0
```

Check a subject before you push with `node scripts/check-commit-subject.mjs "<subject>"`; that is the same check CI runs on pull request titles.

## Branches

UberExile uses trunk-based development: `master` is the only long-lived branch.

| Branch | Lives | For |
|---|---|---|
| `master` | always | The trunk. Always green and always releasable. It only changes when I merge a pull request that passed CI and is rebased on the current `master`. Each pull request is one merge commit; its own commits sit inside it. |
| `<type>/<short-name>` | until merged | Your branch, in your fork: one change each, such as `fix/142-whisper-parse` or `docs/install-typo`. The type is the commit type; an issue number is welcome. |
| `release/<major>.<minor>` | until the next minor release | Mine, only when a fix has to ship while `master` isn't ready. Created from the release tag and never merged back. |

Releases:

- **A release is a tag on `master`:** an annotated `v<major>.<minor>.<patch>`, right after a `chore(release): <version>` commit that bumps the version and gathers `docs/releases/unreleased/` into `docs/releases/<version>.md` (`pnpm release prepare <patch|minor|major>` makes both). I build and sign the installer from that tag and publish it on GitHub Releases.
- **Minor versions** bring features, **patch versions** only fixes.
- **Hotfixes** land on `master` first, as a normal `fix/` pull request. If `master` can't ship yet, I create `release/<major>.<minor>` from the last tag, pick the fix's commits over with `git cherry-pick -x`, and tag the patch release there.

## Style

- Files stay under 300 lines; named exports only.
- UI uses the design tokens and the `shared/ui` components.
- Biome formats and lints TypeScript (`pnpm format`), rustfmt and clippy cover Rust.

## Game data

Patch days break parsers. If UberExile misreads a log line or an item, open a [bug report](https://github.com/DubskySteam/uberexile/issues/new?template=bug.yml) with the copied item text (<kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>C</kbd> in game) or the `Client.txt` lines. Remove character and account names first.
