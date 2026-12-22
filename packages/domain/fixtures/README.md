# Fixtures

Sample game text and API responses that the parser tests run against.

Files live at `<game>/<kind>/<name>`:

| Kind | Contents |
|---|---|
| `items` | item text copied from the game with Ctrl+C |
| `logs` | excerpts from `Client.txt` |
| `splits` | `Client.txt` lines for the campaign timer, with the runs and splits they should give |
| `whispers` | trade whispers, one per line |
| `trade` | responses from the official trade API |
| `market` | responses from poe.ninja |

A `<name>.txt` with a matching `<name>.expected.json` is picked up by the tests automatically, so a new case needs no test code.

`diagnostics/` is not per game: text with personal data and its scrubbed form, one `input<TAB>expected` case per line, shared by the domain and Rust tests.

`logs/scenarios/*.txt` are input for `pnpm sim:log`: log messages without the timestamp prefix, `#` lines are comments.

## Prefixes

The prefix says how far you can trust a file:

- `real-` is copied from the game or an API byte for byte.
- `rec-` is a real response with entries cut out to keep it small. What's left is unchanged, but the file was re-saved, so it isn't byte-identical to what the server sent. Account, character and stash names in `trade/rec-fetch-*` are replaced with `Seller1`, `SellerChar1` and `Stash1`. `splits/rec-*` are real campaign runs cut down to their area lines, game starts and the character's own level-ups and deaths; the character is renamed `Exile` and the dates are moved to January 2026.
- `syn-` is written by hand. Useful to get started, but it doesn't prove the real format.

Never rename a `syn-` file to `real-`. If a real sample disagrees with a synthetic one, the real one is right: fix the parser and correct or delete the synthetic file.

`.gitattributes` marks this folder `-text`, so line endings, BOMs and trailing spaces stay exactly as they were.

## Samples I'm missing

Real samples help more than anything else here. Save them as `poe1/items/real-<what>.txt` or `poe1/logs/real-<what>.txt`:

- **Items:** unique, rare (normal and Ctrl+Alt+C), magic flask, currency stack, skill and support gem, map (normal, corrupted, Ctrl+Alt+C), divination card, fragment, unidentified, influenced, fractured
- **Log lines:** incoming and outgoing trade whispers (single item and bulk), player joined or left the area, trade accepted or cancelled, area entered with "Generating level", level up, death, AFK on and off

Replace account and character names before you commit; use the same replacement throughout a file.
