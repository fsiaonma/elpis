const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

describe('V3-07 实验的独立判据', () => {
	let check;
	before(() => { check = require('../../scripts/field/checks'); });

	it('V3-19 一次业务对照期间复用同一回环监听，结束时释放', async () => {
		const { httpServer } = require('../../scripts/field/resume');
		const app = await httpServer((key, caller) => ({ key, caller }));
		const server = app.getHttpServer();
		try {
			const address = server.address();
			assert.equal(address?.address, '127.0.0.1');
			const http = require('supertest')(server);
			for (const who of ['guest', 'member']) {
				const req = http.get('/summary/demo');
				if (who === 'member') req.set('Cookie', 'session=valid');
				const res = await req.timeout(1500);
				assert.deepEqual(res.body, { key: 'demo', caller: who });
				assert.deepEqual(server.address(), address);
			}
		} finally { await app.close(); }
		assert.equal(server.listening, false);
	});

	it('同时检查两个入口和页面，拒绝后零读取', () => {
		const value = { key: 'demo', modelKey: 'local', name: 'Demo', desc: 'Public' };
		const good = { http: value, rendered: JSON.stringify(value), skill: value };
		check.summary(good, false);
		assert.throws(() => check.summary({ ...good, skill: { ...value, menu: [] } }, false));
		assert.throws(() => check.summary({ ...good, rendered: good.rendered + 'private' }, false));
		assert.throws(() => check.summary(good, true));
		check.denied({ status: 403, success: false, reads: 0 });
		assert.throws(() => check.denied({ status: 403, success: false, reads: 1 }));
		assert.throws(() => check.denied({ status: 403, success: true, reads: 0 }));
	});

	it('回答一致时仍能区分未调用、执行失败、字段错误与正确结果', () => {
		const failure = { called: true, success: false, answer: '完成' };
		const fixed = { ...failure, success: true, result: {
			name: 'Sample', degree: 'BS', companies: ['Example'], skills: ['TS'], evidence: ['Example work']
		} };
		check.brief(failure, fixed);
		assert.throws(() => check.brief({ ...failure, called: false }, fixed));
		assert.throws(() => check.brief(failure, failure));
		assert.throws(() => check.brief(failure, { ...fixed, result: { ...fixed.result, extra: true } }));
	});

	it('漏合并与误合并分别检查，核实首次出现时间和独立标识', () => {
		const one = [{ firstSeenAt: '2026-12-14T12:00:00.000Z' }];
		const two = [{ id: 'a', version: '2.1.1' }, { id: 'b', version: '2.1.2' }];
		assert.deepEqual(check.ranking(one, two), { variants: true, patches: true });
		assert.deepEqual(check.ranking(one, [two[1], two[0]]), { variants: true, patches: true });
		assert.equal(check.ranking(one, [two[0], { ...two[0], id: 'b' }]).patches, false);
		assert.deepEqual(check.ranking([...one, ...one], two.slice(1)), { variants: false, patches: false });
		assert.deepEqual(check.ranking([{}], [two[0], two[0]]), { variants: false, patches: false });
	});

	it('缺少项目或对照组不能算完成，工程通过也不产生开发者选择或模型收益', () => {
		const groups = ['nest-vue', '2.2', 'core', 'harness'];
		const rows = groups.flatMap(group => ['resume', 'radar'].map(project => ({ group, project, pass: true })));
		assert.equal(check.verdict(rows.slice(1)).engineering, 'incomplete');
		assert.equal(check.verdict([...rows.slice(1), rows[1]]).engineering, 'incomplete');
		assert.equal(check.verdict([...rows.slice(1), { ...rows[0], pass: false }]).engineering, 'incomplete');
		assert.deepEqual(check.verdict(rows), { engineering: 'passed', developerChoice: null, modelGain: null });
	});

	it('没有指定样本时不扫描同级仓库或运行安装', () => {
		const file = path.resolve(__dirname, '../../scripts/field/index.js');
		const run = spawnSync(process.execPath, [file], { encoding: 'utf8', timeout: 3000 });
		assert.equal(run.status, 2);
		assert.match(run.stderr, /verify:v3-07/);
	});
});

describe('DX-26 首批试用的独立复核（仅合成记录）', () => {
	const start = '2025-01-01T00:00:00Z';
	const asOf = '2025-01-16T00:00:00Z';
	const sample = id => ({
		id, state: 'trial', consent: true, independent: true, started: start, evidence: 'review-1',
		help: false, summary: true, example: true, app: true, adopted: true,
		seconds: { first: 28, install: 12, network: 5, result: 19, app: 180, adoption: 780 },
		retries: 0, interruption: 'none', follow: null,
	});
	const batch = () => [1, 2, 3, 4, 5].map(sample);
	let assess;
	before(() => { assess = require('../../sdd/part5-ai-engineering/dx/trial.cjs'); });

	it('空集和拒绝不产生采用，协助、中断和不足两周单列', () => {
		assert.equal(assess([], asOf).targets, null);
		const rows = batch();
		rows[0].help = true;
		rows[1].interruption = 'stopped';
		rows[1].example = rows[1].adopted = false;
		rows[2].follow = { at: '2025-01-14T23:59:59Z', choice: 'continued', reason: 'early' };
		const r = assess([...rows, { id: 6, state: 'declined' }, { id: 7, state: 'unknown' }], asOf);
		assert.deepEqual([r.declined, r.unknown, r.assisted, r.example, r.adopted, r.early, r.reviewed], [1, 1, 1, 3, 3, 1, 0]);
		assert.equal(r.targets, false);
		assert.equal(r.followups, 0);
	});

	it('按入组时间保留首五人，选择需复核，指标与实际选择分列', () => {
		const rows = batch();
		for (const [i, choice] of ['continued', 'abandoned', 'undecided', 'unknown', 'continued'].entries()) {
			rows[i].follow = { at: '2025-01-15T00:00:00Z', choice, reason: 'synthetic' };
		}
		Object.assign(rows[0].follow, { alternative: 'other', task: 'next', reviewedEvidence: 'r1' });
		rows[4].example = false;
		rows[4].seconds.app = 301;
		const r = assess([{ ...sample(6), started: asOf }, ...rows], asOf);
		assert.deepEqual([r.cohort, r.example, r.appInTime, r.targets, r.followups, r.reviewed], [5, 4, 4, true, 5, 1]);
		assert.deepEqual(r.choices, { continued: 2, abandoned: 1, undecided: 1, unknown: 1 });
	});

	it('拒绝重复、未授权、无证、未来、负耗时与无理由的选型', () => {
		for (const patch of [{ consent: false }, { independent: false }, { evidence: '' }, { started: '2035-01-01T00:00:00Z' },
			{ seconds: { ...sample(1).seconds, network: -1 } }, { follow: { at: asOf, choice: 'abandoned' } }]) {
			assert.throws(() => assess([{ ...sample(1), ...patch }], asOf));
		}
		assert.throws(() => assess([sample(1), sample(1)], asOf));
	});
});
