// 只汇总经许可、已匿名复核的行。身份、独立性和材料真实性须由审核者另查。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fortnight = 14 * 86400000;
const nonempty = v => typeof v === 'string' && !!v.trim();
function time(value) {
	assert.ok(typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value));
	const ms = Date.parse(value);
	assert.ok(Number.isFinite(ms) && new Date(ms).toISOString() === value.replace('Z', '.000Z'));
	return ms;
}

function assess(rows, asOf) {
	const end = time(asOf);
	assert.ok(Array.isArray(rows) && end <= Date.now());
	const ids = new Set();
	const trials = [];
	const out = {
		declined: 0, unknown: 0, started: 0, cohort: 0, assisted: 0, example: 0, adopted: 0,
		firstInTime: 0, resultInTime: 0, appInTime: 0, adoptionInTime: 0,
		early: 0, followups: 0, reviewed: 0, targets: null,
		choices: { continued: 0, abandoned: 0, undecided: 0, unknown: 0 }
	};
	for (const r of rows) {
		assert.ok(Number.isSafeInteger(r.id) && r.id > 0 && !ids.has(r.id));
		ids.add(r.id);
		if (r.state === 'declined' || r.state === 'unknown') {
			assert.equal(Object.keys(r).length, 2);
			out[r.state]++;
			continue;
		}
		assert.ok(r.state === 'trial' && r.independent === true && r.consent === true && nonempty(r.evidence));
		assert.ok(time(r.started) <= end && nonempty(r.interruption) && Number.isInteger(r.retries) && r.retries >= 0);
		for (const key of ['help', 'summary', 'example', 'app', 'adopted']) assert.equal(typeof r[key], 'boolean');
		for (const k of ['first', 'install', 'network', 'result', 'app', 'adoption']) {
			const seconds = r.seconds[k];
			assert.ok(seconds === null || (Number.isFinite(seconds) && seconds >= 0));
		}
		const f = r.follow;
		if (f !== null) {
			assert.ok(time(f.at) >= time(r.started) && time(f.at) <= end);
			assert.ok(Object.hasOwn(out.choices, f.choice) && nonempty(f.reason));
		}
		trials.push(r);
	}
	out.started = trials.length;
	for (const r of trials.sort((a, b) => time(a.started) - time(b.started) || a.id - b.id).slice(0, 5)) {
		out.cohort++;
		if (r.help) out.assisted++;
		else {
			if (r.example) out.example++;
			if (r.adopted) out.adopted++;
			const within = (k, limit) => r.seconds[k] !== null && r.seconds[k] <= limit;
			if (r.summary && within('first', 30)) out.firstInTime++;
			if (r.example && within('result', 60)) out.resultInTime++;
			if (r.app && within('app', 300)) out.appInTime++;
			if (r.adopted && within('adoption', 900)) out.adoptionInTime++;
		}
		const f = r.follow;
		if (!f) continue;
		if (time(f.at) - time(r.started) < fortnight) {
			out.early++;
			continue;
		}
		out.followups++;
		out.choices[f.choice]++;
		if (f.choice === 'continued' && [f.task, f.alternative, f.reviewedEvidence].every(nonempty)) out.reviewed++;
	}
	if (out.cohort === 5) out.targets = out.example >= 4 && out.adopted >= 3;
	return out;
}

module.exports = assess;
if (require.main === module) {
	try {
		const { rows, asOf } = JSON.parse(fs.readFileSync(0, 'utf8'));
		const result = assess(rows, asOf);
		console.log(JSON.stringify(result, null, 2));
		if (result.followups < 5) process.exitCode = 1;
	} catch {
		console.error('Invalid study record. Check the DX-26 protocol.');
		process.exitCode = 2;
	}
}
