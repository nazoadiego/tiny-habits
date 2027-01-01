import CollapsedTables from 'app/CollapsedTables'
import InMemoryPlatform from 'platform/memory/InMemoryPlatform'

const setup = () => new InMemoryPlatform({ folders: [], files: [] })

describe('CollapsedTables', () => {
	it('remembers collapsed tables in the next session', async () => {
		const platform = setup()
		const tables = new CollapsedTables(platform)
		await tables.set('habits', true)
		await tables.set('work', true)
		await tables.set('work', false)

		const nextSession = new CollapsedTables(platform)

		expect(await nextSession.has('habits')).toBe(true)
		expect(await nextSession.has('work')).toBe(false)
	})

	it.each([undefined, null, 'text', {}, { collapsedTables: 'habits' }, { collapsedTables: [1] }])('starts expanded when the stored data is %j', async (data) => {
		const platform = setup()
		await platform.saveData(data)

		expect(await new CollapsedTables(platform).has('habits')).toBe(false)
	})

	it('still shows the tables when the data cannot be read or saved', async () => {
		const platform = setup()
		const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
		vi.spyOn(platform, 'loadData').mockRejectedValue(new Error('broken JSON'))
		vi.spyOn(platform, 'saveData').mockRejectedValue(new Error('disk full'))
		const tables = new CollapsedTables(platform)

		expect(await tables.has('habits')).toBe(false)
		await tables.set('habits', true)
		expect(await tables.has('habits')).toBe(true)
		expect(logged).toHaveBeenCalledTimes(2)

		logged.mockRestore()
	})
})
