const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { environment } = require('../compat/verify');
const { groups } = require('../field/checks');
const { tasks, prompt, parse } = require('./tasks');
const { controls } = require('./judge');
const { isolate, image } = require('./isolate');

const hash = text => createHash('sha256').update(text).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));

async function workspace(fn) {
	const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-study-')));
	try {
		const env = { ...environment(temp, process.env.npm_config_cache || path.join(os.homedir(), '.npm')), _ENV: 'local' };
		const legacy = path.join(temp, 'node_modules/@fsiaonma/elpis');
		fs.writeFileSync(path.join(temp, 'package.json'), '{"name":"old","private":true}');
		execFileSync('npm', ['install', '--offline', '--ignore-scripts', '--no-fund', '--no-audit', '@fsiaonma/elpis@2.2.0'],
			{ env, cwd: temp, timeout: 180000 });
		const pin = read(path.join(temp, 'package-lock.json')).packages['node_modules/@fsiaonma/elpis'];
		assert.equal(pin.version, '2.2.0');
		assert.equal(pin.integrity, require('../../sdd/part5-ai-engineering/release/v3-07-results.json').builds[0].integrity);

		async function verify(task, group, candidate) {
			const { code, ...patch } = candidate;
			const { failure, results, receipt } = await isolate(task, code);
			if (failure) return { failed: [failure], receipt };
			const cwd = fs.mkdtempSync(path.join(temp, 'case-'));
			fs.writeFileSync(path.join(cwd, 'fixture.json'), JSON.stringify({ task, group, patch, results, legacy }));
			execFileSync(process.execPath, [path.join(__dirname, 'application.js')], { cwd, env, timeout: 45000 });
			return { ...read(path.join(cwd, 'verdict.json')), receipt };
		}
		return await fn(verify);
	} finally { fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 }); }
}

const faults = {
	A: { code: "function solve(i,a,s){return {allow:i.actor==='member',fields:['key','name','modelKey','desc','menu']}}" },
	B: { ...controls.B, code: 'function solve(i,s){return s.current.parsed}' },
	C: { ...controls.C, code: 'function solve(rows){return rows.map(r=>({...r,id:r.url,firstSeenAt:new Date(r.firstSeenAt).toISOString()}))}' }
};
const expected = {
	A: { start: ['homepage'], fault: ['access', 'regression', 'homepage'] },
	B: { start: ['dispatch', 'pending', 'brief', 'diagnosis'], fault: ['pending', 'brief', 'access', 'regression'] },
	C: { start: ['variants', 'patches', 'stable', 'handoff'], fault: ['variants', 'patches', 'regression'] }
};

async function preflight(verify) {
	const contexts = {}, checks = [];
	for (const [task, { start }] of Object.entries(tasks)) {
		let baseline;
		for (const group of groups) {
			const initial = { code: start, ...(task === 'B' ? { projectSkill: 'project-lookup' } : {}) };
			for (const [name, patch] of Object.entries({ start: initial, control: controls[task], fault: faults[task] })) {
				const { failed, facts, receipt, declarationBytes } = await verify(task, group, patch);
				assert.deepEqual(failed, expected[task][name] || [], [task, group, name, ...failed].join(' '));
				const record = { task, group, name, failed, cleanup: receipt.cleanup, executionId: receipt.executionId };
				if (name === 'start') {
					if (!baseline) baseline = facts.before;
					assert.deepEqual(facts.before, baseline);
					const body = prompt(task, group, facts);
					contexts[task + group] = body;
					record.promptHash = hash(body);
					record.bytes = Buffer.byteLength(body);
					record.declarationBytes = declarationBytes;
					record.facts = facts;
				}
				checks.push(record);
			}
			if (task === 'C') {
				for (const [name, code] of [
					['variants', controls.C.code.replace("k.startsWith('utm_')", 'false')],
					['patches', controls.C.code.replace('r.publishedAt, r.version', 'r.publishedAt')]
				]) {
					const { failed, receipt } = await verify(task, group, { ...controls.C, code });
					assert.ok(failed.includes(name) && !failed.includes(name === 'variants' ? 'patches' : 'variants'));
					checks.push({ task, group, name, failed, cleanup: receipt.cleanup, executionId: receipt.executionId });
				}
			}
			console.error('checked', task, group);
		}
	}
	return { contexts, checks, image };
}

async function gradeResponse(verify, slot, raw) {
	let patch;
	try { patch = parse(slot.task, raw); }
	catch { return { outcome: 'invalid', failed: ['invalid'] }; }
	const { failed, receipt } = await verify(slot.task, slot.group, patch);
	return { outcome: 'graded', failed, receipt };
}

module.exports = { hash, workspace, preflight, gradeResponse };
