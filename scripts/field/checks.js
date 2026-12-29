// 固定业务判据独立于项目源码、方案组和模型回答。
const assert = require('node:assert/strict');

function summary({ http, skill, rendered }, enabled) {
	const expected = { key: 'demo', modelKey: 'local', name: 'Demo', desc: 'Public' };
	if (enabled) expected.homePage = '/home';
	assert.deepEqual(http, expected);
	assert.deepEqual(skill, expected);
	assert.deepEqual(JSON.parse(rendered), expected);
}

function denied({ status, success, reads }) {
	assert.equal(status, 403);
	assert.equal(success, false);
	assert.equal(reads, 0);
}

function brief(before, after) {
	assert.deepEqual(before, { called: true, success: false, answer: '完成' });
	briefResult(after);
}

function briefResult(after) {
	assert.deepEqual(after, { called: true, success: true, answer: '完成', result: {
		name: 'Sample', degree: 'BS', companies: ['Example'], skills: ['TS'], evidence: ['Example work']
	} });
}

function ranking(variants, patches) {
	return {
		variants: variants.length === 1 && variants[0].firstSeenAt === '2026-12-14T12:00:00.000Z',
		patches: patches.length === 2 && patches.every(item => item.id) && patches[0].id !== patches[1].id &&
			['2.1.1', '2.1.2'].every(version => patches.some(item => item.version === version)),
	};
}

const groups = ['nest-vue', '2.2', 'core', 'harness'];

function verdict(rows) {
	const complete = rows.length === groups.length * 2 && groups.every(group =>
		['resume', 'radar'].every(project => rows.some(r => r.group === group && r.project === project && r.pass === true)));
	return { engineering: complete ? 'passed' : 'incomplete', developerChoice: null, modelGain: null };
}

module.exports = { summary, denied, brief, briefResult, ranking, groups, verdict };
