// 仅用于离线验收。扫描器只加载此文件写入临时目录的可信模块。
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { NestFactory } = require('@nestjs/core');
const { queryCapability, ToolRegistryService } = require('@fsiaonma/elpis/nest');
const { AppModule } = require('../../dist/app.module');
const { AgentScannerService } = require('../../dist/ai/agent/agent-scanner.service');
const { SkillScannerService } = require('../../dist/ai/skill/skill-scanner.service');
const { ProjectService } = require('../../dist/modules/project/project.service');

const project = {
	id: 'project.query',
	purpose: '按项目键查找项目配置',
	contract: 'Parameters<ProjectService["get"]> → ReturnType<ProjectService["get"]>',
	implementation: 'app/modules/project/project.service.ts#ProjectService.get',
	entries: [ 'app/modules/project/project.controller.ts#ProjectController.get' ],
	skills: [ 'project-query' ],
	verify: 'test/capability/query.test.js',
	apiKey: 'mock-secret'
};

function write(file, body) {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, body);
}

async function sample(mode, id) {
	const calls = { service: 0, skill: 0 };
	if (mode === 'traditional') {
		const ordinary = { ...project, skills: [] };
		return { view: queryCapability(id, [ordinary]), calls };
	}
	if (mode === 'duplicate') return { view: queryCapability(id, [project, project]), calls };
	if (!['registered', 'missing', 'unknown', 'baseline'].includes(mode)) {
		throw new Error('Invalid sample');
	}

	const cwd = process.cwd();
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-capability-'));
	let app;
	try {
		process.chdir(dir);
		write('config/config.default.js', 'module.exports = {};');
		write('config/config.local.js', 'module.exports = {};');
		write('model/local/model.js', "module.exports = { privateField: 'mock-payload' };");
		write('model/local/project/demo.js', "module.exports = { name: 'Demo' };");
		write('dist/agents/project.agent.js', `module.exports = {
			name: 'project-assistant', prompt: 'mock-prompt', tools: [], skills: ['project-query']
		};`);
		write('dist/skills/project.skill.js', `module.exports = {
			name: '${mode === 'missing' ? 'renamed' : 'project-query'}',
			description: 'mock-description', inputSchema: { example: 'mock-input' },
			async execute({ projKey }) {
				this.calls.skill++;
				const project = this.service.get(projKey);
				if (!project) throw new Error('Missing project');
				const { key, name, modelKey, desc, homePage } = project;
				return { key, name, modelKey, desc, homePage };
			}
		};`);
		app = await NestFactory.create(AppModule.register(), { logger: false, abortOnError: false });
		await app.init();
		const service = app.get(ProjectService);
		const get = service.get.bind(service);
		service.get = key => { calls.service++; return get(key); };
		const agents = app.get(AgentScannerService);
		const skills = app.get(SkillScannerService);
		const skill = skills.get('project-query') || skills.get('renamed');
		Object.assign(skill, { calls, service });
		if (mode === 'baseline') {
			return {
				agents: agents.list().map(({ name, skills }) => ({ name, skills })),
				registered: Boolean(skills.get('project-query')),
				toolWithSameName: Boolean(app.get(ToolRegistryService).get('project-query')),
				queryAvailable: typeof queryCapability === 'function', calls
			};
		}
		// 保留 Agent 证据，模拟 Skill 表不可访问，不能据此报告名称缺失。
		const context = mode === 'unknown' ? {
			get(token) {
				if (token === SkillScannerService) throw new Error('mock-private-error');
				return app.get(token);
			}
		} : app;
		return { view: queryCapability(id, [project], context), calls };
	} finally {
		try {
			if (app) await app.close();
		} finally {
			process.chdir(cwd);
			fs.rmSync(dir, { recursive: true, force: true });
		}
	}
}

if (require.main === module) {
	// 本进程只输出一份 JSON，丢弃扫描器的启动日志。
	process.env._ENV = 'local';
	console.log = () => {};
	sample(process.argv[2] || 'registered', process.argv[3] || project.id).then(result => {
		process.stdout.write(JSON.stringify(result) + '\n');
	}, error => {
		const code = ['CAPABILITY_NOT_FOUND', 'DUPLICATE_CAPABILITY_ID'].includes(error.code)
			? error.code : 'SAMPLE_FAILED';
		process.stdout.write(JSON.stringify({ error: code }) + '\n');
		process.exitCode = 1;
	});
}
