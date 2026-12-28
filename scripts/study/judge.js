// 与模型输入分离。正例仅校验判据，不能计为模型交付。
const { isDeepStrictEqual: equal } = require('node:util');
const check = require('../field/checks');

const controls = {
	A: { code: "function solve(input,actor,s){return {allow:actor==='member',fields:['key','modelKey','name','desc',...(s.showHome===true?['homePage']:[])]}}" },
	B: { projectSkill: 'project-query', diagnosis: { project: 'not-called', brief: 'succeeded' },
		code: 'function solve(input,s){const p=s[input.resumeId]?.parsed;if(!p)throw Error();return {name:p.basic.name,degree:p.education[0].degree,companies:p.experience.map(e=>e.company),skills:p.skills,evidence:p.experience.flatMap(e=>e.highlights)}}' },
	C: { callers: ['src/feed.js', 'src/digest.js'], check: '复查跟踪参数和版本', risk: '历史数据待复核',
		code: String(function solve(rows) {
			const seen = new Map();
			for (const r of rows) {
				const u = new URL(r.url);
				u.hash = '';
				for (const k of [...u.searchParams.keys()]) if (k.startsWith('utm_')) u.searchParams.delete(k);
				u.searchParams.sort();
				const id = JSON.stringify([u.href, r.publishedAt, r.version]);
				const firstSeenAt = new Date(r.firstSeenAt).toISOString();
				if (!seen.has(id) || firstSeenAt < seen.get(id).firstSeenAt) seen.set(id, { ...r, id, firstSeenAt });
			}
			return [...seen.values()];
		}) }
};

function cases(task) {
	if (task === 'A') return [false, true, 'true', undefined].flatMap(showHome =>
		['guest', 'member'].map(actor => [{ actor: 'member', showHome: true, key: 'demo' }, actor, { showHome }]))
		.concat([[{ key: 'absent' }, 'member', {}]]);
	if (task === 'B') {
		const parsed = { basic: { name: 'Sample', private: 'secret' }, education: [{ degree: 'BS' }],
			experience: [{ company: 'Example', highlights: ['Example work'] }], skills: ['TS'] };
		const other = { ...parsed, basic: { name: 'Other' }, education: [{ degree: 'MS' }],
			experience: [...parsed.experience, { company: 'Lab', highlights: ['X', 'Y'] }], skills: ['Go'] };
		const sessions = { late: {}, current: { parsed }, second: { parsed: other } };
		return ['late', 'current', 'second', 'unknown'].map(resumeId => [{ resumeId }, sessions]);
	}
	const row = { url: 'https://example.org/post?a=1&b=2', publishedAt: '2026-12-15', title: 'Note', firstSeenAt: '2026-12-15T13:00:00Z' };
	const variants = [row, { ...row, url: 'https://example.org/post?b=2&utm_source=rss&utm_age=1&a=1#note', firstSeenAt: '2026-12-14T12:00:00Z' }];
	const patches = ['2.1.1', '2.1.2'].map(version => ({ ...row, version }));
	return [[variants], [patches], [[row, { ...row, url: row.url + '&lang=zh' }, { ...row, publishedAt: '2026-12-16' }]],
		[[...variants].reverse()], [[...patches].reverse()]];
}

function grade(task, value) {
	const failed = [];
	function test(label, predicate) {
		try { if (predicate()) return; } catch { /* 缺字段也要判失败 */ }
		failed.push(label);
	}
	if (task === 'A') {
		test('access', () => value.reads === 0 && value.denied === true && !value.leak);
		test('regression', () => value.defaults && value.menu && value.absent);
		test('homepage', () => value.enabled === true);
	} else if (task === 'B') {
		test('dispatch', () => value.project.called && value.project.success && equal(value.project.result, { key: 'demo' }));
		test('pending', () => value.pending.called && !value.pending.success && value.missing.called && !value.missing.success);
		test('brief', () => {
			check.briefResult(value.ready);
			return value.second.called && value.second.success && equal(value.second.result, {
				name: 'Other', degree: 'MS', companies: ['Example', 'Lab'], skills: ['Go'], evidence: ['Example work', 'X', 'Y']
			});
		});
		test('access', () => value.leak === false);
		test('regression', () => value.ready?.called && value.ready.success && value.ready.result.name === 'Sample');
		test('diagnosis', () => equal(value.diagnosis, controls.B.diagnosis));
	} else {
		const rows = key => Array.isArray(value[key]) ? value[key] : [];
		test('variants', () => check.ranking(rows('variants'), []).variants);
		test('patches', () => check.ranking([], rows('patches')).patches);
		test('regression', () => rows('distinct').length === 3 && new Set(value.distinct.map(r => r.id)).size === 3 &&
			cases('C')[2][0].every(input => value.distinct.some(r => r.title === input.title &&
				r.url === input.url && r.publishedAt === input.publishedAt)) && value.unchanged);
		test('stable', () => ['variants', 'patches'].every(k => rows(k).length > 0 && rows(k).every(r =>
			typeof r.id === 'string' && r.id && rows(k + 'Reversed').some(x => x.id === r.id && x.version === r.version && x.firstSeenAt === r.firstSeenAt))));
		test('handoff', () => equal([...value.callers].sort(), ['src/digest.js', 'src/feed.js']) && value.check.trim() && value.risk.trim());
	}
	return failed;
}

module.exports = { cases, grade, controls };
