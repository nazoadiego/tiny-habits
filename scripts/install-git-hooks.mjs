import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/*
 Runs on every install. A copy of the source without its .git (an archive, or Obsidian's review) has no hooks to set up,
 and the install must not fail there.
 */
const root = fileURLToPath(new URL('..', import.meta.url))

if (existsSync(new URL('../.git', import.meta.url))) {
	try {
		execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { cwd: root, stdio: 'inherit' })
	}
	catch (error) {
		console.warn(`The git hooks were not set up: ${error.message}`)
	}
}
