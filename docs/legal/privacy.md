# Privacy

UberExile runs on your PC and has no account, no tracking and no analytics. This page lists everything that leaves your PC, and when.

## What the app sends on its own
- **Prices** come from [poe.ninja](https://poe.ninja), and **league lists** from pathofexile.com. These requests carry nothing about you beyond what any web request does (your IP address reaches those servers).
- **Updates:** the app looks for a new release on GitHub at start and every 6 hours, unless you turn that off in Settings → Updates.
- **Discord Presence**, if you turn it on, goes to the Discord app on your PC.

## What stays on your PC
- **Settings and data** in `%APPDATA%\app.uberexile.desktop`.
- **The app log** in `%LOCALAPPDATA%\app.uberexile.desktop\logs`: errors, crashes and what the app was doing, at most 4 MB. Your Windows user name, character names and IP addresses are removed before anything is written. Settings → Help → Open log folder shows it.

## Bug reports
Settings → Help → Report a bug opens a GitHub issue in your browser with the app version, Windows version, game and the latest errors from the log filled in, with the same personal data removed. Nothing is sent until you submit the issue yourself, and you can edit or delete any of it first.

## Crash reports (off unless you turn them on)
With Settings → Help → Crash reports turned on, the app sends a report to [Sentry](https://sentry.io) when it crashes or a page or overlay widget breaks. Reports are stored in Sentry's EU region.

A report holds:
- the error and where in the code it happened (a stack trace)
- the app version, the Windows version and the PC's architecture
- the names of the program files loaded at the time (to read the stack trace)
- the last log lines before the crash (the same lines the app log holds, with personal data removed)

A report never holds your Windows user name, your PC's name, character or account names, or your settings. The project is set not to store IP addresses. Reports are kept for Sentry's retention period (30 days on the plan this project uses), and only the maintainer can see them.

Turning the switch off stops reports at once. Crash reports are off for everyone who updated from an older version until they turn them on.

To have reports from your PC deleted, ask on [Discord](https://discord.gg/sPABykE3js) or open an issue; say roughly when the crash happened.
