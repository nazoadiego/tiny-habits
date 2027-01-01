import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import path from 'node:path'

const SCRIPT = fileURLToPath(new URL('audit-push.mjs', import.meta.url))
const NO_COMMIT = '0'.repeat(40)
// Git sets GIT_DIR and similar when the tests run inside a hook; they would point at the real repository.
const BASE_ENV = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')))

function report(...severities) {
	return JSON.stringify({
		advisories: Object.fromEntries(severities.map((severity, index) => [index, {
			severity, module_name: 'tar', patched_versions: '>=8.0.0', title: 'Bad', url: 'https://example.com'
		}]))
	})
}

describe('audit-push', () => {
	let root, repository

	function git(...arguments_) {
		const identity = ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'core.hooksPath=/dev/null']
		const result = spawnSync('git', [...identity, ...arguments_], { cwd: repository, encoding: 'utf8', env: BASE_ENV })
		if (result.status !== 0) throw new Error(result.stderr)
		return result.stdout.trim()
	}

	function commit(file, content) {
		writeFileSync(path.join(repository, file), content)
		git('add', file)
		git('commit', '-m', `Change ${file}`)
		return git('rev-parse', 'HEAD')
	}

	// Stands in for pnpm: the lockfile's own text is the report it prints.
	function push(localCommit) {
		const result = spawnSync(process.execPath, [SCRIPT, 'origin'], {
			cwd: repository,
			encoding: 'utf8',
			env: { ...BASE_ENV, PATH: `${path.join(root, 'bin')}${path.delimiter}${process.env.PATH}` },
			input: `refs/heads/topic ${localCommit} refs/heads/topic ${NO_COMMIT}\n`
		})
		return { status: result.status, output: result.stderr }
	}

	beforeEach(() => {
		root = mkdtempSync(path.join(tmpdir(), 'audit-push-test-'))
		repository = path.join(root, 'repository')
		mkdirSync(repository)
		mkdirSync(path.join(root, 'bin'))
		const pnpm = path.join(root, 'bin', 'pnpm')
		writeFileSync(pnpm, '#!/bin/sh\ncat pnpm-lock.yaml\nexit 1\n')
		chmodSync(pnpm, 0o755)
		git('init')
		// Already on the remote, and vulnerable: only newly pushed changes count.
		git('update-ref', 'refs/remotes/origin/master', commit('pnpm-lock.yaml', report('critical', 'high')))
	})

	afterEach(() => rmSync(root, { recursive: true, force: true }))

	it('does not audit a push that leaves the lockfile alone', () => {
		expect(push(commit('README.md', 'Hello'))).toEqual({ status: 0, output: '' })
	})

	it('does not audit a deleted branch', () => {
		expect(push(NO_COMMIT)).toEqual({ status: 0, output: '' })
	})

	it.each(['high', 'critical'])('blocks a %s vulnerability', severity => {
		const result = push(commit('pnpm-lock.yaml', report(severity)))
		expect(result.status).toBe(1)
		expect(result.output).toContain(`${severity}  tar (fixed in >=8.0.0)`)
	})

	it('allows low and moderate vulnerabilities', () => {
		const result = push(commit('pnpm-lock.yaml', report('low', 'moderate')))
		expect(result.status).toBe(0)
	})

	it('audits the pushed commit, not the working tree', () => {
		const pushed = commit('pnpm-lock.yaml', report('high'))
		writeFileSync(path.join(repository, 'pnpm-lock.yaml'), report())
		expect(push(pushed).status).toBe(1)
	})

	it('blocks and says so when the audit could not run', () => {
		const result = push(commit('pnpm-lock.yaml', '{"error":{"message":"registry unreachable"}}'))
		expect(result.status).toBe(1)
		expect(result.output).toContain('the audit did NOT run: registry unreachable')
	})
})
