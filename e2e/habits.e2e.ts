import { $, $$, browser, expect } from '@wdio/globals'
import { obsidianPage } from 'wdio-obsidian-service'

const readNote = (path: string) => browser.executeObsidian(({ app }, notePath) => app.vault.adapter.read(notePath), path)

const noteExists = (path: string) => browser.executeObsidian(({ app }, notePath) => app.vault.adapter.exists(notePath), path)

/** The habit names of each table on screen, by the table's title. */
const tables = () => browser.execute(() => Object.fromEntries(
	[...document.querySelectorAll('table.purple-theme')].map(table => [
		table.querySelector('.group-title')?.textContent?.trim(),
		[...table.querySelectorAll('.habit-name')].map(name => name.textContent?.trim())
	])
))

const waitForTables = (expected: Record<string, string[]>) => browser.waitUntil(
	async () => JSON.stringify(await tables()) === JSON.stringify(expected),
	{ timeoutMsg: `The tables never became ${JSON.stringify(expected)}` }
)

/** On a phone the form slides in, and a click during the animation misses the button. */
const submitForm = async () => {
	const button = $('.modal-container .mod-cta')
	let lastTop: number | undefined
	await browser.waitUntil(async () => {
		const top = await button.getLocation('y')
		const isStill = top === lastTop
		lastTop = top
		return isStill
	})
	await button.click()
	await $('.modal-container').waitForExist({ reverse: true })
}

describe('Tiny Habits in Obsidian', () => {
	beforeEach(async () => {
		await browser.executeObsidian(({ app }) => app.workspace.detachLeavesOfType('markdown'))
		await obsidianPage.resetVault()
		await obsidianPage.openFile('Table.md')
		await waitForTables({ Habits: ['Read', 'Walk'], Other: ['Cook'] })
	})

	it('saves an entry to the habit note and keeps the rest of it', async () => {
		await $$('tr[data-habit-row] td.entry-cell:last-child')[0].click()

		await browser.waitUntil(async () => /\d{4}-\d{2}-\d{2}: completed/.test(await readNote('Habits/Read.md')))
		const note = await readNote('Habits/Read.md')
		expect(note).toContain('order: 1')
		expect(note).toContain('notes stay')
	})

	it('refreshes both tables when a habit note moves between them', async () => {
		await browser.executeObsidian(async ({ app }) => {
			const note = app.vault.getFileByPath('Habits/Walk.md')
			if (note) await app.fileManager.renameFile(note, 'Other/Walk.md')
		})

		await waitForTables({ Habits: ['Read'], Other: ['Cook', 'Walk'] })
	})

	it('creates a habit from the command', async () => {
		await browser.executeObsidianCommand('tiny-habits:tiny-habits-add-habit')
		await $('#habit-name').setValue('Stretch')
		await $('#habit-table').selectByAttribute('value', 'Habits')
		await submitForm()

		await browser.waitUntil(() => noteExists('Habits/Stretch.md'))
		await waitForTables({ Habits: ['Read', 'Walk', 'Stretch'], Other: ['Cook'] })
	})

	it('adds a table to the open note from the command', async () => {
		await browser.executeObsidianCommand('tiny-habits:tiny-habits-add-table')
		await $('#table-name').setValue('Evening')
		await submitForm()

		await browser.waitUntil(async () => {
			const note = await readNote('Table.md')
			return note.includes('Evening')
		})
	})

	it('remembers a collapsed table after the plugin reloads', async () => {
		const isCollapsed = () => browser.execute(() => {
			const body = document.querySelector('table.purple-theme tbody')
			return body != undefined && getComputedStyle(body).display === 'none'
		})

		await $$('table.purple-theme .group-title')[0].click()
		await browser.waitUntil(isCollapsed)
		await browser.waitUntil(() => browser.executeObsidian(async ({ app }) => {
			const path = `${app.vault.configDir}/plugins/tiny-habits/data.json`
			if (!await app.vault.adapter.exists(path)) return false

			const data = await app.vault.adapter.read(path)
			return data.includes('"Habits"')
		}))

		await browser.executeObsidian(({ app }) => app.workspace.detachLeavesOfType('markdown'))
		await obsidianPage.disablePlugin('tiny-habits')
		await obsidianPage.enablePlugin('tiny-habits')
		await obsidianPage.openFile('Table.md')
		await browser.waitUntil(isCollapsed)

		// The data outlives this test, so leave the table expanded for the others.
		await $$('table.purple-theme .group-title')[0].click()
		await browser.waitUntil(async () => !(await isCollapsed()))
	})

	it('logs no errors', async () => {
		const logs = await browser.getLogs('browser') as { message: string }[]

		expect(logs.filter(log => log.message.includes('plugin:tiny-habits'))).toEqual([])
	})
})
