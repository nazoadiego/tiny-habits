# Tiny Habits

An Obsidian plugin that shows habit tables in notes. It is written in TypeScript and Svelte 5. Each habit is a note, and its entries live in that note's frontmatter. Read `PRODUCT.md` and `DESIGN.md` before changing the UI.

## Layout

- `main.ts`: the plugin entry point. Registers the commands and the `habits` code block.
- `app/`: renders tables and modals, and refreshes them when habit notes change.
- `models/`: habits, entries, dates, schedules and cadences. No Obsidian and no DOM.
- `repositories/`: reads and writes habits through the platform.
- `components/` and `UI/`: Svelte components, and the interaction logic they use (cursor, selection, drag, long press).
- `platform/`: the `Platform` interface. `obsidian/` is the real one; `memory/` backs the dev page and the unit tests.
- `dev/`: the browser dev page. `specs/`: unit tests. `e2e/`: tests in real Obsidian.

## Rules

- Only `main.ts` and `platform/obsidian/` may import `obsidian`. Anything else that needs Obsidian gets a method on `Platform`, with both implementations.
- Only use Obsidian APIs that exist in `minAppVersion` (`manifest.json`). Lint checks this.
- Don't rename command IDs. People's hotkeys point to them.
- Habit notes belong to the user. Change only the frontmatter keys you mean to, and never the rest of the note.
- Use pnpm 12. It refuses packages published in the last 24 hours, so pick an older version instead of turning that off.
- The pnpm version is pinned in `packageManager` and in the three workflows. Change them together, and commit the lockfile with them.
- Obsidian's review installs and lints every release, `dev/` included. The install must also work from a copy of the source without `.git`.
- A git hook runs `pnpm audit` when you push a change to `pnpm-lock.yaml`, and blocks the push on high or critical vulnerabilities. Update the package instead of using `--no-verify`.
- Commit messages have no `Co-Authored-By` or other attribution lines. A git hook rejects the common ones.

## Checking a change

| What | Command |
| --- | --- |
| Unit tests | `pnpm exec vitest run` |
| Lint, ours and Obsidian's | `pnpm lint` |
| Types and build | `pnpm build` |
| Real Obsidian | `pnpm test:obsidian` |
| Your open Obsidian app | the `check-in-obsidian` skill |
| UI in a browser | `pnpm dev:web`, then http://localhost:5173 |

CI runs the unit tests and lint on `master` only, not on pull requests, so run them before you open one.

Run `pnpm test:obsidian` when you change `platform/obsidian/`, `app/`, `main.ts`, or how notes are written. It downloads Obsidian the first time and never touches a real vault. In a container or over SSH, use `xvfb-run -a pnpm test:obsidian`.

Three things to know when adding tests to `e2e/`:

- Keep some text above the first `habits` block in a test note. Obsidian shows a block's source while the cursor is inside it.
- Keep `e2e/vault/.obsidian`. Without it, `resetVault()` deletes the installed plugin from the test vault.
- On the phone layout, forms slide in. Wait for a button to stop moving before clicking it.

The phone layout is Obsidian's emulation on desktop. It doesn't replace trying a change on a real phone.
