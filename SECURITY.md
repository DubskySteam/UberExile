# Security policy

## Reporting a vulnerability
Please **don't** open a public issue. Report it privately through GitHub's [private vulnerability reporting](https://github.com/DubskySteam/uberexile/security/advisories/new) for this repository. You get an answer within a week.

Useful in a report:
- the affected version (Settings → Updates shows it)
- what an attacker can do
- steps to reproduce

## Scope
- **The desktop app.** For example: the updater, IPC between the webview and Rust, the HTTP client, clipboard handling, input sent to the game.
- **The release pipeline.** Installers and `latest.json` are signed with the project's updater key, and the app refuses unsigned updates.
- **The website** ([uberexile.dubsky.dev](https://uberexile.dubsky.dev)).

Anything that could get players banned (input sent without a user action, more than one server action per input) is treated as a security issue too. The rules are listed under [Plays by the rules](README.md#plays-by-the-rules).

## Supported versions
Only the latest release gets fixes. The app updates itself, so please update before reporting.
