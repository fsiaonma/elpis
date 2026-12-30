const assert = require('node:assert/strict');
const fs = require('node:fs');
const { summarize } = require('./report');

async function main(args) {
	if (!args.length) return summarize([]);
	const [mode, file] = args;
	const live = mode === '--collect-deepseek';
	if (mode === '--check' ? args.length !== 1 : (!live && mode !== '--replay') || args.length !== 2 || !file) {
		throw new Error('Expected --check, --replay <file> or --collect-deepseek <new-file>');
	}
	if (live) assert.ok(process.env.DEEPSEEK_API_KEY && !fs.existsSync(file), 'Requires authorization, key and new output path');
	const { workspace, preflight } = require('./verify');
	const { deepseek, collect, replay } = require('./collect');
	const { baselines } = require('../../sdd/part5-ai-engineering/release/v3-15-controls.json');
	return workspace(async verify => {
		const { contexts, checks, image } = await preflight(verify);
		assert.deepEqual(checks.filter(c => c.name === 'start').map(c => c.promptHash), baselines.map(p => p.promptHash));
		if (mode === '--check') return { ...summarize([]), image, checks };
		if (live) {
			const fd = fs.openSync(file, 'wx', 0o600);
			try {
				await collect(contexts, baselines, deepseek, row => {
					fs.writeSync(fd, JSON.stringify(row) + '\n');
					fs.fsyncSync(fd);
					console.error(row.id, row.outcome);
				});
			} finally { fs.closeSync(fd); }
		}
		const records = fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
		const rows = await replay(records, contexts, verify);
		const result = summarize(rows);
		if (!result.complete) process.exitCode = 2;
		return { ...result, rows };
	});
}

main(process.argv.slice(2)).then(result => console.log(JSON.stringify(result, null, 2)))
	.catch(error => { console.error(error.stack); process.exitCode = 1; });
