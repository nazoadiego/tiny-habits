import ObsidianPlatform from 'platform/obsidian/ObsidianPlatform'

// The real `obsidian` package only ships types.
vi.mock('obsidian', () => ({ TFile: class {}, TFolder: class {}, MarkdownView: class {}, Modal: class {}, Notice: class {}, setIcon: vi.fn() }))

/** Watches a vault that has the given folders, and returns a function that fires its rename event. */
function watchRenames(folders: string[]) {
	type RenameListener = (file: { path: string, parent: { path: string } }, oldPath: string) => void

	const listeners = new Map<string, RenameListener>()
	const vault = {
		on: (event: string, listener: RenameListener) => listeners.set(event, listener),
		getFolderByPath: (path: string) => folders.includes(path) ? { path } : undefined
	}
	const plugin = { app: { vault, metadataCache: { on: vi.fn() } }, registerEvent: vi.fn() }
	const changedFolders: string[] = []

	new ObsidianPlatform(plugin as unknown as ConstructorParameters<typeof ObsidianPlatform>[0])
		.onFolderChanged(folderPath => { changedFolders.push(folderPath) })

	const rename = (oldPath: string, newFolder: string, newName: string) =>
		listeners.get('rename')?.({ path: `${newFolder}/${newName}`, parent: { path: newFolder } }, oldPath)

	return { rename, changedFolders }
}

describe('ObsidianPlatform rename events', () => {
	it('reports both folders when a note moves, so the old table drops its row', () => {
		const { rename, changedFolders } = watchRenames(['daily', 'weekly'])

		rename('daily/Read.md', 'weekly', 'Read.md')

		expect(changedFolders).toEqual(['daily', 'weekly'])
	})

	it('reports the vault root when a note moves out of it', () => {
		const { rename, changedFolders } = watchRenames(['/', 'weekly'])

		rename('Read.md', 'weekly', 'Read.md')

		expect(changedFolders).toEqual(['/', 'weekly'])
	})

	it('reports the folder once when a note is renamed in place', () => {
		const { rename, changedFolders } = watchRenames(['daily'])

		rename('daily/Read.md', 'daily', 'Read more.md')

		expect(changedFolders).toEqual(['daily'])
	})

	it('leaves out the old folder when it is gone, as when the folder itself is renamed', () => {
		const { rename, changedFolders } = watchRenames(['weekly'])

		rename('daily/Read.md', 'weekly', 'Read.md')

		expect(changedFolders).toEqual(['weekly'])
	})
})
