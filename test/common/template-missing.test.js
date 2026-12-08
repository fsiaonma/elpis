const assert = require('assert');
const { AllExceptionsFilter, isSameViewPage } = require('../../dist/common/filters/all-exceptions.filter');

function handle({ homePage, requestPath, error }) {
	const calls = [];
	const response = {
		headersSent: false,
		redirect: (status, url) => { calls.push({ redirect: url, status }); },
		status(code) { calls.push({ status: code }); return this; },
		type(value) { calls.push({ type: value }); return this; },
		send(body) { calls.push({ send: body }); return this; },
		json(body) { calls.push({ json: body }); return this; }
	};
	const logger = { info: () => undefined, error: () => undefined };
	const filter = new AllExceptionsFilter({ get: key => (key === 'homePage' ? homePage : undefined) }, { logger });
	filter.catch(error ?? new Error('template not found: dist/entry.missing.tpl'), {
		switchToHttp: () => ({ getResponse: () => response, getRequest: () => ({ path: requestPath }) })
	});
	return calls;
}

describe('E4 页面模板缺失', function() {
	it('已配置 homePage 且缺的是别的页面：照旧 302 到 homePage', () => {
		assert.deepStrictEqual(
			handle({ homePage: '/view/project-list', requestPath: '/view/missing' }),
			[ { redirect: '/view/project-list', status: 302 } ]
		);
	});

	it('没有配置 homePage：返回错误页，不再重定向到 "undefined"', () => {
		const calls = handle({ homePage: undefined, requestPath: '/view/missing' });
		assert.deepStrictEqual(calls.slice(0, 2), [ { status: 500 }, { type: 'html' } ]);
		assert(calls.every(item => item.redirect === undefined));
		const html = calls[2].send;
		assert(html.indexOf('/view/missing') > -1);
		assert(html.indexOf('frontendBuild') > -1);
		assert(html.indexOf('entry.missing.tpl') > -1);
	});

	it('缺的正是 homePage 自己的模板：返回错误页，不再原地打转', () => {
		const error = new Error('template not found: dist/entry.dashboard.tpl');
		[ '/view/dashboard', '/view/dashboard/schema', '/view/dashboard/report' ].forEach(requestPath => {
			const calls = handle({ homePage: '/view/dashboard/schema?proj_key=workspace&key=analyses', requestPath, error });
			assert.deepStrictEqual(calls[0], { status: 500 });
			assert(calls.every(item => item.redirect === undefined));
		});
	});

	it('错误页对路径做了转义', () => {
		const calls = handle({ homePage: undefined, requestPath: '/view/<script>alert(1)</script>' });
		assert(calls[2].send.indexOf('<script>') === -1);
		assert(calls[2].send.indexOf('&lt;script&gt;') > -1);
	});

	it('其他异常的兜底响应不变', () => {
		assert.deepStrictEqual(
			handle({ homePage: '/view/project-list', requestPath: '/api/x', error: new Error('boom') }),
			[ { status: 200 }, { json: { success: false, code: 50000, message: '网络异常 请稍后重试' } } ]
		);
	});

	it('isSameViewPage 只比较 /view/<page> 这一段', () => {
		assert.strictEqual(isSameViewPage('/view/dashboard/a', '/view/dashboard?x=1'), true);
		assert.strictEqual(isSameViewPage('/view/dashboard2', '/view/dashboard'), false);
		assert.strictEqual(isSameViewPage('/api/x', '/view/dashboard'), false);
		assert.strictEqual(isSameViewPage('/other', '/'), false);
	});
});
