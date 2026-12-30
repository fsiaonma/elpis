const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const names = ['elpis-dev','elpis-observe','elpis-security','elpis-eval'];
const read = file => fs.readFileSync(path.join(root,file),'utf8');

describe('Part 9 · 项目内 Codex Skills', () => {
	let cwd;
	beforeEach(() => { cwd = fs.mkdtempSync(path.join(os.tmpdir(),'project-skills-')); });
	afterEach(() => fs.rmSync(cwd,{recursive:true,force:true}));
	const run = (...args) => spawnSync(process.execPath,[path.join(root,'starter/skills.cjs'),...args],{cwd,encoding:'utf8'});
	const target = name => path.join(cwd,'.agents','skills',name,'SKILL.md');

	it('CA-17 预览、安装和重复执行都不修改应用指令或运行时', () => {
		const file = path.join(cwd,'AGENTS.md');
		fs.writeFileSync(file,'existing');
		const preview = run();
		assert.equal(preview.status,0,preview.stderr);
		assert.deepEqual(fs.readdirSync(cwd),['AGENTS.md']);
		for (const name of names) assert.ok(preview.stdout.includes(name));
		for (let n=0;n<2;n++) assert.equal(run('--write').status,0);
		assert.equal(fs.readFileSync(file,'utf8'),'existing');
		assert.deepEqual(fs.readdirSync(cwd).sort(),['.agents','AGENTS.md']);
		for (const name of names) {
			const body = fs.readFileSync(target(name),'utf8');
			assert.equal(body,read('skills/'+name+'/SKILL.md'));
			assert.ok(body.startsWith('---\nname: '+name+'\ndescription: '));
		}
	});

	it('CA-19 现有四个 Skill 共用任务记录，安装不改已有需求或 Spec Kit', () => {
		const existing = ['sdd/README.md','specs/012-transfer/tasks.md','.specify/memory/constitution.md','AGENTS.md'];
		for (const file of existing) {
			fs.mkdirSync(path.dirname(path.join(cwd,file)), {recursive:true});
			fs.writeFileSync(path.join(cwd,file),'keep ' + file);
		}
		assert.equal(run('--write').status,0);
		for (const file of existing) assert.equal(fs.readFileSync(path.join(cwd,file),'utf8'),'keep ' + file);
		assert.deepEqual(fs.readdirSync(path.join(cwd,'.agents/skills')).sort(),[...names].sort());
		for (const name of names) {
			const skill = fs.readFileSync(target(name),'utf8');
			for (const term of ['spec.md','tasks.md','只读','AC-','T-']) assert.ok(skill.includes(term),name+' '+term);
			if (name === 'elpis-dev') {
				for (const term of ['需求文档','Spec Kit','plan.md','coverage','重开']) assert.ok(skill.includes(term),term);
			}
		}
	});

	it('CA-17 预检全部目录，保留最后一项本地修改，不留下半套安装', () => {
		const last = target(names.at(-1));
		fs.mkdirSync(path.dirname(last),{recursive:true});
		fs.writeFileSync(last,'custom');
		assert.notEqual(run('--write').status,0);
		assert.equal(fs.readFileSync(last,'utf8'),'custom');
		assert.ok(!fs.existsSync(target(names[0])));
	});

	it('CA-17 参数错误、链接目录和悬空目标都停止', () => {
		assert.notEqual(run('--write','../other').status,0);
		const outside = path.join(cwd,'other');
		fs.mkdirSync(outside);
		for (const part of ['.agents','.agents/skills','.agents/skills/elpis-eval','.agents/skills/elpis-eval/SKILL.md']) {
			const dest = path.join(cwd,part);
			fs.mkdirSync(path.dirname(dest),{recursive:true});
			fs.symlinkSync(part.endsWith('.md') ? path.join(outside,'ghost') : outside,dest);
			assert.notEqual(run('--write').status,0);
			fs.unlinkSync(dest);
			assert.deepEqual(fs.readdirSync(outside),[]);
			assert.ok(!fs.existsSync(target(names[0])));
		}
	});

	it('CA-18 两种语言在安装说明之外都能找到四种请求', () => {
		for (const [readme,guide,homepage] of [
			['README.md','docs/en/guide.html.in','docs/en/home/index.html'],
			['README.zh-CN.md','docs/guide/assistant.md','docs/index.html']
		]) {
			const intro = read(readme).split('wayplay.webp')[0];
			const requests = [...intro.matchAll(/\$elpis-[a-z]+ [^\n]+/g)].map(match => match[0]);
			assert.deepEqual(requests.map(text => text.split(' ')[0]),names.map(name => '$'+name));
			for (const file of [guide,homepage]) {
				const body = read(file);
				for (const text of requests) assert.ok(body.includes(text),file+' '+text);
			}
		}
	});
});
