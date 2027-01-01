import type { Platform } from 'platform/Platform'

/**
 @description The tables the user has collapsed, by folder. Remembered in the plugin's own data, as `{ "collapsedTables": ["habits"] }`.
 */
export default class CollapsedTables {
	private readonly platform
	private folderPaths: Promise<Set<string>> | undefined

	constructor(platform: Platform) {
		this.platform = platform
	}

	async has(folderPath: string) {
		const folderPaths = await this.load()
		return folderPaths.has(folderPath)
	}

	async set(folderPath: string, isCollapsed: boolean) {
		const folderPaths = await this.load()

		if (isCollapsed) folderPaths.add(folderPath)
		else folderPaths.delete(folderPath)

		try {
			await this.platform.saveData({ collapsedTables: [...folderPaths] })
		}
		catch (error) {
			console.error('Tiny Habits could not remember which tables are collapsed', error)
		}
	}

	private load() {
		this.folderPaths ??= this.read()
		return this.folderPaths
	}

	/** Unreadable data must not keep the tables from showing, so they start expanded instead. */
	private async read() {
		try {
			return new Set(collapsedTablesIn(await this.platform.loadData()))
		}
		catch (error) {
			console.error('Tiny Habits could not read which tables are collapsed', error)
			return new Set<string>()
		}
	}
}

function collapsedTablesIn(data: unknown): string[] {
	if (typeof data !== 'object' || data == null || !('collapsedTables' in data)) return []

	const { collapsedTables } = data
	return Array.isArray(collapsedTables) ? collapsedTables.filter(folderPath => typeof folderPath === 'string') : []
}
