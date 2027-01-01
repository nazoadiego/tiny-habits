#!/usr/bin/env node
/*
 Builds the plugin, reloads it in a vault open in the running Obsidian app, and reports errors and a screenshot.
 Usage: node check.mjs --vault <name> [--note <path in the vault>] [--screenshot <file.png>]
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync } from 'node:fs'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
const CLI = process.env.OBSIDIAN_CLI ?? 'obsidian'
const PLUGIN_FILES = ['main.js', 'manifest.json', 'styles.css']

function fail(message) {
	console.error(`\n✗ ${message}`)
	process.exit(1)
}

/** Runs one CLI command in the vault. The CLI exits with 0 even when a command fails, so callers check what it prints. */
function obsidian(vault, ...parameters) {
	const { error, status, stdout, stderr } = spawnSync(CLI, [`vault=${vault}`, ...parameters], { encoding: 'utf8', timeout: 15_000 })

	if (error?.code === 'ENOENT') fail(`The Obsidian CLI ("${CLI}") isn't installed. In Obsidian, turn on Settings > General > Command line interface and register it, then open a new terminal. In a cloud session, run "pnpm test:obsidian" instead.`)
	if (error) fail(`"${parameters.join(' ')}" failed: ${error.message}`)
	if (status !== 0) fail(`Obsidian isn't reachable. Open it with the "${vault}" vault and try again.\n${stdout}${stderr}`)

	return stdout.trim()
}

function findVault(vault) {
	const vaultPath = obsidian(vault, 'vault', 'info=path')
	if (!path.isAbsolute(vaultPath) || !existsSync(vaultPath)) fail(`Obsidian can't open the vault "${vault}": ${vaultPath}`)

	return vaultPath
}

function build() {
	const { status, stdout = '', stderr = '' } = spawnSync('pnpm', ['run', 'build'], { cwd: ROOT, encoding: 'utf8' })
	if (status !== 0) fail(`The build failed.\n${stdout}${stderr}`)
}

/** Copies the build over the vault's copy of the plugin, unless that folder is a link to this repo. */
function installBuild(vaultPath, pluginId) {
	const pluginFolder = path.join(vaultPath, '.obsidian', 'plugins', pluginId)
	if (!existsSync(pluginFolder)) fail(`${pluginFolder} doesn't exist. Create it, run this again, and enable the plugin in Obsidian if it asks.`)
	if (realpathSync(pluginFolder) === realpathSync(ROOT)) return

	for (const file of PLUGIN_FILES) {
		const target = path.join(pluginFolder, file)
		const isLink = existsSync(target) && realpathSync(target) === realpathSync(path.join(ROOT, file))
		if (!isLink) copyFileSync(path.join(ROOT, file), target)
	}
}

const { values } = parseArgs({ options: { vault: { type: 'string' }, note: { type: 'string' }, screenshot: { type: 'string' } } })
const { vault, note } = values
if (!vault) fail('Say which vault to use: --vault <name>. Use a test vault, because this replaces the plugin installed in it.')

const { id } = JSON.parse(readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'))
const vaultPath = findVault(vault)
console.log(`Vault: ${vault} (${vaultPath})`)

build()
installBuild(vaultPath, id)

obsidian(vault, 'dev:debug', 'on')
obsidian(vault, 'dev:console', 'clear')
obsidian(vault, 'dev:errors', 'clear')

const reloaded = obsidian(vault, 'plugin:reload', `id=${id}`)
// `plugin` reports the plugin as enabled even when it never loaded, so ask the app for the running instance.
const isLoaded = obsidian(vault, 'eval', `code=Boolean(app.plugins.plugins['${id}']?._loaded)`).endsWith('true')
const loadErrors = isLoaded ? '' : [obsidian(vault, 'dev:errors'), obsidian(vault, 'dev:console', 'level=error')].join('\n')
if (!isLoaded) fail(`The plugin didn't load. Enable it in Settings > Community plugins, and turn off Restricted Mode if it's on.\n${reloaded}\n${loadErrors}`)
console.log('Built and reloaded the plugin')

if (note) {
	const opened = obsidian(vault, 'open', `path=${note}`)
	if (/not found|^error/i.test(opened)) fail(`Couldn't open "${note}": ${opened}`)
	console.log(`Opened ${note}`)
}

// Tables render a moment after the reload.
await sleep(1500)

const screenshot = path.resolve(values.screenshot ?? path.join(ROOT, '.obsidian-check', 'screenshot.png'))
mkdirSync(path.dirname(screenshot), { recursive: true })
obsidian(vault, 'dev:screenshot', `path=${screenshot}`)
if (!existsSync(screenshot)) fail(`Obsidian didn't save a screenshot to ${screenshot}`)
console.log(`Screenshot: ${screenshot}`)

const errors = obsidian(vault, 'dev:errors')
const consoleErrors = obsidian(vault, 'dev:console', 'level=error')
obsidian(vault, 'dev:debug', 'off')
console.log(`\nErrors (from any plugin in this vault):\n${errors}\n\nConsole errors:\n${consoleErrors}`)

const isClean = /^no errors captured/i.test(errors) && /^no /i.test(consoleErrors)
process.exit(isClean ? 0 : 1)
