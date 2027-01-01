/** The `init` states are how a table starts out. They look like the others, without the animation. */
export type CollapseState = 'init' | 'init-collapsed' | 'collapsed' | 'expanded'

const STATUS_TOGGLE: Record<CollapseState, CollapseState> = {
	init: 'collapsed',
	'init-collapsed': 'expanded',
	collapsed: 'expanded',
	expanded: 'collapsed'
}

export class CollapseStatus {
	readonly value: CollapseState

	private constructor(value: CollapseState) {
		this.value = value
	}

	static initial(isCollapsed: boolean) {
		return new CollapseStatus(isCollapsed ? 'init-collapsed' : 'init')
	}

	get isCollapsed() {
		return this.value === 'collapsed' || this.value === 'init-collapsed'
	}

	toggle() {
		return new CollapseStatus(STATUS_TOGGLE[this.value])
	}
}
