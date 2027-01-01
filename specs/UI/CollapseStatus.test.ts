import { CollapseStatus } from 'UI/CollapseStatus'

describe('CollapseStatus', () => {
	it('starts as it was left, without an animated state', () => {
		expect(CollapseStatus.initial(false)).toMatchObject({ value: 'init', isCollapsed: false })
		expect(CollapseStatus.initial(true)).toMatchObject({ value: 'init-collapsed', isCollapsed: true })
	})

	it('toggles between collapsed and expanded from either start', () => {
		const collapsed = CollapseStatus.initial(false).toggle()

		expect(collapsed).toMatchObject({ value: 'collapsed', isCollapsed: true })
		expect(collapsed.toggle()).toMatchObject({ value: 'expanded', isCollapsed: false })
		expect(CollapseStatus.initial(true).toggle().value).toBe('expanded')
	})
})
