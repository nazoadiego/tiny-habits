---
name: check-in-obsidian
description: Check a Tiny Habits change in the running Obsidian app. Builds, reloads the plugin in a test vault, takes a screenshot and collects errors. Use on a computer where Obsidian is open, after changing the plugin or its UI.
---

# Check a change in Obsidian

This drives the Obsidian app that is open on this computer, through its CLI. In a cloud session or container, run `xvfb-run -a pnpm test:obsidian` instead. That downloads its own Obsidian.

## Run it

```bash
node .claude/skills/check-in-obsidian/scripts/check.mjs --vault "Plugin test" --note "Table.md"
```

- `--vault` is required. The script **replaces the Tiny Habits build installed in that vault**, so use a test vault. If you don't know which one to use, run `obsidian vaults verbose` and ask. Never pick a vault yourself.
- `--note` is a note with a `habits` block, as a path inside the vault. Without it, you get whatever is on screen.
- `--screenshot` changes where the image goes. The default is `.obsidian-check/screenshot.png`.

It exits with 1 if the build fails, the plugin doesn't load, or any error was logged. Errors can come from other plugins in the vault, so read where they come from.

## Then

1. Open the screenshot and check that it shows what you changed. No errors doesn't mean it looks right.
2. To try an interaction, use the CLI directly, with `vault=<name>` first. For example, `obsidian vault="Plugin test" command id=tiny-habits:tiny-habits-add-habit`, then `dev:screenshot`. `obsidian help` lists the rest.
3. For the phone layout, run `dev:mobile on`, check again, then `dev:mobile off`.

The CLI exits with 0 even when a command fails, so read its output.

If the interaction should keep working, add it to `e2e/` as well.

## First-time setup

1. In Obsidian 1.12.7 or newer, turn on **Settings > General > Command line interface** and follow the prompt. Then open a new terminal.
2. Create a test vault. Copying `e2e/vault` somewhere outside the repo works.
3. In that vault, create `.obsidian/plugins/tiny-habits/`, run the script once to fill it (it will say the plugin didn't load), then enable Tiny Habits in **Settings > Community plugins**.

The `obsidian-cli` skill next to this one covers the CLI in general. It's an unmodified copy from https://github.com/obsidianmd/obsidian-skills, so update it from there instead of editing it.
