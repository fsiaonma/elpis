const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { ApiSignGuard } = require('../../dist/common/guards/api-sign.guard');

// 用 Vite 的浏览器构建和实际 Axios 适配器，仅替换 XHR 传输和弹窗。
async function browserBundle() {
	const { build } = await import('vite');
	const result = await build({
		configFile: false,
		define: { 'process.env.NODE_ENV': '"production"' },
		logLevel: 'error',
		plugins: [ {
			name: 'capture-message', enforce: 'pre',
			resolveId(id) {
				if (id === 'element-plus') return '\0message';
			},
			load(id) {
				if (id === '\0message') return 'export const ElMessage = { error: captureMessage }';
			}
		} ],
		build: {
			write: false,
			lib: { entry: path.resolve(__dirname, '../../app/pages/common/curl.js'), formats: [ 'iife' ], name: 'curl' }
		}
	});
	return (Array.isArray(result) ? result[0] : result).output.find(item => item.isEntry).code;
}

describe('前端 curl 请求兼容', function() {
	this.timeout(30000);
	let source;
	let browser;
	let sent;
	let response;
	let messages;

	before(async () => {
		source = await browserBundle();
	});

	beforeEach(() => {
		messages = [];
		response = { success: true, data: [ 7 ], metadata: { total: 1 } };
		class Request {
			open(method, url) {
				sent = { method, url, headers: {} };
				this.onloadend = null;
			}
			setRequestHeader(key, value) {
				sent.headers[key.toLowerCase()] = String(value);
			}
			getAllResponseHeaders() {
				return 'content-type: application/json';
			}
			send(body) {
				sent.body = body;
				sent.timeout = this.timeout;
				if (response === 'timeout') return this.ontimeout();
				this.status = response.status || 200;
				this.response = response;
				this.responseText = JSON.stringify(response);
				this.readyState = 4;
				if (this.onloadend) this.onloadend();
				else this.onreadystatechange();
			}
		}
		browser = {
			XMLHttpRequest: Request, URLSearchParams, FormData, Blob, URL, setTimeout, clearTimeout,
			TextEncoder, TextDecoder, AbortController, captureMessage: msg => messages.push(msg),
			options: { locale: 'en' }, projKey: 'project-a'
		};
		browser.window = browser;
		vm.runInNewContext(source, browser);
	});

	it('生产依赖已迁离旧版 Axios 0.x', () => {
		const axios = require('../../package-lock.json').packages['node_modules/axios'];
		assert.doesNotMatch(axios.version, /^0\./);
	});

	it('默认 POST 及 JSON、项目头、签名和分页返回与服务端一致', async () => {
		const headers = Object.freeze({ 'X-Client': 'web' });
		const result = await browser.curl({ url: '/api/proj/list', headers, data: { count: 0 } });
		assert.deepEqual(JSON.parse(JSON.stringify(result)), response);
		assert.equal(sent.method, 'POST');
		assert.equal(sent.timeout, 60000);
		assert.equal(sent.headers['x-client'], 'web');
		assert.equal(sent.headers.proj_key, 'project-a');
		assert.match(sent.headers['content-type'], /^application\/json/);
		assert.deepEqual(JSON.parse(sent.body), { count: 0 });
		const guard = new ApiSignGuard({ get() {} }, { logger: { info() {} } });
		assert.equal(guard.canActivate({
			switchToHttp: () => ({ getRequest: () => ({ ...sent, path: sent.url }) })
		}), true);
	});

	it('GET 保留旧查询字节、对象、数组、日期及空值约定，普通接口不添加项目头', async () => {
		const query = {
			q: '中 @:$,+&=', tag: [ 0, false ], filter: { id: 7 }, empty: '',
			skip: null, missing: undefined, at: new Date(0)
		};
		await browser.curl({ method: 'get', url: '/api/list?limit=1#top', query });
		assert.equal(sent.method, 'GET');
		assert.equal(sent.headers.proj_key, undefined);
		assert.equal(sent.url, '/api/list?limit=1&q=%E4%B8%AD+@:$,%2B%26%3D&tag[]=0&tag[]=false' +
			'&filter=%7B%22id%22:7%7D&empty=&at=1970-01-01T00:00:00.000Z');
	});

	it('URLSearchParams 保留重复键，上传原样交给浏览器', async () => {
		const data = new FormData();
		data.append('note', '样本');
		await browser.curl({ url: '/api/upload', query: new URLSearchParams('x=1&x=2'), data });
		assert.equal(sent.url, '/api/upload?x=1&x=2');
		assert.equal(sent.body, data);
	});

	it('保留业务失败、HTTP 错误和超时三种返回', async () => {
		for (const code of [ 442, 445, 446, 50000, 999 ]) {
			response = { success: false, code, message: 'problem' };
			const result = await browser.curl({ url: '/api/list', errorMessage: 'fallback' });
			assert.deepEqual(JSON.parse(JSON.stringify(result)), response);
		}
		assert.deepEqual(messages, [ 'Invalid request parameters', 'Request rejected', 'Missing required project parameter', 'problem', 'fallback' ]);
		response = { status: 503 };
		const error = await browser.curl({ url: '/api/list' });
		assert.equal(error.response.status, 503);
		response = 'timeout';
		const result = await browser.curl({ url: '/api/list', timeout: 31 });
		assert.equal(sent.timeout, 31);
		assert.equal(result.code, 504);
		assert.equal(result.message, 'Request Timeout');
	});
});
