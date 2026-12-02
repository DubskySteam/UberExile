<p align="center">
  <img src=".github/assets/banner.svg" alt="UberExile: fewer browser tabs, more maps" width="100%">
</p>

<p align="center">
  Price checks, search strings, chromatic odds, trade cards and session stats for <b>Path of Exile</b>,<br>
  in one small Windows app that sits beside the game.
</p>

<p align="center">
  <a href="https://github.com/DubskySteam/uberexile/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/DubskySteam/uberexile/ci.yml?branch=master&style=flat-square&label=CI&labelColor=16130f"></a>
  <img alt="Windows 10 and 11" src="https://img.shields.io/badge/Windows-10%20%7C%2011-c8a45a?style=flat-square&labelColor=16130f">
  <a href="LICENSE"><img alt="License: GPL-3.0-or-later" src="https://img.shields.io/badge/license-GPL--3.0--or--later-c8a45a?style=flat-square&labelColor=16130f"></a>
  <a href="https://discord.gg/sPABykE3js"><img alt="Discord" src="https://img.shields.io/badge/Discord-join%20the%20chat-5865F2?style=flat-square&logo=discord&logoColor=white&labelColor=16130f"></a>
</p>

<p align="center">
  <a href="https://uberexile.dubsky.dev"><b>Download</b></a>
  &nbsp;·&nbsp;
  <a href="#the-tools"><b>The tools</b></a>
  &nbsp;·&nbsp;
  <a href="#migrating-from-private-to-open"><b>Status</b></a>
  &nbsp;·&nbsp;
  <a href="#plays-by-the-rules"><b>Is it allowed?</b></a>
  &nbsp;·&nbsp;
  <a href="https://discord.gg/sPABykE3js"><b>Discord</b></a>
</p>

<br>

> [!NOTE]
> **UberExile is moving here from a private repository, one piece at a time.** Until 0.7 is out, install the current release from the [website](https://uberexile.dubsky.dev). See [where the move stands](#migrating-from-private-to-open).

## The tools

<p align="center">
  <img src=".github/assets/readme/tools.svg" alt="Item Inspector, Trade Manager, Regex Generator, Socket Helper, Dashboard, Hotkeys, Overlays, Discord Presence" width="100%">
</p>

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <br>
      <img src=".github/assets/readme/inspector.svg" alt="" width="48">
      <h3>Item Inspector</h3>
      <img src="apps/site/assets/shots/inspector.webp" alt="Item Inspector pricing a rare belt with trade filters and listings" width="100%">
      <p>Hover an item and press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd>. See what it is worth in chaos and divine, with a 7-day trend and the full price history.</p>
      <p><sub>Uniques, gems, currency, cards, scarabs and maps<br>Live trade listings for rares, with mod filters you can tweak<br>Pinned items survive restarts</sub></p>
    </td>
    <td width="50%" align="center" valign="top">
      <br>
      <img src=".github/assets/readme/trade.svg" alt="" width="48">
      <h3>Trade Manager</h3>
      <img src="apps/site/assets/shots/trade.webp" alt="Trade Manager with incoming whisper cards and trade history" width="100%">
      <p>Trade whispers turn into cards: buyer, item, price and stash position at a glance.</p>
      <p><sub>Invite, trade, kick and reply with one click each<br>Highlights the stash cell the buyer asked for<br>History and daily totals</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <br>
      <img src=".github/assets/readme/regex.svg" alt="" width="48">
      <h3>Regex Generator</h3>
      <img src="apps/site/assets/shots/regex.webp" alt="Regex Generator building a map search string from wanted and unwanted mods" width="100%">
      <p>Search strings for your stash, vendors and the map device, short enough for the search box.</p>
      <p><sub>Maps: tick the mods you want and the ones to avoid<br>Vendors: links, colours, movement speed, gem levels<br>Live length meter and one-click presets</sub></p>
    </td>
    <td width="50%" align="center" valign="top">
      <br>
      <img src=".github/assets/readme/sockets.svg" alt="" width="48">
      <h3>Socket Helper</h3>
      <img src="apps/site/assets/shots/sockets.webp" alt="Socket Helper comparing chromatic and bench recipe costs" width="100%">
      <p>Know what your colours will cost before you spend a single chromatic.</p>
      <p><sub>Odds per Chromatic Orb from the item's requirements<br>Expected cost against every bench recipe<br>The cheapest method, highlighted</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <br>
      <img src=".github/assets/readme/dashboard.svg" alt="" width="48">
      <h3>Dashboard</h3>
      <img src="apps/site/assets/shots/dashboard.webp" alt="Dashboard with zone, deaths, maps per hour and recent map runs" width="100%">
      <p>Your session at a glance, straight from the game log. No account needed.</p>
      <p><sub>Character, zone, area level, session time and deaths<br>Map runs for the session, the week and the league<br>A compact widget for over the game</sub></p>
    </td>
    <td width="50%" align="center" valign="top">
      <br>
      <img src=".github/assets/readme/presence.svg" alt="" width="48">
      <h3>Discord Presence</h3>
      <img src="apps/site/assets/shots/presence.webp" alt="Discord Presence settings with a live preview of the profile card" width="100%">
      <p>Show friends where you are, and only what you choose to share.</p>
      <p><sub>Zone and area level, class and level, league (SSF too)<br>Zone or session timer<br>Live preview before anything goes out</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <br>
      <img src=".github/assets/readme/hotkeys.svg" alt="" width="48">
      <h3>Hotkeys</h3>
      <img src=".github/assets/readme/hotkeys-art.svg" alt="Example bindings: F5 sends /hideout, Ctrl+Shift+D price-checks the hovered item, Ctrl+Shift+Space shows or hides the overlay" width="100%">
      <p>Stop typing <code>/hideout</code> a hundred times a day.</p>
      <p><sub>Any app action, or one chat command, on a key<br>Chat to global, party, trade or guild<br>Only while the game has focus; import and export</sub></p>
    </td>
    <td width="50%" align="center" valign="top">
      <br>
      <img src=".github/assets/readme/overlays.svg" alt="" width="48">
      <h3>Overlays</h3>
      <img src=".github/assets/readme/overlays-art.svg" alt="Overlay edit mode: trade, item check and zone timer widgets with resize handles" width="100%">
      <p>Put the widgets you want over the game, where you want them.</p>
      <p><sub>Drag and resize in edit mode<br>Positions saved per game resolution<br><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Space</kbd> shows and hides it all</sub></p>
    </td>
  </tr>
</table>

<p align="center"><img src=".github/assets/readme/divider.svg" alt="" width="100%"></p>

Path of Exile 1 is the focus today. Path of Exile 2 support is on its way, tool by tool.

## Migrating from private to open

UberExile started out as a private project. Instead of flipping the old repository to public, the code moves into this one piece by piece, reviewed and cleaned up on the way, with a fresh foundation!

Every tool from 0.6 is coming over. 0.7 will be the first release built from this repository. Installed copies update to it on their own and keep their settings.

**Where the move stands**

- [x] **Foundation:** app shell, build tooling, checks and CI
- [x] **Game logic:** log lines, item text, prices, trade, search strings and socket odds
- [x] **Windows layer:** log tailing, game window tracking, the overlay window, tray and global hotkeys
- [x] **App services**, the shared layer every tool builds on:
  - [x] Settings and storage
  - [x] Notifications, theme and window sync
  - [x] Web requests and rate limits
  - [x] Game log, game window and input
  - [x] Hotkeys, overlay widgets and the stash highlight
  - [x] Tool loading and sessions
  - [x] Main window and overlay
- [ ] **The tools**, one at a time:
  - [x] Discord Presence
  - [x] Socket Helper
  - [x] Dashboard
  - [x] Hotkeys
  - [x] Overlays
  - [x] Regex Generator
  - [x] Trade Manager
  - [x] Item Inspector
- [x] **Website** moves to this repository
- [x] **Release pipeline** moves to this repository
- [ ] **0.7.0**, the first release built from here

## Plays by the rules

UberExile stays inside the lines Grinding Gear Games draws for third-party tools:

- **It only reads what you can read.** The game's log file and your clipboard, nothing else. It never touches game memory or network traffic.
- **One input, one action.** A key press or click sends at most one chat command. No macros, timers, loops or automatic replies.
- **Your account stays yours.** It never asks for your password or session id. Prices come from [poe.ninja](https://poe.ninja) and the official trade site, within their rate limits.
- **No tracking.** No analytics and no telemetry.

Every pull request is held to these rules, and anything that breaks them is treated as a [security bug](SECURITY.md).

## Install

1. Download the installer from the [website](https://uberexile.dubsky.dev) and run it.
2. The installer isn't code-signed yet, so Windows may show *"Windows protected your PC"*. Click **More info**, then **Run anyway**. Only download UberExile from the website or this repository's releases.
3. For overlays, set the game to **Windowed** or **Windowed Fullscreen**.

UberExile updates itself and keeps your settings.

<details>
<summary><b>It can't find my Client.txt</b></summary>
<br>
UberExile looks in the usual Steam and standalone install folders, including Steam libraries outside Program Files. If your game lives somewhere else, set the path to <code>logs\Client.txt</code> in Settings.
</details>

<details>
<summary><b>What data leaves my PC?</b></summary>
<br>
Price lookups go to poe.ninja and the official trade site, and league lists come from pathofexile.com. If you turn on Discord Presence, the activity you chose goes to the Discord app on your PC. That's all.
</details>

<details>
<summary><b>Does it run on macOS or Linux?</b></summary>
<br>
Not today. UberExile is built for Windows 10 and 11. Linux is planned once I've reached a state I'm happy with. No hard promises.
</details>

## Building from source

You need Windows 10/11, [Node.js](https://nodejs.org) 26 or newer, [pnpm](https://pnpm.io) 10 and [Rust](https://rustup.rs) stable with the MSVC toolchain.

```sh
pnpm install
pnpm dev          # run the app with hot reload
pnpm preview      # the main window in a browser, desktop side faked (no Rust or game needed)
pnpm check        # lint, architecture boundaries, typecheck and tests
pnpm test:pages   # every page at 1280×720 in the preview: no scrolling, plus screenshots
pnpm check:rust   # fmt, clippy and tests for the Rust side
pnpm build        # installer in apps/desktop/src-tauri/target/release/bundle
```

```text
apps/desktop/
├── src/            React UI: window shells, core services, one folder per tool
└── src-tauri/      Rust: the Windows layer, exposed through typed commands
packages/domain/    game logic in pure TypeScript: log lines, item text, prices, regex, sockets
docs/               release notes and third-party notices
scripts/            repo tooling: boundary checks, code generation, versioning
```

## Contributing

Bug reports and ideas are always welcome, and so are pull requests for fixes. New tools and features can be requested per Issue or Discord.

- **Found a bug or misread item?** Open an [issue](https://github.com/DubskySteam/uberexile/issues). After a patch, the copied item text (<kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>C</kbd>) or a few lines of `Client.txt` help the most. Please remove character and account names first.
- **Want to fix something?** [CONTRIBUTING.md](CONTRIBUTING.md) says what to do, and has the setup + the ground rules.
- **Anything else?** Feel free to reach out on [Discord](https://discord.gg/sPABykE3js).

Security issues go through [private reporting](SECURITY.md), not public issues.

### Branches and commits

`master` is always releasable. Work happens on short-lived branches, and each pull request is squash-merged into one commit on `master`, so the pull request title becomes the commit message.

| | Format | Example |
|---|---|---|
| Branch | `<type>/<short-name>` | `fix/trade-card-overflow` |
| Commit and PR title | `<type>(<scope>): <summary>` | `fix(trade-manager): keep long item names on one line` |
| Release | tag `v<major>.<minor>.<patch>` | `v0.7.0` |

Types: `feat` · `fix` · `perf` · `refactor` · `test` · `docs` · `build` · `ci` · `chore` · `revert`. Scopes, examples and the release flow are in [CONTRIBUTING.md](CONTRIBUTING.md#branches).

## Acknowledgements

UberExile builds on years of work by the Path of Exile community. Most of the features already exist in some form or the other in various other applications, many of which I used myself for years. Every project that had any sort of influence, inspiration or solution for UberExile I listed here (If you think I forgot a project, feel free to message me or open a PR):

- [**poe.ninja**](https://poe.ninja) by rasmuskl, for every price and price history in the Item Inspector
- [**RePoE**](https://repoe-fork.github.io/), whose game data export supplies the map mods in the Regex Generator
- [**Siveran's Chromatic Calculator**](https://siveran.github.io/calc.html), the probability model behind the Socket Helper
- [**poe-vendor-string**](https://github.com/veiset/poe-vendor-string) by veiset and [**poe-stash-regex-search**](https://github.com/michaelschufi/poe-stash-regex-search) by michaelschufi, for vendor patterns and additional inspiration
- [**poedb**](https://poedb.tw/) and the [**Path of Exile Wiki**](https://www.poewiki.net/), for bench recipes, chat commands and crafting mechanics
- [**Awakened PoE Trade**](https://github.com/SnosMe/awakened-poe-trade) by SnosMe and [**MercuryTrade**](https://github.com/Exslims/MercuryTrade) by Exslims. I've used both of these applications for years and they influenced me a lot when thinking about how to make the process of trade league faster, easier and more enjoyable.
- [**Grinding Gear Games**](https://www.pathofexile.com/), for the game and its public trade and developer APIs

A more in-depth version of what each project contributed is on the [credits page](https://uberexile.dubsky.dev/credits.html) of the website. Licences and data terms are in [docs/legal/third-party.md](docs/legal/third-party.md).

## License

UberExile is free software under the [GNU GPL v3.0 or later](LICENSE).

<sub>UberExile is a fan-made tool and is not affiliated with or endorsed by Grinding Gear Games in any way. Path of Exile is a trademark of Grinding Gear Games.</sub>