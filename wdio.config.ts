import path from 'node:path'

// The oldest public version we support. minAppVersion is 1.6.6, but Obsidian only released that one to early-access users.
const OLDEST_VERSION = '1.6.7'

const PHONE = { width: 390, height: 844 }

const obsidian = (version: string, isMobile = false) => ({
	browserName: 'obsidian',
	browserVersion: version,
	'wdio:obsidianOptions': {
		installerVersion: version,
		plugins: ['.'],
		vault: 'e2e/vault',
		emulateMobile: isMobile
	},
	'goog:chromeOptions': {
		// Electron's sandbox doesn't start as root, which is how containers run.
		args: process.getuid?.() === 0 ? ['--no-sandbox'] : [],
		...(isMobile && { mobileEmulation: { deviceMetrics: PHONE } })
	}
})

/**
 @description
	Runs e2e/ in real Obsidian, downloaded into .obsidian-cache and opened on a copy of e2e/vault.
	It never touches an installed Obsidian or its vaults.
 */
export const config: WebdriverIO.Config = {
	runner: 'local',
	tsConfigPath: path.resolve('e2e/tsconfig.json'),
	framework: 'mocha',
	specs: ['./e2e/**/*.e2e.ts'],
	maxInstances: 3,
	capabilities: [obsidian('latest'), obsidian('latest', true), obsidian(OLDEST_VERSION)],
	services: ['obsidian'],
	reporters: ['obsidian'],
	cacheDir: path.resolve('.obsidian-cache'),
	mochaOpts: { ui: 'bdd', timeout: 60_000 },
	waitforTimeout: 8000,
	logLevel: 'warn'
}
