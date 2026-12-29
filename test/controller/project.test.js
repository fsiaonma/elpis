const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const supertest = require('supertest');
const md5 = require('md5');

const signKey = 'klx05hb3n1c9ujp8uhxbs2ikkiowp212';
const st = Date.now();

// 独立应用覆盖多个模型、项目继承与嵌套菜单，不读取或改动同级项目。
function prepareApplication(dir) {
	const write = (file, data) => {
		const dest = path.join(dir, file);
		fs.mkdirSync(path.dirname(dest), { recursive: true });
		fs.writeFileSync(dest, 'module.exports = ' + JSON.stringify(data) + ';');
	};
	write('config/config.default.js', {});
	write('config/config.local.js', {});
	const menu = [
		{ key: 'home', name: 'Home', menuType: 'module', moduleType: 'custom', customConfig: { path: '/home' } },
		{ key: 'pages', name: 'Pages', menuType: 'group', subMenu: [
			{ key: 'report', name: 'Report', menuType: 'module', moduleType: 'iframe', iframeConfig: { path: '/report' } },
			{ key: 'list', name: 'List', menuType: 'module', moduleType: 'schema', schemaConfig: { api: '/list', schema: {} } }
		] }
	];
	write('model/local/model.js', { name: 'Local', desc: 'Public', homePage: '/home', menu });
	write('model/local/project/demo.js', { name: 'Demo' });
	write('model/local/project/second.js', { name: 'Second', desc: 'Second project' });
	write('model/admin/model.js', { name: 'Admin', desc: 'Admin', homePage: '/admin', menu: [
		{ key: 'admin', name: 'Admin', menuType: 'module', moduleType: 'sider', siderConfig: { menu } }
	] });
	write('model/admin/project/console.js', { name: 'Console' });
}

// 取一个空闲端口。不用默认的 8080：本机若已有服务监听 127.0.0.1:8080，
// 请求会打到那个服务上，断言随之失败。
function getFreePort() {
	return new Promise((resolve, reject) => {
		const server = net.createServer();
		server.once('error', reject);
		server.listen(0, '127.0.0.1', () => {
			const { port } = server.address();
			server.close(() => resolve(port));
		});
	});
}

describe('测试 project 相关接口', function() {
	this.timeout(60000);

	let modelList;
	const projectList = [];
	let request;
	let app;
	let applicationDir;
	const originalCwd = process.cwd();
	const originalPort = process.env.PORT;
	const originalIp = process.env.IP;

	it('启动服务', async () => {
		applicationDir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-controller-'));
		prepareApplication(applicationDir);
		process.chdir(applicationDir);
		process.env.PORT = String(await getFreePort());
		process.env.IP = '127.0.0.1';
		const { bootstrap } = require('../../dist/main');
		app = await bootstrap({});
		modelList = require('../../model/index.js')(app);
		modelList.forEach(modelItem => {
			const { project } = modelItem;
			for (const pKey in project) {
				projectList.push(project[pKey]);
			}
		});
		assert.strictEqual(projectList.length, 3);
		request = supertest(app.getHttpServer());
	});

	after(async function() {
		try {
			if (app) await app.close();
		} finally {
			process.chdir(originalCwd);
			if (originalPort === undefined) { delete process.env.PORT; } else { process.env.PORT = originalPort; }
			if (originalIp === undefined) { delete process.env.IP; } else { process.env.IP = originalIp; }
			if (applicationDir) fs.rmSync(applicationDir, { recursive: true, force: true });
		}
	});

	it('公开导出的 Orchestrator 与 Tool 注册表可以从运行中的应用里取到实例', () => {
		const { LangGraphOrchestratorService, ToolRegistryService } = require('../../nest.js');
		const orchestrator = app.get(LangGraphOrchestratorService, { strict: false });
		const registry = app.get(ToolRegistryService, { strict: false });
		assert.strictEqual(typeof orchestrator.run, 'function');
		assert(registry.listNames().indexOf('invoke_agent') > -1);
	});

	it ('GET /api/project without proj_key', async () => {
		let tmpRequest = request.get('/api/project');
		tmpRequest = tmpRequest.set('s_t', st);
		tmpRequest = tmpRequest.set('s_sign', md5(`${signKey}_${st}`));
		const res = await tmpRequest;
		assert(res.body.success === false);

		const resBody = res.body;
		assert(resBody.code === 442);
		assert(resBody.message.indexOf(`request validate fail: data should have required property 'proj_key'`) > -1);
	});

	it ('GET /api/project fail', async () => {
		let tmpRequest = request.get('/api/project');
		tmpRequest = tmpRequest.set('s_t', st);
		tmpRequest = tmpRequest.set('s_sign', md5(`${signKey}_${st}`));
		tmpRequest = tmpRequest.query({
			proj_key: 'xxxxxxxxxx'
		});
		const res = await tmpRequest;
		assert(res.body.success === false);

		const resBody = res.body;
		assert(resBody.code === 50000);
		assert(resBody.message === '获取项目异常');
	});

	it ('GET /api/project with proj_key', async () => {
		for (let i = 0; i < projectList.length; ++i) {
			const projItem = projectList[i];
			const { key: projKey } = projItem;

			console.log(`---------- GET /api/project with proj_key: ${projKey}`);

			let tmpRequest = request.get('/api/project');
			tmpRequest = tmpRequest.set('s_t', st);
			tmpRequest = tmpRequest.set('s_sign', md5(`${signKey}_${st}`));
			tmpRequest = tmpRequest.query({
				proj_key: projKey
			});
			const res = await tmpRequest;
			assert(res.body.success === true);

			const resData = res.body.data;
			assert(resData.key === projKey);
			assert(resData.modelKey);
			assert(resData.name);
			assert(resData.desc !== undefined);
			assert(resData.homePage !== undefined);

			const { menu } = resData;
			menu.forEach(menuItem => {
				checkMenuItem(menuItem);
			});
		}

		function checkMenuItem(menuItem) {
			console.log('---------- GET /api/project with proj_key - menuKey:', menuItem.key);
			assert(menuItem.key);
			assert(menuItem.name);
			assert(menuItem.menuType);

			if (menuItem.menuType === 'group') {
				assert(menuItem.subMenu !== undefined);
				menuItem.subMenu.forEach(subMenuItem => {
					checkMenuItem(subMenuItem);
				})
			}

			if (menuItem.menuType === 'module') {
				checkModule(menuItem);
			}
		}

		function checkModule(menuItem) {
			const { moduleType } = menuItem;
			assert(moduleType);

			if (moduleType === 'sider') {
				const { siderConfig } = menuItem;
				assert(siderConfig);
				assert(siderConfig.menu);
				siderConfig.menu.forEach(siderMenuItem => {
					checkMenuItem(siderMenuItem);
				});
			}

			if (moduleType === 'iframe') {
				const { iframeConfig } = menuItem;
				assert(iframeConfig);
				assert(iframeConfig.path !== undefined);
			}

			if (moduleType === 'custom') {
				const { customConfig } = menuItem;
				assert(customConfig);
				assert(customConfig.path !== undefined);
			}

			if (moduleType === 'schema') {
				const { schemaConfig } = menuItem;
				assert(schemaConfig);
				assert(schemaConfig.api !== undefined);
				assert(schemaConfig.schema);
			}
		}
	});

	it('GET /api/project/list without proj_key', async () => {
		let tmpRequest = request.get('/api/project/list');
		tmpRequest = tmpRequest.set('s_t', st);
		tmpRequest = tmpRequest.set('s_sign', md5(`${signKey}_${st}`));
		const res = await tmpRequest;
		assert(res.body.success === true);

		const resData = res.body.data;
		assert(resData.length === projectList.length);
		for (let i = 0; i < resData.length; ++i) {
			const item = resData[i];
			assert(item.modelKey);
			assert(item.key);
			assert(item.name);
			assert(item.desc !== undefined);
			assert(item.homePage !== undefined);
		}
	});

	it('GET /api/project/list with proj_key', async () => {
		const projKey = 'demo';
		console.log(`---------- GET /api/project/list with proj_key: ${projKey}`);
		const { modelKey } = projectList.find(item => item.key === projKey);

		let tmpRequest = request.get('/api/project/list');
		tmpRequest = tmpRequest.set('s_t', st);
		tmpRequest = tmpRequest.set('s_sign', md5(`${signKey}_${st}`));
		tmpRequest = tmpRequest.query({
			proj_key: projKey
		});
		const res = await tmpRequest;
		assert(res.body.success === true);

		const resData = res.body.data;
		assert(projectList.filter(item => item.modelKey === modelKey).length === resData.length);
		for (let i = 0; i < resData.length; ++i) {
			const item = resData[i];
			assert(item.modelKey);
			assert(item.key);
			assert(item.name);
			assert(item.desc !== undefined);
			assert(item.homePage !== undefined);
		}
	});

	it('GET /api/project/model_list', async () => {
		let tmpRequest = request.get('/api/project/model_list');
		tmpRequest = tmpRequest.set('s_t', st);
		tmpRequest = tmpRequest.set('s_sign', md5(`${signKey}_${st}`));
		const res = await tmpRequest;
		assert(res.body.success === true);

		const resData = res.body.data;
		assert(resData.length > 0);

		for (let i = 0; i < resData.length; ++i) {
			const item = resData[i];
			assert(item.model);
			assert(item.model.key);
			assert(item.model.name);
			assert(item.project);
			for (const projKey in item.project) {
				assert(item.project[projKey].key);
				assert(item.project[projKey].name);
			}
		}
	});
});
