## What and why
<!-- One or two sentences. Link the issue if there is one: "Fixes #123". -->

## Checklist
- [ ] A small fix (one behaviour), or agreed in an issue first. New tools and features aren't accepted as pull requests (see CONTRIBUTING.md, "What I accept")
- [ ] Follows the game rules: no automation, at most one server action per key press or click, HTTP only through the shared rate limiter
- [ ] No personal data (character or account names, IPs) in fixtures, logs or screenshots
- [ ] Tests added or updated; `pnpm check` passes (`pnpm check:rust` if Rust changed)
- [ ] User-visible change: a note in `docs/releases/unreleased/`, and the site updated if it describes the feature
- [ ] No change to frozen identifiers (install identity, feature ids, settings keys, data files), or a migration is included

## How it was tested
<!-- Commands run, and what you checked by hand (in the real game or without it). -->
