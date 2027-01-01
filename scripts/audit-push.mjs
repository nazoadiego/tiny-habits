/* Run by .githooks/pre-push. Git passes the remote's name as the argument, and one
   "<local ref> <local commit> <remote ref> <remote commit>" line per pushed ref on stdin. */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'

const LOCKFILE = 'pnpm-lock.yaml'
// pnpm-workspace.yaml holds the overrides and any ignored advisories.
const AUDITED_FILES = ['package.json', LOCKFILE, 'pnpm-workspace.yaml']
const BLOCKING_SEVERITIES = new Set(['high', 'critical'])
const AUDIT_TIMEOUT_MS = 30_000
const DELETED_REF = /^0+$/

function git(...arguments_) {
	const result = spawnSync('git', arguments_, { encoding: 'utf8', maxBuffer: Infinity })
	if (result.status !== 0) throw new Error(`git ${arguments_.join(' ')} failed: ${result.stderr}`)
	return result.stdout
}

function hasFile(commit, file) {
	return git('ls-tree', '--name-only', commit, '--', file) !== ''
}

function changesLockfile(commit, remote) {
	const newCommits = git('rev-list', commit, '--not', `--remotes=${remote}`, '--', LOCKFILE)
	return newCommits !== '' && hasFile(commit, LOCKFILE)
}

// Audits the files as committed, which can differ from the working tree.
function audit(commit) {
	const directory = mkdtempSync(path.join(tmpdir(), 'audit-push-'))
	try {
		for (const file of AUDITED_FILES) {
			if (hasFile(commit, file)) writeFileSync(path.join(directory, file), git('show', `${commit}:${file}`))
		}
		const result = spawnSync('pnpm', ['audit', '--audit-level', 'high', '--json'], {
			cwd: directory,
			encoding: 'utf8',
			maxBuffer: Infinity,
			// Without this, pnpm takes over a minute to report an unreachable registry.
			env: { ...process.env, pnpm_config_fetch_retries: '0' },
			timeout: AUDIT_TIMEOUT_MS
		})
		if (result.error) throw result.error
		return parseReport(result)
	}
	finally {
		rmSync(directory, { recursive: true, force: true })
	}
}

// pnpm exits with 1 both for vulnerabilities and for a failed audit, so only the report tells them apart.
function parseReport({ stdout, stderr }) {
	let report
	try {
		report = JSON.parse(stdout)
	}
	catch {
		throw new Error(stderr.trim() || stdout.trim() || 'pnpm audit printed no report')
	}
	if (!report.advisories) throw new Error(report.error?.message ?? 'pnpm audit printed an unknown report')
	return Object.values(report.advisories).filter(({ severity }) => BLOCKING_SEVERITIES.has(severity))
}

function auditPush(remote, pushLines) {
	const commits = new Set(pushLines.split('\n').filter(Boolean).map(line => line.split(' ', 2)[1]))
	for (const commit of commits) {
		if (DELETED_REF.test(commit) || !changesLockfile(commit, remote)) continue

		console.error(`pre-push: ${LOCKFILE} changed, running pnpm audit...`)
		const advisories = audit(commit)
		if (advisories.length === 0) {
			console.error('pre-push: no high or critical vulnerabilities.')
			continue
		}
		console.error(`pre-push: push blocked, ${advisories.length} high or critical vulnerabilities:`)
		for (const { severity, module_name: name, patched_versions: patched, title, url } of advisories) {
			const fix = patched ? `fixed in ${patched}` : 'no fix yet'
			console.error(`  ${severity}  ${name} (${fix}): ${title}\n    ${url}`)
		}
		console.error('Update these packages and commit the lockfile. To accept one, run `pnpm audit --ignore <GHSA id>` and commit pnpm-workspace.yaml.')
		return false
	}
	return true
}

try {
	if (!auditPush(process.argv[2], readFileSync(0, 'utf8'))) process.exitCode = 1
}
catch (error) {
	console.error(`pre-push: push blocked because the audit did NOT run: ${error.message}`)
	console.error('Try again, or push without the audit with `git push --no-verify`.')
	process.exitCode = 1
}
