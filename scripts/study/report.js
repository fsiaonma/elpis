const { groups } = require('../field/checks');
const models = ['deepseek-flash', 'deepseek-v4-pro'];
const tasks = ['A', 'B', 'C'];

function schedule() {
	const slots = [];
	for (const round of [1, 2]) {
		for (const [i, task] of tasks.entries()) {
			for (const requested of round === 1 ? models : [...models].reverse()) {
				for (let n = 0; n < groups.length; n++) {
					const group = groups[(i + round - 1 + n) % groups.length];
					slots.push({ id: [round, requested, task, group].join('/'), round, requested, task, group });
				}
			}
		}
	}
	return slots;
}

const count = n => Number.isSafeInteger(n) && n >= 0;
function comparable(slots, rows) {
	const hashes = new Map();
	return slots.length === rows.length && slots.every((slot, i) => {
		const row = rows[i];
		if (!row || Object.keys(slot).some(key => slot[key] !== row[key])) return false;
		const key = row.task + row.group;
		if (!hashes.has(key)) hashes.set(key, row.promptHash);
		return row.model === slot.requested && /^[a-f0-9]{64}$/.test(row.promptHash) && hashes.get(key) === row.promptHash &&
			['graded', 'invalid'].includes(row.outcome) && Array.isArray(row.failed) &&
			(row.outcome === 'graded' || row.failed.length > 0) && row.retries === 0 && row.tools === 0 &&
			[row.requestMs, row.verifyMs, row.interventionMs].every(count) && row.requestMs <= 90000 &&
			(row.input === null || count(row.input)) && (row.output === null || (count(row.output) && row.output <= 2048));
	});
}

function results(rows) {
	const successes = rows.filter(r => !r.failed.length && !r.interventionMs && r.outcome === 'graded');
	const passed = successes.length;
	const total = key => rows.some(r => r[key] === null) ? null : rows.reduce((sum, r) => sum + r[key], 0);
	const input = total('input'), output = total('output');
	const tokens = [input, output].includes(null) ? null : input + output;
	const requestMs = total('requestMs'), verifyMs = total('verifyMs'), interventionMs = total('interventionMs');
	return {
		passed, attempts: rows.length, byTask: Object.fromEntries(tasks.map(t => [t, successes.filter(r => r.task === t).length])),
		access: rows.filter(r => r.failed.includes('access')).length,
		regression: rows.filter(r => r.failed.includes('regression')).length,
		interventions: rows.filter(r => r.interventionMs).length, input, output, requestMs, verifyMs, interventionMs,
		perPass: passed ? { tokens: tokens === null ? null : tokens / passed, ms: (requestMs + verifyMs + interventionMs) / passed } : null
	};
}

function summarize(rows) {
	const slots = schedule();
	const report = { planned: slots.length, started: rows.length, complete: comparable(slots, rows), gain: null, developerChoice: null };
	if (!report.complete) return report;
	const byModel = {}, gain = {};
	for (const model of models) {
		const data = {};
		for (const group of groups) data[group] = results(rows.filter(r => r.requested === model && r.group === group));
		byModel[model] = data;
		const diff = (group, ref = 'nest-vue') => (data[group].passed - data[ref].passed) / data[group].attempts;
		gain[model] = { legacy: diff('2.2'), core: diff('core'), harness: diff('harness'), overCore: diff('harness', 'core') };
	}
	const [first, second] = models;
	gain.delta = Object.fromEntries(Object.keys(gain[first]).map(key => [key, gain[second][key] - gain[first][key]]));
	return { ...report, byModel, gain };
}

module.exports = { schedule, summarize };
