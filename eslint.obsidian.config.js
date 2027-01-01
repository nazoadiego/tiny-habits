import { defineConfig, globalIgnores } from 'eslint/config'
import obsidianmd from 'eslint-plugin-obsidianmd'

/*
 Obsidian's own rules for community plugins, close to what its automated review runs on each release.
 They live apart from eslint.config.js because our style rules can't lint the other files these check (manifest.json, LICENSE).
 Svelte components are not covered.
 */
export default defineConfig(
	globalIgnores(['main.js', 'coverage', 'e2e', 'specs', 'scripts', '**/*.config.*', '.obsidian-cache', '.impeccable']),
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
		// The dev page runs in a plain browser: it has no popout windows, nor Obsidian's activeDocument and instanceOf.
		files: ['dev/**'],
		rules: { 'obsidianmd/prefer-active-doc': 'off', 'obsidianmd/prefer-instanceof': 'off' }
	}
)
