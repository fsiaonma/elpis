const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const read = name => fs.readFileSync(path.resolve(__dirname, '../../docs', name), 'utf8');

it('WEB-01 文档覆盖既有路由与历史链接基线', () => {
	const old = require('../../sdd/part5-ai-engineering/website/anchors.json');
	const routes = [...read('app.js').matchAll(/path: '([^']+\.md)'/g)].map(m => m[1]);
	assert.ok(new Set(routes).size >= 56);
	assert.ok(Object.keys(old).length >= 50);
	for (const file of Object.keys(old)) assert.ok(routes.includes(file), file);
	for (const file of ['index.md', 'guide/quick-start.md', 'guide/collaboration.md']) assert.ok(routes.includes(file));
});

it('WEB-02 星空独立于 GENESIS 其他场景，不接管滚动与音频', () => {
	const sky = read('site/sky.js');
	for (const term of ['webgl2', 'traveller', 'axisRing', 'beacon', 'horizon', 'drawArraysInstanced', 'cancelAnimationFrame', 'IntersectionObserver']) assert.ok(sky.includes(term));
	assert.doesNotMatch(sky, /AudioContext|touchmove|wheel|https?:|fetch\(/);
	assert.doesNotMatch(sky, /data-replay|KeyL|53\.25|19\.5|#full/);
	assert.doesNotMatch(sky, /'spiral'|spiral\s*\(/);
	assert.match(sky, /const period\s*=\s*77\b/);
	assert.ok(Buffer.byteLength(sky) < 48 * 1024);
	assert.ok(require('node:zlib').gzipSync(sky).length < 20 * 1024);
	for (const [file, rings, hole, tunnel, binary, hope] of [['index.html','星环彼岸','引力之眼','时空隧道','双星黎明','星光汇聚'], ['en/home/index.html','Beyond the rings','Event horizon','Spacetime','Binary sunrise','Hope']]) {
		const html = read(file);
		assert.doesNotMatch(html, /data-replay|重播结尾|重播穿越|Replay finale|Replay dive|data-spiral|星河深处|Spiral galaxy/i);
		assert.ok(html.includes('data-tunnel="'+tunnel+'"'), file);
		assert.ok(html.includes('data-hope="'+hope+'"'), file);
		assert.ok(html.includes('data-binary="'+binary+'"'), file);
		assert.ok(html.includes('data-rings="'+rings+'"') && html.includes('data-hole="'+hole+'"'), file);
	}
});

it('WEB-03 品牌首页、文档概览与快速开始有各自的入口', () => {
	const html = read('index.html');
	const landing = html.split('<div class="site"')[1]?.split('<!-- /landing -->')[0];
	assert.ok(landing && landing.includes('<h1>Elpis</h1>'));
	for (const hash of ['#index.md', '#guide/quick-start.md', '#changelog.md']) assert.ok(landing.includes('data-route="'+hash+'"'));
	assert.match(html, /<template id="guide-assets">[\s\S]*?docs\.bundle\.js[\s\S]*?app\.js[\s\S]*?<\/template>/);
	assert.doesNotMatch(landing, /class="sidebar"/);
});

const courseOrder = ['1', '2', 'rules', 'handoff', 'agent', 'trace', 'host', 'deploy', 'upgrade', 'incident', 'rollback'];

it('首页和导航进入单独的空目录教程，十一个步骤均可直达', () => {
	for (const prefix of ['', 'en/']) {
		const home = read(prefix + (prefix ? 'home/' : '') + 'index.html');
		for (const page of [home, read(prefix+'applications/index.html'), read((prefix || 'read/') + 'index.html')]) {
			assert.ok(page.split('</nav>')[0].includes('tutorial/index.html"'), '教程应出现在主导航');
		}
		assert.ok(home.split('<section class="cosmos">')[1].split('</section>')[0].includes('tutorial/index.html"'));
		assert.ok(!home.includes('id="how-to"'));
		const lesson = read(prefix+'tutorial/index.html');
		assert.match(lesson, /aria-current="page" href="[^"]*tutorial\/index.html"/);
		assert.match(lesson, /elpis delivery/);
		assert.match(lesson, /data-compare/);
		const steps = [...lesson.matchAll(/<article id="(how-to-\w+)"[\s\S]*?<\/article>/g)];
		assert.equal(steps.length, courseOrder.length);
		steps.forEach(([html, id], i) => {
			assert.equal(id, 'how-to-' + courseOrder[i]);
			assert.ok(lesson.includes('href="#' + id + '"'));
			for (const key of ['data-clip', 'shop-check', 'shop-difference', 'shop-help']) assert.ok(html.includes(key), id + key);
		});
		assert.match(lesson, /data-project/);
		assert.match(lesson, prefix ? /empty folder/i : /空文件夹/);
		assert.doesNotMatch(lesson, /shop\.zip|shop-lab|npm run lesson|下载练习|查货台|stock\.read|<a[^>]+download=/);
		assert.ok(!lesson.includes('undefined'));
	}
});

it('从零开发的两条路线使用同一业务，复制区没有安装脚本或预制业务路径', () => {
	for (const en of [false, true]) {
		const lesson = read(en ? 'en/tutorial/index.html' : 'tutorial/index.html');
		const steps = Object.fromEntries([...lesson.matchAll(/<article id="how-to-(\w+)"[\s\S]*?<\/article>/g)].map(([html,id]) => [id,html]));
		const phrase = (html,key) => html.split('class="shop-' + key + '"')[1].split(/<p\b[^>]*>/)[1].split('</p>')[0];
		for (const id of courseOrder) {
			const html = steps[id];
			const shared = ['2','trace','host','deploy','upgrade','incident','rollback'].includes(id);
			if (shared) {
				assert.match(html, en ? /Same prompt for both/ : /两边都发这一句/);
				assert.doesNotMatch(html, /class="shop-plain"/);
			} else {
				assert.match(html, en ? /Codex alone/ : /直接和 Codex 聊/);
				assert.match(html, en ? /Codex with Elpis/ : /用 Elpis/);
				assert.match(html, /class="shop-plain"[\s\S]*?data-clip[\s\S]*?class="shop-elpis"[\s\S]*?data-clip/);
				assert.doesNotMatch(phrase(html,'plain'), /elpis/i);
			}
			for (const key of shared ? ['elpis','help'] : ['plain','elpis','help']) {
				const line = phrase(html,key);
				assert.ok(line && line.length <= (en ? 175 : id==='1' ? 65 : 48), id+' '+line);
				assert.doesNotMatch(line,/https?:|npm (run|install|ci)|\.js\b|\bREADME\b|AGENTS\.md|--write|\.zip|<|\n/);
			}
		}
		const initial = steps['1'];
		assert.ok(phrase(initial,'elpis').includes(phrase(initial,'plain')));
		assert.match(phrase(initial,'elpis'),/@fsiaonma\/elpis@3\.1\.1/);
		assert.match(initial,en ? /repair/i : /报修/);
		assert.match(initial,/Node\.js.*npm/);
		assert.match(initial, en ? /keep the terminal open/i : /保持终端打开/);
		assert.match(initial,/npm start/);
		assert.match(steps.rules,/elpis\.capabilities\.json/);
		assert.match(steps.handoff,/--plan/);
		assert.match(steps.agent,/Agent/);
		assert.match(steps.trace,/Trace/);
		assert.match(steps.host,/ssh -F lab\.ssh lab/);
		assert.match(steps.host,/cloud\.tencent\.com\/document\/product\/1207\/44548/);
		assert.match(steps.host,/ssh-keygen -lf \/etc\/ssh\/ssh_host_ed25519_key\.pub/);
		assert.match(steps.deploy,/ExitOnForwardFailure=yes/);
		assert.match(steps.deploy,/127\.0\.0\.1:18080:127\.0\.0\.1:PORT lab/);
		assert.match(steps.deploy,/bash ops\.sh deploy v1/);
		assert.match(steps.incident,en?/request ID/:/请求号/);
		assert.match(steps.rollback,/bash ops\.sh rollback v1/);
		assert.match(steps.upgrade,/2\.0/);
		assert.match(steps.rollback,en ? /[Rr]oll back/ : /回退/);
	}
});

it('WEB-03/08 双语首页标语只强调 AI 全栈，中文高亮后留一个空格', () => {
	for (const [file, slogan, accent] of [
		['index.html', '为 Coding Agent 打造的 AI 全栈开发框架', 'AI 全栈'],
		['en/home/index.html', 'A full-stack AI framework built for coding agents', 'full-stack AI'],
	]) {
		const html = read(file);
		const pitch = html.match(/<p class="pitch">(.+?)<\/p>/)[1];
		const visibleSlogan = file === 'index.html' ? '为 Coding Agent 打造的 AI 全栈 开发框架' : slogan;
		assert.equal(pitch.replace(/<[^>]*>/g, ''), visibleSlogan);
		const readme = read(file === 'index.html' ? '../README.zh-CN.md' : '../README.md');
		assert.equal(readme.match(/^\*\*(.+)\*\*$/m)?.[1], slogan);
		assert.ok(html.includes(slogan + '</title>'));
		assert.ok(pitch.includes('<strong>' + accent + '</strong>'));
	}
});

it('WEB-03/08 框架定位紧随 Elpis，品牌口号作为下方描述', () => {
	for (const [file, line] of [
		['index.html', '当 AI 赋予我们穿越星际的速度，Elpis 让我们始终知道方向。'],
		['en/home/index.html', 'Beyond Code. Guided by Elpis.'],
	]) {
		const hero = read(file).match(/<h1>Elpis<\/h1>\s*<p class="pitch">.+?<\/p>\s*<p class="motto">(.+?)<\/p>/);
		assert.ok(hero, file);
		if (file === 'index.html') assert.doesNotMatch(hero[1], /<br\b/);
		assert.equal(hero[1].replace(/<[^>]*>/g, ''), line);
	}
});

it('WEB-04 十二个公开应用各出现一次，不进入文档运行时', () => {
	const page = read('index.html');
	for (const id of ['demo','fitroom','wayplay','careermap','playlab','rag','radar','lens','chenguang','sprout','rehearsal','mindscape']) {
		const url = 'https://fsiaonma.github.io/elpis-' + id + '/';
		assert.equal(page.split('href="'+url+'"').length, 2, id);
		assert.ok(!read('app.js').includes(url));
	}
	assert.equal((page.match(/class="app-card"/g) || []).length, 12);
});

it('WEB-05 应用预览是各自的本地 WebP，有用途说明和预留尺寸', () => {
	const cards = read('index.html').split('<a class="app-card"').slice(1);
	const images = new Set();
	for (const raw of cards) {
		const card = raw.split('</a>')[0];
		assert.match(card, /<p class="purpose">[^<]{12,}<\/p>/);
		assert.match(card, /width="800" height="500" loading="lazy"/);
		const src = card.match(/src="\.\/(site\/previews\/[\w-]+\.webp)"/)[1];
		images.add(src);
		const bytes = fs.readFileSync(path.resolve(__dirname, '../../docs', src));
		assert.equal(bytes.toString('ascii',8,12), 'WEBP');
		assert.ok(bytes.length < 180*1024);
	}
	assert.equal(images.size, 12);
});

it('WEB-06 独立应用页可以直接打开，和首页共用十二个目标', () => {
	const html = read('applications/index.html');
	const targets = page => [...page.matchAll(/class="app-card" href="([^"]+)"/g)].map(m => m[1]);
	assert.deepEqual(targets(html), targets(read('index.html')));
	assert.equal((html.match(/<article id="elpis-/g) || []).length, 12);
	assert.ok(html.includes('href="../index.html"') && html.includes('href="../index.html#index.md"'));
	assert.ok(read('index.html').includes('href="./applications/index.html"'));
	assert.equal(html.match(/<script\b/g)?.length, 1);
});

it('WEB-04/06 双语首页和应用页按需打开十二个对应的公开示例', () => {
	const apps = [
		...require('../../sdd/part5-ai-engineering/apps/apps.json'),
		{ id: 'chenguang', example: 'demo/', localized: true },
		{ id: 'sprout', example: 'demo/', localized: true },
		{ id: 'rehearsal', example: 'demo/' },
		{ id: 'mindscape', example: 'demo/', localized: true },
	];
	for (const dir of ['', 'en/home/', 'applications/', 'en/applications/']) {
		const html = read(dir + 'index.html');
		const cards = html.match(/<a class="app-card"[^>]+>/g);
		assert.equal(cards.length, 12);
		for (const {id, example, localized} of apps) {
			const lang = localized && dir.startsWith('en/') ? '?lang=en' : '';
			const url = 'https://fsiaonma.github.io/elpis-' + id + '/';
			const card = cards.find(tag => tag.includes('href="' + url + lang + '"'));
			assert.ok(card?.includes('data-demo="' + url + example + lang + '"'), dir + id);
		}
		assert.equal((html.match(/<dialog class="app-viewer"/g) || []).length, 1);
		assert.match(html, /<script src="[^"]*site\/viewer\.js\?v=/);
		assert.doesNotMatch(html, /<iframe\b/);
	}
});

it('WEB-07 库存示例与交付规则一致，框架能力有指南可查', () => {
	const page = read('index.html');
	for (const term of ['stock.read','answer-mismatch','passed (fixed)','A1 库存 7']) {
		assert.ok(read('../examples/stock/README.md').includes(term) && page.includes(term),term);
	}
	for (const path of ['guide/collaboration','guide/ai-maintenance','guide/core','guide/repomap','guide/eval','guide/context','guide/observe','ai/sandbox','ai/overview']) {
		assert.ok(page.includes('data-route="#'+path+'.md"') && read(path+'.md').startsWith('#'),path);
	}
});

it('WEB-08 英文首页与英文指南分离，两种语言可以往返', () => {
	const en = read('en/home/index.html');
	const chapters = read('en/index.html');
	assert.match(en, /<html lang="en"/);
	assert.ok(en.includes('href="../../index.html"') && read('index.html').includes('href="./en/home/index.html"'));
	assert.ok(chapters.includes('href="./home/index.html"'));
	assert.equal((en.match(/class="app-card"/g) || []).length, 12);
	assert.doesNotMatch(en,/[\u4e00-\u9fff]/);
	for (const [,file] of en.matchAll(/href="\.\.\/index\.html#([^"]+)"/g)) assert.ok(chapters.includes('id="'+file+'"'),file);
	assert.ok(en.includes('href="../index.html#guide/quick-start.md"'));
});

it('WEB-09 无脚本导航直接到静态正文，增强后保留原哈希', () => {
	const page = read('index.html');
	assert.ok(page.includes('href="./read/index.html#guide/quick-start.md" data-route="#guide/quick-start.md"'));
	const reader = read('read/index.html');
	for (const [,id] of page.matchAll(/href="\.\/read\/index.html#([^"]+)"/g)) {
		assert.ok(reader.includes('id="'+id+'"'), id);
	}
	assert.ok(read('site/sky.js').includes('prefers-reduced-motion'));
});

it('WEB-10 站点地图、规范地址、语言与静态资源预算', () => {
	const root = require('../../package.json').homepage;
	for (const url of ['', 'en/home/', 'applications/', 'en/applications/', 'tutorial/', 'en/tutorial/']) {
		const page = read(url+'index.html');
		assert.ok(read('sitemap.xml').includes('<loc>'+root+url+'</loc>'),url);
		assert.ok(page.includes('rel="canonical" href="'+root+url+'"'),url);
		for (const lang of ['zh-CN','en']) assert.ok(page.includes('hreflang="'+lang+'"'),lang);
		for (const [,src] of page.matchAll(/(?:href|src)="(?:\.\/|\.\.\/\.\.\/|\.\.\/)(site\/[\w./-]+)\?v=[^"]+-([a-f0-9]{12})"/g)) {
			const hash = require('node:crypto').createHash('sha256').update(read(src)).digest('hex').slice(0,12);
			assert.ok(page.includes(src+'?v='+require('../../package.json').version+'-'+hash),src);
		}
	}
	const bytes = ['index.html','site/site.css','site/site.js','site/viewer.js','site/sky.js','site/rings.webp','site/rings-tall.webp','assets/favicon.svg']
		.map(file => fs.statSync(path.resolve(__dirname,'../../docs',file)).size);
	assert.ok(bytes.reduce((a,b)=>a+b) <= 500*1024);
});

it('WEB-03/08 两种起步模板只复制预览，库存回归区分计划与执行', () => {
	const guide = read('guide/codex-3.1.md');
	for (const file of ['index.html', 'en/home/index.html']) {
		const home = read(file);
		const picker = home.match(/<fieldset class="starter-picker">([\s\S]*?)<\/fieldset>/)?.[1];
		assert.ok(picker, file);
		assert.doesNotMatch(picker, /--write/);
		for (const mode of ['web', 'agent']) {
			const command = 'node node_modules/@fsiaonma/elpis/starter/start.cjs ' + mode + ' my-' + mode;
			assert.ok(picker.replaceAll('<wbr>', '').includes('<code>' + command + '</code>') && guide.includes(command + '\n'));
		}
		const flow = home.split('<section class="wrap workflow">')[1].split('</section>')[0];
		for (const part of ['elpis delivery stock.read --plan', 'node agent.js', '#guide/codex-3.1.md', 'answer-mismatch', 'passed (fixed)']) {
			assert.ok(flow.includes(part), file + ' → ' + part);
		}
	}
});

it('WEB-03/08 GitHub 按钮和源码链接保留官网原页', () => {
	for (const file of ['index.html','en/home/index.html','applications/index.html','en/applications/index.html','read/index.html','en/index.html']) {
		const links = read(file).match(/<a [^>]*href="https:\/\/github\.com\/[^"]*"[^>]*>/g) || [];
		assert.equal(links.filter(tag => tag.includes('aria-label="GitHub"') && tag.includes('href="https://github.com/fsiaonma/elpis"')).length, 1, file);
		for (const link of links) {
			assert.match(link, /target="_blank"/, file + ' ' + link);
			assert.match(link, /rel="noopener noreferrer"/, file + ' ' + link);
		}
	}
});

it('WEB-03/08 双语产品入口按用途介绍 Elpis，版本变更有独立入口', () => {
	for (const file of ['index.html','en/home/index.html','applications/index.html','en/applications/index.html']) {
		const html = read(file);
		const copy = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, '');
		assert.doesNotMatch(copy, /(?:Elpis |@fsiaonma\/elpis@|v)\d+\.\d+|\b\d+\.\d+\.\d+\b/, file);
		if (file.includes('applications')) continue;
		assert.ok(html.includes(file.startsWith('en/') ? 'github.com/fsiaonma/elpis/releases' : '#changelog.md'), file);
		for (const term of ['Vue', 'NestJS', 'Web', 'Agent']) assert.ok(copy.includes(term), file + ' ' + term);
	}
	for (const page of ['index', 'guide/collaboration', 'guide/assistant', 'guide/codex-3.1', 'guide/whats-new']) {
		const copy = read(page + '.md').replace(/\]\([^)]+\)/g, ']');
		assert.doesNotMatch(copy, /Elpis \d+\.\d+|@fsiaonma\/elpis@|\b3\.[01]\.\d+\b/, page);
	}
});
