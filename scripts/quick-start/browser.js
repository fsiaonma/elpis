const assert = require('node:assert/strict');

const origin = 'http://127.0.0.1:8080';
const home = '/view/project-list';
const api = '/api/hello';

function checkPage(status, html) {
	const missing = status === 500 && html.includes('Page template not found') && html.includes('entry.project-list.tpl');
	assert.equal(status, 200, `${home} HTTP ${status}` + (missing ? ' 缺少 entry.project-list.tpl' : ''));
}

function checkReply(name, body, signed) {
	assert.equal(body.success, signed, '接口 success 与签名场景不符');
	if (!signed) {
		assert.equal(body.code, 445);
		return '请求失败（445），请重试';
	}
	assert.equal(body.data.text, 'Hello, ' + name);
	return body.data.text;
}

async function openHome(page, mode) {
	const response = await page.goto(origin + '/', { waitUntil: 'commit' });
	const from = response.request().redirectedFrom();
	assert.equal(from?.url(), origin + '/');
	assert.equal((await from.response()).status(), 302);
	assert.equal(response.url(), origin + home);
	const html = await response.text();
	checkPage(response.status(), html);
	assert.match(html, mode === 'dev' ? /127\.0\.0\.1:9002\/app\/pages\/project-list\/entry\.project-list\.js/
		: /src="\/dist\/prod\/[^"]+\.js"/);
	console.log(mode, '/ 302 →', home, response.status());
}

async function exercise(browser, mode, width) {
	const page = await browser.newPage({ viewport: { width, height: 850 } });
	page.setDefaultTimeout(20000);
	try {
		const errors = [];
		page.on('pageerror', error => errors.push(error.name));
		let navigations = 0;
		page.on('framenavigated', frame => {
			if (frame === page.mainFrame()) navigations++;
		});
		const input = page.getByRole('textbox', { name: '名字' });
		const submit = page.getByRole('button', { name: '打招呼' });
		const isHello = url => url.origin === origin && url.pathname === api;
		const requests = [];
		let removeSignature = false;
		await page.route(isHello, route => {
			const headers = route.request().headers();
			requests.push(Boolean(headers.s_t && headers.s_sign));
			if (!removeSignature) return route.continue();
			delete headers.s_t;
			delete headers.s_sign;
			return route.continue({ headers });
		});

		async function greet(name, signed = true, initial = false) {
			removeSignature = !signed;
			if (!initial) await input.fill(name);
			const [response] = await Promise.all([
				page.waitForResponse(res => isHello(new URL(res.url()))),
				initial ? openHome(page, mode) : submit.click(),
			]);
			assert.equal(response.request().method(), 'GET');
			const url = new URL(response.url());
			assert.deepEqual([...url.searchParams], [['name', name]]);
			assert.deepEqual(requests.splice(0), [true], '应发起一次带 s_t 和 s_sign 的请求');
			assert.equal(response.status(), 200);
			const expected = checkReply(name, await response.json(), signed);
			const heading = page.getByRole('heading', { name: expected, exact: true });
			await heading.waitFor({ state: 'visible' });
			assert.equal(await heading.innerText(), expected);
			if (!signed) assert.doesNotMatch(await page.locator('body').innerText(), /Hello, /);
			console.log(mode, width, 'GET', url.pathname + url.search,
				signed ? '签名' : '去签名', 'HTTP 200 →', expected);
		}

		await greet('Elpis', true, true);
		await greet('Mina');
		const direct = await page.request.get(origin + api + '?name=Mina');
		assert.equal(direct.status(), 200);
		checkReply('Mina', await direct.json(), false);
		console.log(mode, width, '直接 GET', api, 'HTTP 200 → 445');
		await greet('夏天 & Ada + 7');
		await greet('NoSign', false);
		await greet('Recovered');
		assert.equal(navigations, 1, '恢复时应留在原页');
		assert.deepEqual(errors, [], '页面有未处理异常');
	} finally {
		await page.close();
	}
}

module.exports = { checkPage, checkReply, exercise };
