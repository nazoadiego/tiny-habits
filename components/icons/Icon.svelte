<script lang="ts">
	import { getIconRenderer } from 'platform/iconContext'

	type $Props = { icon: `lucide-${string}` | undefined }

	const { icon }: $Props = $props()

	const setIcon = getIconRenderer()

	/** Draws the icon, and draws it again when `icon` changes. */
	function drawIcon(node: HTMLDivElement) {
		if (icon) setIcon(node, icon)

		return () => node.replaceChildren()
	}
</script>

<div {@attach drawIcon} class="icon-container"></div>
