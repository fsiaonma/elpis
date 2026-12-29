// 本地统计只读 JSON。受试代码始终由 scripts/study 的容器重放。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const { summarize } = require('../../scripts/study/report');
const frozen = require('../part5-elpis-3/v3-15-results.json');
const { baselines } = require('../part5-elpis-3/v3-15-controls.json');
const digest = s => createHash('sha256').update(s).digest('hex');
const baseline = r => baselines.find(b => b.task === r.task && b.group === r.group);

function historical(replay) {
	const source = fs.readFileSync(__dirname + '/../part5-elpis-3/v3-15-deliveries.jsonl', 'utf8');
	assert.equal(digest(source), frozen.sha256);
	const deliveries = source.trim().split('\n').map(line => JSON.parse(line));
	assert.equal(deliveries.length, frozen.rows.length);
	if (replay) assert.equal(replay.length, deliveries.length);
	const rows = deliveries.map(({ raw, ...row }, i) => {
		const verdict = frozen.rows[i];
		assert.equal(row.id, verdict.id);
		assert.equal(row.responseHash, digest(raw));
		assert.equal(row.promptHash, baseline(row).promptHash);
		if (replay) {
			const now = replay[i];
			for (const k of ['id', 'promptHash', 'responseHash']) assert.equal(now[k], row[k]);
			assert.equal(now.outcome, verdict.outcome);
			assert.deepEqual(now.failed, verdict.failed);
			if (now.outcome === 'graded') assert.equal(now.receipt.cleanup, 'confirmed');
		}
		return { ...row, outcome: verdict.outcome, failed: verdict.failed, verifyMs: verdict.verifyMs };
	});
	const original = summarize(rows);
	assert.deepEqual(original.byModel, frozen.byModel);
	assert.deepEqual(original.gain, frozen.gain);
	return rows;
}

function review(rows) {
	const report = summarize(rows);
	report.measured = false;
	if (!report.complete) return report;
	const missing = v => v === null || v === undefined;
	for (const r of rows) {
		assert.ok(missing(r.claimed) || typeof r.claimed === 'boolean');
		assert.ok(missing(r.maintenanceMs) || (Number.isSafeInteger(r.maintenanceMs) && r.maintenanceMs >= 0));
	}
	report.measured = rows.every(r => !missing(r.claimed) && !missing(r.maintenanceMs));
	report.passed = 0;
	report.access = 0;
	report.invalid = 0;
	for (const [model, groups] of Object.entries(report.byModel)) {
		for (const [group, stats] of Object.entries(groups)) {
			const batch = rows.filter(r => r.model === model && r.group === group);
			stats.invalid = batch.filter(r => r.outcome === 'invalid').length;
			stats.tools = batch.reduce((n, r) => n + r.tools, 0);
			stats.declarationBytes = baselines.filter(b => b.group === group).reduce((n, b) => n + b.declarationBytes, 0);
			stats.falseSuccess = batch.some(r => missing(r.claimed)) ? null :
				batch.filter(r => r.claimed && (r.failed.length || r.interventionMs)).length;
			stats.maintenanceMs = batch.some(r => missing(r.maintenanceMs)) ? null :
				batch.reduce((n, r) => n + r.maintenanceMs, 0);
			stats.msPerPassIncludingMaintenance = stats.perPass && stats.maintenanceMs !== null ?
				stats.perPass.ms + stats.maintenanceMs / stats.passed : null;
			report.passed += stats.passed;
			report.access += stats.access;
			report.invalid += stats.invalid;
		}
	}
	return report;
}

module.exports = { review, historical };
if (require.main === module) {
	const [file] = process.argv.slice(2);
	const rerun = file && JSON.parse(fs.readFileSync(file, 'utf8'));
	if (file) assert.ok(rerun.complete && Array.isArray(rerun.rows));
	console.log(JSON.stringify({ comparedReplay: !!file, ...review(historical(rerun?.rows)) }, null, 2));
}
