<script lang="ts">
	import type Entry from 'models/Entry'
	import Icon from './Icon.svelte'

	type $Properties = { status: Entry['status'] }

	const { status }: $Properties = $props()

	const iconMap = {
		unstarted: undefined,
		completed: 'lucide-check',
		skip: 'lucide-circle-minus',
		failed: 'lucide-circle-x'
	} as const

	const icon = $derived(iconMap[status])
</script>

<div class="icon-container">
	<Icon {icon} />
</div>

<style>
	.icon-container {
		color: white;
		display: flex;
		justify-content: center;
	}

	/* An inline svg sits on the text baseline, which pushes the icon off center. */
	.icon-container :global(svg) {
		display: block;
	}
</style>
