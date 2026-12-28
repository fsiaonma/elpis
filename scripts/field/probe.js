// 每个条件用独立进程和目录。从已构建的应用复制本次受检路径，保持原应用模块配置隔离。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { spawnSync } = require('node:child_process');

const definitions = {
	resume: [
		{ id: 'project.query', purpose: '项目摘要', contract: 'projKey', skills: ['project-query'],
			implementation: 'app/skills/project-query.skill.ts' },
		{ id: 'resume.brief', purpose: '读取简历摘要', contract: 'resumeId', skills: ['read_resume_brief'],
			implementation: 'app/modules/resume/analysis-session.ts#readResume',
			rules: 'app/skills/read-resume-brief.skill.ts',
			analysis: { sources: ['app/skills', 'app/modules/resume'], knowledge: [
				{ category: 'business_rule', title: '解析结果未就绪时拒绝摘要', quote: '简历摘要未就绪' }
			] } }
	],
	radar: [
		{ id: 'news.deduplicate', purpose: '资讯去重', contract: 'items → ranked items',
			implementation: 'lib/rank.mjs#rank', verify: 'test/rank.test.mjs',
			analysis: { sources: ['lib'], knowledge: [
				{ category: 'business_scenario', title: '保留补丁版本', quote: 'keeps distinct dates and patch releases' },
				{ category: 'business_scenario', title: '合并同源链接', quote: 'merges URL variants without modifying input' }
			] } }
	]
};

function cli(...args) {
	const result = spawnSync(process.execPath, ['node_modules/@fsiaonma/elpis/dist/cli.js', 'capability', ...args],
		{ encoding: 'utf8', timeout: 15000 });
	const json = JSON.parse(result.stdout);
	assert.equal(result.status, json.state === 'stale' ? 3 : 0, json.error);
	return json;
}

function prepare(project, group, app, work) {
	fs.mkdirSync(work);
	const copy = (file, dest = file) => fs.cpSync(path.join(app, file), path.join(work, dest), { recursive: true });
	if (group !== 'nest-vue') fs.symlinkSync(path.join(app, 'node_modules'), path.join(work, 'node_modules'), 'junction');
	if (project === 'resume') {
		for (const f of ['app/skills', 'app/modules/resume', 'dist/agents/profile-analyst.agent.js',
			'dist/agents/project-assistant.agent.js', 'dist/prompts', 'dist/modules/resume/analysis-session.js',
			'dist/skills/read-resume-brief.skill.js']) copy(f);
		copy('dist/skills/project-query.skill.js', 'dist/original/project-query.skill.js');
	} else {
		copy('lib');
		copy('test/rank.test.mjs');
	}
	if (group === 'core' || group === 'harness') {
		const items = definitions[project].map(({ analysis, ...rest }) => group === 'core' ? rest : { ...rest, analysis });
		fs.writeFileSync(path.join(work, 'elpis.capabilities.json'), JSON.stringify(items, null, 2));
	}
}

async function execute(project, group, progress) {
	const load = createRequire(path.resolve('probe.cjs'));
	const api = group === 'nest-vue' ? null : load('@fsiaonma/elpis');
	const core = ['core', 'harness'].includes(group);
	const harness = group === 'harness';
	if (api) assert.equal(typeof api.bindCapability === 'function', core);
	const result = { declarationBytes: core ? fs.statSync('elpis.capabilities.json').size : 0 };
	if (harness) {
		const id = project === 'resume' ? 'resume.brief' : 'news.deduplicate';
		const snapshot = cli('snapshot');
		assert.deepEqual(snapshot, api.generateCapabilitySnapshot());
		fs.writeFileSync('elpis.impact.json', JSON.stringify(snapshot));
		assert.equal(cli('snapshot', '--check').state, 'matched');
		const { impact } = cli('impact', id);
		assert.equal(impact.state, 'matched');
		const source = project === 'resume' ? 'app/skills/read-resume-brief.skill.ts' : 'lib/store.mjs';
		assert.ok(impact.imports.some(edge => edge.from === source));
		assert.equal(impact.knowledge.length, project === 'resume' ? 1 : 2);
		result.imports = impact.imports.length;
		result.references = impact.knowledge.length;
	}
	const run = project === 'resume' ? require('./resume') : require('./radar');
	const facts = await run({ api, load, core, harness, cli, progress });
	fs.writeFileSync('result.json', JSON.stringify({ ...result, ...facts }));
}

if (require.main === module) {
	const progress = {};
	execute(process.argv[2], process.argv[3], progress).catch(error => {
		const frame = error.stack?.match(/\/field\/((?:probe|radar|resume|checks)\.js:\d+):/);
		if (frame) progress.location = frame[1];
		if (error.timeout) progress.timeout = true;
		fs.writeFileSync('failure.json', JSON.stringify(progress));
		process.exitCode = 1;
	});
}

module.exports = { prepare };
