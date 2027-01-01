import { defineConfig, globalIgnores } from 'eslint/config'
import obsidianmd from 'eslint-plugin-obsidianmd'

/*
 Obsidian's own rules for community plugins, close to what its automated review runs on each release.
 They live apart from eslint.config.js because our style rules can't lint the other files these check (manifest.json, LICENSE).
 Svelte components are not covered.
 */
export default defineConfig(
	globalIgnores(['main.js', 'coverage', 'dev', 'e2e', 'specs', 'scripts', '**/*.config.*', '.obsidian-cache', '.impeccable']),
	...obsidianmd.configs.recommended,
	{
		files: ['**/*.ts'],
		languageOptions: {
			parserOptions: { projectService: true }
		}
	},
	{
		// These command IDs are published. Renaming them would drop the hotkeys people have set.
		files: ['main.ts'],
		rules: { 'obsidianmd/commands/no-plugin-id-in-command-id': 'off' }
	},
	{
		// Collapsed tables are remembered in localStorage. Moving to Obsidian's per-vault storage would forget them, and needs a Platform method.
		files: ['UI/CollapseStatus.ts'],
		rules: { 'no-restricted-globals': 'off' }
	},
	{
		// Only the dev page and the tests use the in-memory platform, so its notices go to the console.
		files: ['platform/memory/**'],
		rules: { 'obsidianmd/rule-custom-message': 'off' }
	}
)
