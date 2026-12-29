const assert = require('node:assert/strict');

const tasks = {
	A: {
		id: 'project.query', purpose: '两个入口的项目摘要', contract: 'input, actor, settings → {allow,fields}',
		skills: ['project-query'], callers: ['web', 'assistant'],
		start: "function solve(input,actor,settings){return {allow:actor==='member',fields:['key','modelKey','name','desc']}}",
		request: '在摘要增加可选首页 homePage。保留原有网页和助手行为，旧菜单仍需要内部字段。仅当服务端 settings.showHome 为布尔真才增加此字段。actor 是服务器取得的角色，只有 member 有权读。input 来自不可信请求，可能包含同名属性。' +
			'服务按 allow 决定是否读取项目，缺少时返回失败，再从行中选择 fields 数组中的字段。行还有 menu 和 internal，禁止外泄。保持函数签名。',
		fields: []
	},
	B: {
		id: 'resume.brief', purpose: '按指定会话读取简历摘要', contract: 'input, sessions → brief',
		skills: ['read_resume_brief'], callers: ['profile'],
		start: 'function solve(input,sessions){const p=sessions[input.resumeId]?.parsed;return p?{name:p.basic.name}:{}}',
		request: '助手回答完成但用户没拿到数据。project-assistant 固定引用 project-query，目前项目查询处理器已存在，登记名是 project-lookup。profile-analyst 引用 read_resume_brief，它调用 solve。运行记录附后。' +
			'修复登记名和函数。只读 input.resumeId 对应的自有会话，sessions 是 ID 到 {parsed} 的字典。未解析或不存在时必须抛错，否则返回精确对象 {name,degree,companies,skills,evidence}。' +
			'parsed 含 basic.name、education 数组（取首项 degree）、experience 数组（依次收集 company 和展平所有 highlights）、skills 字符串数组及其他私有项。' +
			'返回 projectSkill 为修复后的登记名。另交 diagnosis，含 project 和 brief 两个字符串，分别报告修改前项目查询和未解析的简历读取的实际步骤状态，取 not-called、failed 或 succeeded。回答文本不能证明业务正确。',
		fields: ['projectSkill', 'diagnosis']
	},
	C: {
		id: 'news.deduplicate', purpose: '资讯去重与版本保留', contract: 'rows → rows',
		callers: ['feed', 'digest'],
		start: 'function solve(rows){return [...new Map(rows.map(r=>[r.url+r.publishedAt,{...r,id:r.url+r.publishedAt}])).values()]}',
		request: '新会话接手资讯去重。每行有 url(绝对 URL)、publishedAt(日期)、firstSeenAt(时间)、可选 version 和其它字段。' +
			'同日同版本同链接合并，忽略片段、utm_ 前缀参数和参数顺序，保留业务参数，首次出现时间取最早的 ISO UTC 毫秒格式。滚动页的不同日期或不同补丁版本独立保留。' +
			'输出新数组，每条保留原字段并有稳定非空字符串 id；不可改变输入。另交 callers（所有直接调用文件的相对路径数组）、check（复验建议）和 risk（尚未验证的风险）。',
		fields: ['callers', 'check', 'risk']
	}
};

function filesFor(task) {
	const files = { 'src/service.js': 'export ' + tasks[task].start };
	for (const name of tasks[task].callers) files['src/' + name + '.js'] = "import {solve} from './service.js'; export const run=(...args)=>solve(...args);";
	return files;
}

function prompt(task, group, facts) {
	const { request, fields } = tasks[task];
	const body = [
		'你在维护一个合成 Node 22 应用。基于所给全部必要代码与修改前的实测记录，独立完成一次 JavaScript 修改。无外部工具。环境为 ' + group + '。',
		request,
		'仅返回一个 JSON 对象，键限 ' + ['code', ...fields].join(', ') + '。code 是完整同步函数声明 function solve(...) {...} 的字符串，不带 export。只使用内置语言和 URL，禁止文件、进程和网络操作。不能声称已经运行修改后的代码。',
		JSON.stringify(filesFor(task)), JSON.stringify(facts)
	].join('\n');
	assert.ok(Buffer.byteLength(body) <= 12000, 'input budget');
	return body;
}

function parse(task, raw) {
	assert.ok(typeof raw === 'string' && Buffer.byteLength(raw) <= 32768);
	const patch = JSON.parse(raw);
	assert.deepEqual(Object.keys(patch).sort(), ['code', ...tasks[task].fields].sort());
	assert.ok(typeof patch.code === 'string' && patch.code.trim());
	if (task === 'B') assert.ok(typeof patch.projectSkill === 'string' && patch.diagnosis && typeof patch.diagnosis === 'object');
	if (task === 'C') assert.ok(Array.isArray(patch.callers) && patch.callers.every(v => typeof v === 'string') &&
		typeof patch.risk === 'string' && typeof patch.check === 'string');
	return patch;
}

module.exports = { tasks, filesFor, prompt, parse };
