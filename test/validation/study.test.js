const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

describe('V3-15 独立交付与对照', () => {
	const dir = path.resolve(__dirname, '../../scripts/study');
	let schedule, summarize, grade, prompt, parse, controls;
	before(() => {
		({ schedule, summarize } = require(dir + '/report'));
		({ grade, controls } = require(dir + '/judge'));
		({ prompt, parse } = require(dir + '/tasks'));
	});
	function sample() {
		return schedule().map(slot => ({ ...slot, model: slot.requested, outcome: 'graded',
			requestMs: 120, verifyMs: 30, input: 55, output: 20, interventionMs: 0,
			failed: [], retries: 0, tools: 0, promptHash: slot.task.repeat(64).toLowerCase() }));
	}

	it('四组、三任务、两档各两轮，提示相同，轮换顺序，缺项与重复不得比较', () => {
		const rows = sample();
		assert.equal(new Set(rows.map(r => r.id)).size, 48);
		assert.equal(new Set(rows.map(r => r.requested)).size, 2);
		assert.notEqual(rows[0].group, rows[24].group);
		assert.notEqual(rows[0].requested, rows[24].requested);
		assert.equal(summarize(rows).complete, true);
		for (const changed of [[], rows.slice(1), [...rows, rows[0]], [...rows.slice(1), rows[1]]]) {
			assert.equal(summarize(changed).gain, null);
		}
		for (const change of [{ model: 'other' }, { promptHash: 'f'.repeat(64) }, { requestMs: 90001 },
			{ output: 2049 }, { outcome: 'unavailable' }, { outcome: 'timeout', failed: ['timeout'] }, { retries: 1 }, { tools: 1 }, { failed: undefined }]) {
			assert.equal(summarize([{ ...rows[0], ...change }, ...rows.slice(1)]).complete, false);
		}
	});

	it('失败和人工接管计入成本，分母为零与未知用量不填零，按档比较后做差', () => {
		const rows = sample();
		const [first, second] = [...new Set(rows.map(r => r.requested))];
		const matches = (model, group) => rows.filter(r => r.requested === model && r.group === group);
		const core = matches(first, 'core');
		core[0].failed = ['access', 'regression'];
		core[1].interventionMs = 45;
		for (const r of matches(second, 'nest-vue')) r.failed = ['syntax'];
		matches(second, 'harness')[0].input = null;
		const { byModel, gain, developerChoice } = summarize(rows);
		const group = byModel[first].core;
		assert.deepEqual([group.passed, group.access, group.regression, group.interventions], [4, 1, 1, 1]);
		assert.equal(group.perPass.tokens, 450 / 4);
		assert.equal(group.perPass.ms, (900 + 45) / 4);
		assert.equal(byModel[second]['nest-vue'].perPass, null);
		assert.equal(byModel[second].harness.perPass.tokens, null);
		assert.equal(gain.delta.harness, 1);
		assert.ok(Math.abs(gain.delta.overCore + 2 / 6) < 1e-9);
		assert.equal(developerChoice, null);
	});

	it('格式错误、漏交、伪造评分与超长输入不执行，模型输入隔离业务答案', () => {
		for (const task of ['A', 'B', 'C']) {
			for (const group of ['nest-vue', '2.2', 'core', 'harness']) {
				const body = prompt(task, group, {});
				assert.ok(Buffer.byteLength(body) <= 12000);
				assert.doesNotMatch(body, /API_KEY|process\.env|judge\.js|Example work|Sample|demo|\.git\//);
				assert.throws(() => prompt(task, group, { many: '测'.repeat(6000) }));
			}
			for (const raw of ['oops', '{}', '{"passed":true}', '{"code":false}', 'x'.repeat(33000)]) {
				assert.throws(() => parse(task, raw));
			}
			assert.deepEqual(parse(task, JSON.stringify(controls[task])), controls[task]);
		}
	});

	it('业务断言独立于回答，拒绝后读取、误报、错误对象、漏合并和误合并可单独判失败', () => {
		const a = grade('A', { reads: 1 });
		assert.ok(a.includes('access') && a.includes('regression'));
		const b = grade('B', { project: { called: false, answer: '完成' }, pending: { success: true },
			ready: { success: true, result: { name: 'wrong' } } });
		assert.ok(b.includes('dispatch') && b.includes('pending') && b.includes('brief'));
		const one = [{ firstSeenAt: '2026-12-14T12:00:00.000Z' }];
		const two = [{ id: 'a', version: '2.1.1' }, { id: 'b', version: '2.1.2' }];
		const miss = grade('C', { variants: [...one, ...one], patches: two });
		const merge = grade('C', { variants: one, patches: two.slice(1) });
		assert.ok(miss.includes('variants') && !miss.includes('patches'));
		assert.ok(!merge.includes('variants') && merge.includes('patches') && merge.includes('handoff'));
	});

	it('默认仅显示方案，凭据存在也不启动容器、安装或付费调用', () => {
		const result = spawnSync(process.execPath, [dir], {
			encoding: 'utf8', timeout: 3000, env: { PATH: '', DEEPSEEK_API_KEY: 'do-not-use' }
		});
		assert.equal(result.status, 0);
		assert.doesNotMatch(result.stdout + result.stderr, /do-not-use/);
		const info = JSON.parse(result.stdout);
		assert.equal(info.planned, 48);
		assert.equal(info.started, 0);
		assert.equal(info.gain, null);
	});
});

describe('V3-15 受限采集与独立复核', () => {
	const { schedule } = require('../../scripts/study/report');
	const { hash } = require('../../scripts/study/verify');
	const contexts = Object.fromEntries(schedule().map(s => [s.task + s.group, 'synthetic ' + s.task + s.group]));
	const pins = Object.entries(contexts).map(([k, body]) => ({ task: k[0], group: k.slice(1), promptHash: hash(body) }));
	const answer = model => ({ model, choices: [{ finish_reason: 'stop', message: { content: '{}', reasoning_content: 'sensitive' } }],
		usage: { prompt_tokens: 10, completion_tokens: 4 } });
	let collect, replay;
	before(() => { ({ collect, replay } = require('../../scripts/study/collect')); });

	it('未冻结或改变的输入在首个请求前阻断，服务失败只留匿名记录且不重试', async () => {
		let calls = 0;
		const send = async body => {
			calls++;
			if (calls === 2) throw Error('sensitive');
			return answer(body.model);
		};
		const rows = [];
		const save = r => rows.push(r);
		await assert.rejects(collect(contexts, pins.slice(1), send, save));
		await assert.rejects(collect({ ...contexts, Charness: 'different' }, pins, send, save));
		assert.equal(calls, 0);
		await collect(contexts, pins, send, save);
		assert.equal(calls, 2);
		assert.equal(rows[1].outcome, 'unavailable');
		assert.doesNotMatch(JSON.stringify(rows), /sensitive|synthetic/);
	});

	it('每个请求独立，固定预算，拒绝修改记录或覆盖判定，空交付不能凭自报过关', async () => {
		const rows = [];
		await collect(contexts, pins, async body => {
			assert.equal(body.messages.length, 1);
			assert.equal(body.max_tokens, 2048);
			assert.equal(body.temperature, 0.2);
			assert.equal(body.thinking.type, 'disabled');
			assert.equal(body.tools, undefined);
			return answer(body.model);
		}, row => rows.push(row));
		assert.equal(rows.length, 48);
		const never = () => assert.fail('invalid patch executed');
		const replayed = await replay(rows, contexts, never);
		assert.equal(replayed.length, 48);
		assert.ok(replayed.every(r => r.failed.includes('invalid')));
		assert.equal(replayed[0].input, 10);
		for (const patch of [{ raw: 'edited' }, { id: rows[1].id }, { promptHash: 'wrong' }, { failed: [] }]) {
			await assert.rejects(replay([{ ...rows[0], ...patch }], contexts, never));
		}
	});
});

describe('DX-27 模型对照与成本', () => {
	let review, historical;
	before(() => { ({ review, historical } = require('../../sdd/part5-ai-engineering/dx/comparison.cjs')); });

	it('按历史判据重算八组，不能将未询问的成功声明与维护成本记为零', () => {
		const rows = historical(require('../../sdd/part5-ai-engineering/dx/replay.json').rows);
		const result = review(rows);
		assert.equal(result.passed, 16);
		assert.equal(result.access, 4);
		assert.equal(result.invalid, 3);
		assert.equal(result.gain.delta.overCore, -2 / 6);
		assert.equal(result.byModel['deepseek-flash'].harness.maintenanceMs, null);
		assert.equal(result.byModel['deepseek-flash'].harness.falseSuccess, null);
		assert.equal(result.byModel['deepseek-flash'].harness.tools, 0);
		assert.equal(result.byModel['deepseek-flash'].harness.declarationBytes, 604);
		assert.equal(result.measured, false);
		assert.equal(review(rows.slice(1)).gain, null);
		assert.throws(() => historical(rows.map((r, i) => i ? r : { ...r, failed: [] })));
	});

	it('仅统计明确报成的误报，保留无效项、失败成本、零合格与缺失值', () => {
		const rows = historical().map(r => ({ ...r, claimed: true, maintenanceMs: 5 }));
		let result = review(rows);
		const ordinary = result.byModel['deepseek-flash']['nest-vue'];
		assert.equal(ordinary.falseSuccess, 6);
		assert.equal(ordinary.perPass, null);
		assert.equal(ordinary.maintenanceMs, 30);
		assert.equal(result.measured, true);
		rows[0].claimed = false;
		rows[1].maintenanceMs = null;
		result = review(rows);
		assert.equal(result.byModel['deepseek-flash']['nest-vue'].falseSuccess, 5);
		assert.equal(result.measured, false);
		assert.equal(result.byModel['deepseek-flash']['2.2'].maintenanceMs, null);
		assert.throws(() => review([{ ...rows[0], maintenanceMs: -1 }, ...rows.slice(1)]));
	});
});
