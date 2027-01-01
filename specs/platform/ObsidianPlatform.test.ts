import ObsidianPlatform from 'platform/obsidian/ObsidianPlatform'

// The real `obsidian` package only ships types, so the classes the adapter checks with `instanceof` are stand-ins.
const { TFile, TFolder } = vi.hoisted(() => {
	class TAbstractFile {
		path = ''
		parent?: { path: string }
	}
	class TFile extends TAbstractFile {
		name = ''
		basename = ''
	}
	class TFolder extends TAbstractFile {
		children: TAbstractFile[] = []
	}

	return { TAbstractFile, TFile, TFolder }
})

vi.mock('obsidian', () => ({ TFile, TFolder, MarkdownView: class {}, Modal: class {}, Notice: class {}, setIcon: vi.fn() }))

function file(path: string) {
	const instance = new TFile()
	instance.path = path
	instance.name = path.split('/').pop() ?? path
	instance.basename = instance.name.replace(/\.md$/, '')
	return instance
}

function setup(paths: { files?: string[], folders?: string[] } = {}) {
	const files = new Map((paths.files ?? []).map(path => [path, file(path)]))
	const folders = new Map((paths.folders ?? []).map(path => {
		const folder = new TFolder()
		folder.path = path
		return [path, folder]
	}))

	const frontmatters = new Map<string, Record<string, unknown>>()
	const vault = {
		getFileByPath: vi.fn((path: string) => files.get(path) ),
		getFolderByPath: vi.fn((path: string) => folders.get(path) ),
		getAbstractFileByPath: vi.fn((path: string) => files.get(path) ?? folders.get(path) ),
		getAllFolders: vi.fn(() => [...folders.values()]),
		createFolder: vi.fn(async (path: string) => {
			const folder = new TFolder()
			folder.path = path
			folders.set(path, folder)
			return folder
		}),
		create: vi.fn(async (path: string) => {
			const created = file(path)
			files.set(path, created)
			return created
		}),
		on: vi.fn()
	}
	const fileManager = {
		processFrontMatter: vi.fn(async (target: { path: string }, update: (frontmatter: Record<string, unknown>) => void) => {
			const frontmatter = frontmatters.get(target.path) ?? {}
			update(frontmatter)
			frontmatters.set(target.path, frontmatter)
		}),
		renameFile: vi.fn(async () => {})
	}
	const editor = { getCursor: vi.fn(() => ({ line: 2, ch: 4 })), replaceRange: vi.fn() }
	const workspace = { getActiveViewOfType: vi.fn((): { editor: typeof editor } | undefined => ({ editor })), openLinkText: vi.fn() }
	const metadataCache = { getFileCache: vi.fn(), on: vi.fn() }
	const plugin = { app: { vault, fileManager, workspace, metadataCache }, registerEvent: vi.fn() }

	return {
		platform: new ObsidianPlatform(plugin as unknown as ConstructorParameters<typeof ObsidianPlatform>[0]),
		vault, fileManager, workspace, metadataCache, plugin, editor, folders, files, frontmatters
	}
}

describe('ObsidianPlatform', () => {
	describe('updateFrontmatter', () => {
		it('writes the values into the note\'s frontmatter, keeping the other keys', async () => {
			const { platform, frontmatters } = setup({ files: ['habits/Read.md'] })
			frontmatters.set('habits/Read.md', { order: 1 })

			const updated = await platform.updateFrontmatter('habits/Read.md', { '2026-01-01': 'completed' })

			expect(updated).toBe(true)
			expect(frontmatters.get('habits/Read.md')).toEqual({ order: 1, '2026-01-01': 'completed' })
		})

		it('removes a key whose value is undefined', async () => {
			const { platform, frontmatters } = setup({ files: ['habits/Read.md'] })
			frontmatters.set('habits/Read.md', { order: 1, schedule: 'mon' })

			await platform.updateFrontmatter('habits/Read.md', { order: undefined })

			expect(frontmatters.get('habits/Read.md')).toEqual({ schedule: 'mon' })
		})

		it('returns false and writes nothing when the note is missing', async () => {
			const { platform, fileManager } = setup()

			expect(await platform.updateFrontmatter('habits/Gone.md', { order: 1 })).toBe(false)
			expect(fileManager.processFrontMatter).not.toHaveBeenCalled()
		})

		it('returns false and writes nothing when the path is not a note', async () => {
			const { platform, vault, fileManager } = setup()
			vault.getFileByPath.mockReturnValue({ path: 'habits' } as never)

			expect(await platform.updateFrontmatter('habits', { order: 1 })).toBe(false)
			expect(fileManager.processFrontMatter).not.toHaveBeenCalled()
		})

		it('lets a failed write reach the caller', async () => {
			const { platform, fileManager } = setup({ files: ['habits/Read.md'] })
			fileManager.processFrontMatter.mockRejectedValueOnce(new Error('bad yaml'))

			await expect(platform.updateFrontmatter('habits/Read.md', { order: 1 })).rejects.toThrow('bad yaml')
		})
	})

	describe('createHabitFile', () => {
		it('creates the missing folder levels one by one, then an empty note', async () => {
			const { platform, vault } = setup({ folders: ['Health'] })

			const result = await platform.createHabitFile('Health/Habits/Daily', 'Read')

			expect(result).toBe('created')
			expect(vault.createFolder.mock.calls.map(([path]) => path)).toEqual(['Health/Habits', 'Health/Habits/Daily'])
			expect(vault.create).toHaveBeenCalledWith('Health/Habits/Daily/Read.md', '')
		})

		it('does not overwrite an existing note', async () => {
			const { platform, vault } = setup({ folders: ['habits'], files: ['habits/Read.md'] })

			expect(await platform.createHabitFile('habits', 'Read')).toBe('exists')
			expect(vault.create).not.toHaveBeenCalled()
		})
	})

	describe('renameHabitFile', () => {
		it('renames through the file manager so links follow, creating the target folder', async () => {
			const { platform, fileManager, vault, files } = setup({ folders: ['habits'], files: ['habits/Read.md'] })

			const result = await platform.renameHabitFile('habits/Read.md', 'weekly/Read.md')

			expect(result).toBe('renamed')
			expect(vault.createFolder).toHaveBeenCalledWith('weekly')
			expect(fileManager.renameFile).toHaveBeenCalledWith(files.get('habits/Read.md'), 'weekly/Read.md')
		})

		it('reports a missing note without renaming', async () => {
			const { platform, fileManager } = setup()

			expect(await platform.renameHabitFile('habits/Gone.md', 'habits/New.md')).toBe('missing')
			expect(fileManager.renameFile).not.toHaveBeenCalled()
		})

		it('refuses to replace a note that is already at the target path', async () => {
			const { platform, fileManager } = setup({ folders: ['habits'], files: ['habits/Read.md', 'habits/Write.md'] })

			expect(await platform.renameHabitFile('habits/Read.md', 'habits/Write.md')).toBe('exists')
			expect(fileManager.renameFile).not.toHaveBeenCalled()
		})
	})

	describe('folders', () => {
		it('creates a folder and its missing parents, leaving existing ones alone', async () => {
			const { platform, vault } = setup({ folders: ['Health'] })

			await platform.createFolder('Health/Habits/Daily')

			expect(vault.createFolder.mock.calls.map(([path]) => path)).toEqual(['Health/Habits', 'Health/Habits/Daily'])
		})

		it('lists the folders sorted by path', () => {
			const { platform } = setup({ folders: ['weekly', 'daily', 'Health'] })

			expect(platform.listFolders()).toEqual(['daily', 'Health', 'weekly'])
		})

		it('lists the notes of a folder sorted by name, with their frontmatter', () => {
			const { platform, folders, files, metadataCache } = setup({ folders: ['habits'], files: ['habits/Write.md', 'habits/Read.md'] })
			const folder = folders.get('habits')!
			folder.children = [files.get('habits/Write.md')!, files.get('habits/Read.md')!, new TFolder()]
			metadataCache.getFileCache.mockImplementation((target: { path: string }) => ({ frontmatter: { from: target.path } }))

			expect(platform.listHabitFiles('habits')).toEqual([
				{ basename: 'Read', path: 'habits/Read.md', frontmatter: { from: 'habits/Read.md' } },
				{ basename: 'Write', path: 'habits/Write.md', frontmatter: { from: 'habits/Write.md' } }
			])
		})

		it('returns undefined for a folder that does not exist', () => {
			expect(setup().platform.listHabitFiles('habits')).toBeUndefined()
		})
	})

	describe('insertAtCursor', () => {
		it('inserts the text at the cursor of the open note', () => {
			const { platform, editor } = setup()

			expect(platform.insertAtCursor('block')).toBe(true)
			expect(editor.replaceRange).toHaveBeenCalledWith('block', { line: 2, ch: 4 })
		})

		it('inserts nothing when no note is open', () => {
			const { platform, workspace, editor } = setup()
			workspace.getActiveViewOfType.mockReturnValue(undefined)

			expect(platform.insertAtCursor('block')).toBe(false)
			expect(editor.replaceRange).not.toHaveBeenCalled()
		})
	})

	describe('onFolderChanged', () => {
		it('reports the parent folder of any changed file, and ignores files without one', () => {
			const { platform, vault, metadataCache, plugin } = setup()
			const callback = vi.fn()

			platform.onFolderChanged(callback)

			expect(vault.on.mock.calls.map(([name]) => name)).toEqual(['create', 'rename', 'delete', 'modify'])
			expect(metadataCache.on).toHaveBeenCalledWith('changed', expect.any(Function))
			expect(plugin.registerEvent).toHaveBeenCalledTimes(5)

			const notify = vault.on.mock.calls[0][1] as (target: unknown) => void
			notify({ parent: { path: 'habits' } })
			notify({ parent: undefined })

			expect(callback.mock.calls).toEqual([['habits']])
		})

		/** Fires the vault's rename event for a note that is now in `newFolder`, and returns the folders reported. */
		function foldersReportedByRename(folders: string[], oldPath: string, newFolder: string) {
			const { platform, vault } = setup({ folders })
			const changedFolders: string[] = []
			platform.onFolderChanged(folderPath => { changedFolders.push(folderPath) })

			const onRename = vault.on.mock.calls.find(([name]) => name === 'rename')?.[1] as (target: unknown, oldPath: string) => void
			onRename({ parent: { path: newFolder } }, oldPath)

			return changedFolders
		}

		it('reports both folders when a note moves, so the old table drops its row', () => {
			expect(foldersReportedByRename(['daily', 'weekly'], 'daily/Read.md', 'weekly')).toEqual(['daily', 'weekly'])
		})

		it('reports the vault root when a note moves out of it', () => {
			expect(foldersReportedByRename(['/', 'weekly'], 'Read.md', 'weekly')).toEqual(['/', 'weekly'])
		})

		it('reports the folder once when a note is renamed in place', () => {
			expect(foldersReportedByRename(['daily'], 'daily/Read.md', 'daily')).toEqual(['daily'])
		})

		it('leaves out the old folder when it is gone, as when the folder itself is renamed', () => {
			expect(foldersReportedByRename(['weekly'], 'daily/Read.md', 'weekly')).toEqual(['weekly'])
		})
	})
})
