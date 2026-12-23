// 官网「五项目联动」静态 Demo 的前端定向测试：只读仓内文件，不启动服务、不访问网络。
// 运行：node --test examples/harness-integration/ui-test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const docs = resolve(here, '../../../docs');
const demo = join(docs, 'harness');
const read = (file) => readFileSync(join(demo, file), 'utf8');
const fixture = readFileSync(resolve(here, '../fixtures/public.json'));
const dto = () => JSON.parse(read('public.json'));

function loadCore(context = {}) {
  vm.runInNewContext(read('core.js'), context);
  return context.HarnessDemo;
}
const Core = loadCore();
const ready = (review) => ({ status: 'ready', dto: dto(), error: null, review: review || Core.defaultReview() });
const page = (hash, review) => Core.renderApp(ready(review), Core.parseRoute(hash, 'zh'));
const hrefs = (html) => [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
const count = (html, needle) => html.split(needle).length - 1;

/* ---------- 公开数据与静态资源 ---------- */

test('公开数据是冻结样例的原样副本，且是页面唯一的数据来源', () => {
  assert.ok(fixture.equals(readFileSync(join(demo, 'public.json'))));
  assert.deepEqual(readdirSync(demo).sort(), ['core.js', 'harness.css', 'index.html', 'main.js', 'public.json']);
  const data = dto();
  assert.equal(data.mode, 'synthetic-demo');
  // 样例里的取值不得在页面代码中再写一份。
  const literals = [data.skill, data.operation, data.before.alias, data.after.alias, data.before.serviceCode,
    data.before.output, data.after.output, data.source.from, data.source.to, data.source.document, data.source.rule,
    data.counterexamples.changedRule.reason];
  for (const file of ['core.js', 'main.js', 'index.html', 'harness.css']) {
    for (const literal of literals) assert.ok(!read(file).includes(literal), `${file} 重复了样例取值 ${literal}`);
  }
});

test('页面只引用存在的相对静态资源，不加载任何外部地址', () => {
  const html = read('index.html');
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 4);
  for (const ref of refs) {
    assert.match(ref, /^\.\.?\//, ref);
    assert.ok(existsSync(join(demo, ref.split('#')[0])), ref);
  }
  assert.doesNotMatch(html, /https?:|\/\//);
  assert.doesNotMatch(read('harness.css'), /https?:|@import|url\(/);
  assert.doesNotMatch(read('main.js'), /https?:/);
  // 核心脚本里仅有的绝对地址是五个产品的已有入口，且都已出现在官网首页。
  const site = readFileSync(join(docs, 'app.js'), 'utf8');
  const absolute = [...read('core.js').matchAll(/https?:\/\/[^'"`\s)]+/g)].map((m) => m[0]);
  assert.deepEqual(absolute, Array.from(Core.PRODUCT_LINKS, ([, href]) => href));
  assert.equal(absolute.length, 5);
  for (const href of absolute) assert.ok(site.includes(`href: '${href}'`), href);
});

test('零后端、零写入：只读取同目录 public.json，不带运行目录或私有配置', () => {
  const main = read('main.js');
  assert.deepEqual([...main.matchAll(/fetch\(([^)]*)\)/g)].map((m) => m[1]), ["'./public.json'"]);
  for (const file of ['core.js', 'main.js', 'index.html']) {
    const text = read(file);
    assert.doesNotMatch(text, /XMLHttpRequest|WebSocket|EventSource|sendBeacon|indexedDB|sessionStorage|document\.cookie|setItem|pushState|import\(/, file);
    assert.doesNotMatch(text, /localhost|127\.0\.0\.1|\/Users\/|\/home\/|token|apiKey|password|Bearer|process\.env/i, file);
  }
  assert.doesNotMatch(read('core.js'), /fetch|localStorage|document\.|window\./);
  assert.doesNotMatch(read('public.json'), /\/Users\/|token|inputRef|https?:/i);
});

/* ---------- 路由 ---------- */

test('深链可解析、可还原；省略的片段被补全，不认识的片段显示为不存在', () => {
  for (const lang of Core.LANGS) for (const version of Core.VERSIONS) for (const step of Core.STEPS) {
    const hash = `#/${lang}/${version}/${step}`;
    const route = Core.parseRoute(hash, 'en');
    assert.deepEqual([route.lang, route.version, route.step, route.notFound, route.redirect], [lang, version, step, false, false]);
    assert.equal(Core.formatRoute(route), hash);
  }
  assert.equal(Core.parseRoute('', 'en').canonical, '#/en/after/conclusion');
  assert.equal(Core.parseRoute('', 'zh').redirect, true);
  assert.equal(Core.parseRoute('#/zh', 'en').canonical, '#/zh/after/conclusion');
  assert.equal(Core.parseRoute('#/en/before', 'zh').canonical, '#/en/before/conclusion');
  assert.equal(Core.parseRoute('#/en/before/', 'zh').redirect, true);
  assert.equal(Core.parseRoute('', 'fr').lang, 'zh');
  for (const bad of ['#/fr', '#/zh/later', '#/zh/after/deploy', '#/zh/after/run/extra', '#panel', '#index.md']) {
    const route = Core.parseRoute(bad, 'zh');
    assert.equal(route.notFound, true, bad);
    assert.equal(route.redirect, false, bad);
    const html = Core.renderApp(ready(), route);
    assert.match(html, /data-state="not-found"/);
    assert.match(html, /href="#\/zh\/after\/conclusion"/);
    assert.doesNotMatch(html, /aria-current="step"/);
  }
});

/* ---------- 全部视图 ---------- */

test('70 个视图都能渲染：始终标注合成演示与三条前提，站内链接全部有效', () => {
  const allowed = new Set(Core.PRODUCT_LINKS.map(([, href]) => href));
  let views = 0;
  for (const lang of Core.LANGS) for (const version of Core.VERSIONS) for (const step of Core.STEPS) {
    const route = Core.parseRoute(`#/${lang}/${version}/${step}`, 'zh');
    const html = Core.renderApp(ready(), route);
    const t = Core.T[lang];
    views += 1;
    assert.doesNotMatch(html, /undefined|NaN|\[object|null/, `${lang}/${version}/${step}`);
    assert.ok(html.includes(`data-synthetic>${t.badge}`));
    assert.equal(count(html, '<li><b>'), 3 + 3, '三条前提 + 三条旅程');
    for (const [title, detail] of t.caveats) assert.ok(html.includes(`<li><b>${title}</b><span>${detail}</span></li>`));
    assert.ok(html.includes(`<a class="hx-brand" href="${Core.SITE_HOME}"`));
    assert.ok(html.includes(`data-version="${version}" data-step="${step}"`));
    assert.equal(count(html, 'aria-current="step"'), 1);
    assert.equal(count(html, 'id="panel"'), 1);
    const guideHref = `../index.html#${Core.GUIDE.route}`;
    assert.equal(html.includes(`href="${guideHref}"`), Core.GUIDE.published, '发布后才出现指南链接');
    for (const href of hrefs(html)) {
      if (href === '#panel' || href === Core.SITE_HOME || allowed.has(href)) continue;
      if (href === guideHref && Core.GUIDE.published) continue;
      const target = Core.parseRoute(href, 'zh');
      assert.equal(target.notFound, false, href);
      assert.equal(target.redirect, false, href);
      assert.equal(target.lang === lang || href === Core.formatRoute({ ...route, lang: target.lang }), true, href);
    }
    assert.equal(Core.pageTitle(ready(), route), `${t.step[step]} · ${t.version[version][0]} · ${t.docTitle}`);
  }
  assert.equal(views, 70);
  assert.match(Core.T.zh.badge, /合成演示.*不是本机运行/);
  assert.match(Core.T.en.badge, /Synthetic demo.*not run on this machine/);
  assert.match(Core.T.zh.caveats.map(([title]) => title).join(''), /受控执行不代表实机验证[\s\S]*修好检查程序，不等于性能改善/);
  assert.match(Core.T.en.caveats.map(([title]) => title).join(''), /not a real-machine verification[\s\S]*not a performance improvement/);
});

test('中英文案结构一致', () => {
  const shape = (value) => {
    if (typeof value === 'function') return `fn${value.length}`;
    if (Array.isArray(value)) return value.map(shape);
    if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map((k) => [k, shape(value[k])]));
    return typeof value;
  };
  assert.deepEqual(shape(Core.T.en), shape(Core.T.zh));
  assert.equal(Core.T.zh.htmlLang, 'zh-CN');
  assert.equal(Core.T.en.htmlLang, 'en');
});

/* ---------- 旅程 ---------- */

test('结论优先：结论取自公开数据，每条依据都能点到对应步骤', () => {
  const data = dto();
  const after = page('#/zh/after/conclusion');
  assert.match(after, /data-verdict="after"/);
  assert.ok(after.includes(`${data.after.summary.count} 次测量中仍有 ${data.after.summary.exceededCount} 次超过 ${data.after.summary.thresholdMs} ms`));
  assert.ok(after.includes('修好了检查程序，不代表服务性能变好。'));
  assert.ok(after.indexOf('data-verdict') < after.indexOf('data-claim'));
  const claimed = [...after.matchAll(/data-claim="(\w+)"[\s\S]*?href="([^"]+)"/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(claimed.map(([step]) => step), ['code', 'rule', 'run', 'observe', 'review', 'compare']);
  for (const [step, href] of claimed) assert.equal(href, `#/zh/after/${step}`);
  assert.ok(after.includes('可比 1 · 修复 1 · 回退 0 · 不可比 0'));

  const before = page('#/en/before/conclusion');
  assert.ok(before.includes(`The checker failed (${data.before.serviceCode})`));
  assert.ok(before.includes('That is not evidence that the service got slower.'));
  assert.ok(before.includes('called yes, succeeded no, matched expectation no'));
});

test('版本与语言切换保留当前步骤；证据可从对比逐步回链到源行并返回结论', () => {
  const html = page('#/zh/before/run');
  for (const version of Core.VERSIONS) assert.ok(html.includes(`href="#/zh/${version}/run" data-fk="v:${version}"`));
  assert.ok(html.includes('href="#/en/before/run" data-fk="l:en"'));
  assert.equal(count(html, 'aria-current="true"'), 2);

  const reached = new Set();
  const walk = (step) => {
    const view = page(`#/zh/after/${step}`);
    const chain = view.slice(view.indexOf('data-chain'), view.indexOf('hx-pager'));
    assert.ok(chain.includes('href="#/zh/after/conclusion" data-back'), step);
    reached.add(step);
    for (const up of Core.UPSTREAM[step]) {
      assert.ok(chain.includes(`href="#/zh/after/${up}"`), `${step} → ${up}`);
      walk(up);
    }
  };
  walk('compare');
  assert.deepEqual([...reached].sort(), ['code', 'compare', 'observe', 'review', 'rule', 'run']);

  const data = dto();
  const code = page('#/zh/after/code');
  assert.ok(code.includes(`<code>${data.source.from}</code>`) && code.includes(`<code>${data.source.to}</code>`));
  assert.ok(code.includes(data.source.import.replaceAll("'", '&#39;')));
  const rule = page('#/zh/after/rule');
  assert.ok(rule.includes(data.source.rule.replaceAll('>', '&gt;')));
  assert.ok(rule.includes('文件只提供证据，不授予权限'));
  assert.ok(!page('#/zh/after/conclusion').includes('data-chain'));
});

test('执行与观察记录：失败指向检查程序，修复后只标出严格超标的一次', () => {
  const data = dto();
  const before = page('#/zh/before/run');
  assert.ok(before.includes(data.before.serviceCode));
  assert.match(before, /data-state="not-computed"/);
  assert.equal(count(before, 'class="is-over"'), 0);
  assert.ok(before.includes('受控执行（验收与教学路径的替代层），不代表实机验证。'));

  const after = page('#/zh/after/run');
  assert.equal(count(after, 'class="is-over"'), data.after.summary.exceededCount);
  assert.match(after, /class="is-over"[^>]*aria-label="#4: 240 ms/);
  assert.equal(count(after, '<b>'), count(before, '<b>'));
  assert.ok(after.includes('修好了检查程序，不代表服务性能变好。'));

  const observe = page('#/zh/before/observe');
  assert.equal(count(observe, '<details class="hx-details hx-record"'), 5);
  for (const kind of Object.values(Core.T.zh.recKind)) assert.ok(observe.includes(`hx-record-kind">${kind}`));
  assert.ok(observe.includes(data.before.output));
  assert.ok(observe.includes(`${data.source.from}:${data.source.line}`));
});

test('人工审核：可逐项否决、重开、重置，未全部通过时不评分也不沿用旧结果', () => {
  const start = Core.defaultReview();
  assert.equal(Core.reviewGate(start), 'approved');
  const rejected = Core.applyReview(start, 'before:rejected');
  assert.deepEqual({ ...rejected }, { before: 'rejected', after: 'approved' });
  assert.deepEqual({ ...start }, { before: 'approved', after: 'approved' }, '不修改原状态');
  assert.equal(Core.reviewGate(rejected), 'rejected');
  const mixed = Core.applyReview(rejected, 'after:pending');
  assert.equal(Core.reviewGate(mixed), 'rejected');
  assert.equal(Core.reviewGate(Core.applyReview(mixed, 'before:reset')), 'pending');
  assert.deepEqual({ ...Core.applyReview(mixed, 'all:reset') }, { ...start });
  for (const noop of ['', 'before', 'before:deleted', 'unknown:rejected', 'all:rejected']) {
    assert.equal(Core.applyReview(mixed, noop), mixed, noop);
  }

  const review = page('#/zh/after/review');
  assert.equal(count(review, 'data-batch='), 2);
  assert.match(review, /data-gate="approved"/);
  for (const v of ['before', 'after']) for (const op of ['approved', 'pending', 'rejected', 'reset']) {
    assert.ok(review.includes(`data-review="${v}:${op}" data-fk="r:${v}:${op}"`));
  }
  assert.ok(review.includes('data-review="all:reset"'));
  assert.ok(review.includes('刷新即恢复，不会写入任何地方'));
  assert.ok(review.includes('原始响应、输入引用、密钥、用户路径、Sandbox 字段'));

  const afterReject = page('#/zh/after/review', rejected);
  assert.match(afterReject, /data-batch="before" data-review-state="rejected"/);
  assert.match(afterReject, /data-review="before:rejected"[^>]*aria-pressed="true"/);
  assert.match(afterReject, /data-gate="rejected"/);
  assert.ok(!afterReject.includes('查看版本对比'));
  assert.ok(afterReject.includes('Eval 收到 0 个批次'));

  for (const [state, name] of [[rejected, 'rejected'], [Core.applyReview(start, 'after:pending'), 'pending']]) {
    const compare = page('#/zh/after/compare', state);
    assert.ok(compare.includes(`data-state="locked-${name}"`));
    assert.ok(!compare.includes('data-counter='));
    assert.ok(compare.includes('href="#/zh/after/review"'));
    const conclusion = page('#/zh/after/conclusion', state);
    assert.ok(conclusion.includes('审核没有全部通过，这一次不评分。'));
    assert.ok(!conclusion.includes('可比 1 · 修复 1'));
    assert.equal(Core.stepTone('after', 'compare', state), 'locked');
    assert.equal(Core.stepTone('after', 'review', state), name);
  }
});

test('版本对比：同一预期下之前失败、修复后通过，计数取自公开数据', () => {
  const data = dto();
  const html = page('#/zh/after/compare');
  assert.match(html, /data-state="compared"/);
  const counters = Object.fromEntries([...html.matchAll(/data-counter="(\w+)"><dt>[^<]+<\/dt><dd>(\d+)<\/dd>/g)].map((m) => [m[1], Number(m[2])]));
  assert.deepEqual(counters, data.comparison);
  assert.ok(html.includes(data.before.alias) && html.includes(data.after.alias));
  assert.ok(html.includes('不评判容器隔离或业务是否达标'));
  for (const version of ['unknown', 'missing', 'changed']) assert.ok(html.includes(`href="#/zh/${version}/conclusion"`));
  assert.equal(page('#/zh/before/compare').includes('data-state="compared"'), true);
});

test('失败、未知、缺证据、不可比和空状态都有明确呈现，不被当作成功', () => {
  const data = dto();
  assert.match(page('#/zh/unknown/run'), /data-state="unknown"/);
  assert.equal(count(page('#/zh/unknown/run'), 'hx-chip is-unk'), 2);
  assert.ok(page('#/zh/unknown/conclusion').includes('未知不是成功，也不是失败。'));
  assert.match(page('#/zh/unknown/compare'), /data-state="unknown"/);

  const missing = page('#/zh/missing/observe');
  assert.match(missing, /data-state="missing"/);
  assert.equal(count(missing, 'hx-chip is-unk">缺证据'), 3);
  assert.ok(page('#/zh/missing/compare').includes(`<b class="hx-num">${data.counterexamples.missing.valid}</b>`));
  assert.ok(page('#/zh/missing/review').includes('没有实际调用，就没有可以预览和交接的批次。'));
  assert.ok(page('#/en/missing/conclusion').includes('Missing evidence is not a clean result'));

  const changed = page('#/zh/changed/compare');
  assert.match(changed, /data-state="incomparable"/);
  assert.ok(changed.includes(data.counterexamples.changedRule.reason));
  assert.ok(changed.includes('不能算修复或回退'));

  for (const [version, step, focus] of [['unknown', 'observe', 'run'], ['missing', 'run', 'observe'], ['changed', 'review', 'compare']]) {
    const html = page(`#/zh/${version}/${step}`);
    assert.match(html, /data-state="empty"/, `${version}/${step}`);
    assert.ok(html.includes(`href="#/zh/${version}/${focus}"`));
  }
  for (const version of ['unknown', 'missing', 'changed']) {
    const html = page(`#/zh/${version}/conclusion`);
    assert.doesNotMatch(html, /hx-verdict is-ok|data-counter=/, version);
    assert.notEqual(Core.stepTone(version, 'conclusion', Core.defaultReview()), 'ok');
  }

  const loading = Core.renderApp({ status: 'loading', dto: null, review: Core.defaultReview() }, Core.parseRoute('#/zh/after/run', 'zh'));
  assert.match(loading, /data-state="loading"/);
  assert.ok(loading.includes(Core.T.zh.badge));
  for (const error of ['load', 'schema']) {
    const failed = Core.renderApp({ status: 'error', dto: null, error, review: Core.defaultReview() }, Core.parseRoute('#/en/after/run', 'zh'));
    assert.match(failed, /role="alert" data-state="error"/);
    assert.ok(failed.includes('data-retry'));
    assert.ok(failed.includes(Core.T.en.badge) && failed.includes(Core.SITE_HOME));
    assert.ok(!failed.includes('id="panel"'));
  }
  assert.throws(() => Core.validate({ ...data, mode: 'live' }), { code: 'schema' });
  assert.throws(() => Core.validate({ ...data, schemaVersion: 2 }), { code: 'schema' });
  assert.throws(() => Core.validate(null), { code: 'schema' });
  assert.equal(Core.validate(data), data);
});

test('长 ID：占位 ID 确定、互不相同、明确标注为合成，并可换行显示', () => {
  const data = dto();
  const ids = ['run', 'execution', 'observe', 'report'].flatMap((kind) => [data.before.alias, data.after.alias].map((alias) => Core.syntheticId(data, kind, alias)));
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    assert.match(id, /^synthetic-[a-z-]+-review-(before|after)-[0-9a-f]{32}$/);
    assert.ok(id.length >= 56);
  }
  assert.equal(Core.syntheticId(data, 'run', data.before.alias), Core.syntheticId(dto(), 'run', data.before.alias));
  const html = page('#/zh/after/compare');
  for (const id of ids) assert.ok(html.includes(`<code class="hx-id-value">${id}</code>`) && html.includes(`data-copy="${id}"`));
  assert.ok(html.includes('不对应任何真实运行'));
  assert.ok(page('#/en/after/observe').includes('do not correspond to any real run'));
  const css = read('harness.css');
  assert.match(css, /\.hx-long, \.hx-id-value \{ overflow-wrap: anywhere;/);
  assert.match(css, /@media \(max-width: 1080px\)/);
  assert.match(css, /@media \(max-width: 720px\)/);
  assert.match(css, /body \{[^}]*min-width: 320px;[^}]*overflow-x: hidden;/s);
  assert.match(css, /:focus-visible \{ outline: 2px solid/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});

test('公开数据里的文本一律转义后输出', () => {
  const evil = '<img src=x onerror=alert(1)>"\'';
  const data = dto();
  data.skill = data.operation = data.before.output = data.after.output = data.before.serviceCode = evil;
  data.before.alias = data.after.alias = data.source.from = data.source.to = data.source.import = evil;
  data.source.document = data.source.rule = data.counterexamples.changedRule.reason = evil;
  for (const version of Core.VERSIONS) for (const step of Core.STEPS) {
    const html = Core.renderApp({ status: 'ready', dto: data, review: Core.defaultReview() }, Core.parseRoute(`#/en/${version}/${step}`, 'zh'));
    assert.ok(!html.includes('<img src=x'), `${version}/${step}`);
    assert.doesNotMatch(html, /="[^"]*onerror=alert\(1\)>"/, `${version}/${step}`);
  }
});

/* ---------- 页面接线（最小假 DOM） ---------- */

function boot({ hash = '', language = 'zh-CN', respond, theme = null } = {}) {
  const log = { fetch: [], replace: [], focus: [], storageReads: [], themes: [], timers: 0 };
  const handlers = { root: {}, window: {} };
  const element = (attrs) => ({
    attrs,
    textContent: attrs.text || '',
    getAttribute: (name) => (name in attrs ? attrs[name] : null),
    matches: (selector) => selector === 'a' && attrs.tag === 'a',
    closest(selector) {
      if (attrs.closest && attrs.closest[selector]) return attrs.closest[selector];
      return selector.slice(1, -1) in attrs ? this : null;
    },
    focus() { document.activeElement = this; log.focus.push(attrs['data-fk'] || attrs.id || attrs.name); },
  });
  const root = {
    innerHTML: '',
    addEventListener: (type, fn) => { handlers.root[type] = fn; },
    querySelector(selector) {
      const key = selector.match(/^\[data-fk="(.+)"\]$/);
      if (key) return root.innerHTML.includes(`data-fk="${key[1]}"`) ? element({ 'data-fk': key[1] }) : null;
      if (selector === '#panel') return root.innerHTML.includes('id="panel"') ? element({ id: 'panel' }) : null;
      if (selector === '.hx-main') return element({ id: 'main' });
      return null;
    },
  };
  const document = {
    title: '', activeElement: null,
    documentElement: { lang: '', setAttribute: (name, value) => log.themes.push([name, value]) },
    getElementById: (id) => (id === 'app' ? root : null),
  };
  const location = { hash };
  const context = {
    document, location,
    navigator: { language },
    history: { replaceState: (a, b, url) => { log.replace.push(url); location.hash = url; } },
    localStorage: { getItem: (key) => { log.storageReads.push(key); return theme; } },
    addEventListener: (type, fn) => { handlers.window[type] = fn; },
    fetch: async (url, options) => { log.fetch.push([url, options]); return respond ? respond(log.fetch.length) : { ok: true, json: async () => dto() }; },
    setTimeout: () => { log.timers += 1; },
  };
  context.window = context;
  loadCore(context);
  vm.runInNewContext(read('main.js'), context);
  const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((done) => setImmediate(done)); };
  const go = (next) => { location.hash = next; handlers.window.hashchange(); };
  const click = (attrs) => {
    const event = { target: element(attrs), prevented: false, preventDefault() { this.prevented = true; } };
    handlers.root.click(event);
    return event;
  };
  return { log, handlers, root, document, location, settle, go, click, element };
}

test('首次打开：按浏览器语言补全深链、只请求一次公开数据、不写任何存储', async () => {
  const app = boot({ language: 'en-US' });
  assert.match(app.root.innerHTML, /data-state="loading"/);
  await app.settle();
  assert.deepEqual(app.log.fetch, [['./public.json', undefined]]);
  assert.deepEqual(app.log.replace, ['#/en/after/conclusion', '#/en/after/conclusion'].slice(0, app.log.replace.length));
  assert.equal(app.location.hash, '#/en/after/conclusion');
  assert.equal(app.log.replace.length, 1, '只在补全时改写一次，不新增历史记录');
  assert.match(app.root.innerHTML, /data-verdict="after"/);
  assert.equal(app.document.documentElement.lang, 'en');
  assert.equal(app.document.title, 'Conclusion · After fix · Harness Integration · Elpis');
  assert.deepEqual(app.log.storageReads, ['elpis-theme-v2']);
  assert.deepEqual(app.log.themes, []);
  assert.deepEqual(app.log.focus, [], '首次载入不抢焦点');

  const zh = boot({ language: 'zh-CN', theme: 'light' });
  await zh.settle();
  assert.equal(zh.location.hash, '#/zh/after/conclusion');
  assert.deepEqual(zh.log.themes, [['data-theme', 'light']]);
});

test('刷新深链与前进后退：按当前地址重绘，不改写历史，也不重复请求', async () => {
  const app = boot({ hash: '#/zh/before/observe', language: 'en-US' });
  await app.settle();
  assert.deepEqual(app.log.replace, []);
  assert.match(app.root.innerHTML, /data-version="before" data-step="observe"/);
  assert.equal(app.document.documentElement.lang, 'zh-CN');

  app.go('#/zh/before/review');
  assert.match(app.root.innerHTML, /data-step="review"/);
  assert.deepEqual(app.log.focus, ['panel'], '从正文链接进入新步骤后焦点落到面板');
  app.go('#/zh/before/observe');
  assert.match(app.root.innerHTML, /data-step="observe"/);
  app.go('#/en/changed/compare');
  assert.match(app.root.innerHTML, /data-state="incomparable"/);
  assert.equal(app.document.title, 'Comparison · Incomparable · Harness Integration · Elpis');
  app.go('#/zh/nope');
  assert.match(app.root.innerHTML, /data-state="not-found"/);
  assert.deepEqual(app.log.replace, []);
  assert.equal(app.log.fetch.length, 1);

  app.document.activeElement = app.element({ 'data-fk': 'v:after' });
  app.go('#/zh/after/run');
  assert.equal(app.log.focus.at(-1), 'v:after', '用键盘切换版本后焦点留在版本按钮上');
});

test('审核操作只改内存并保持焦点；切换步骤后仍然生效，重新打开页面即恢复', async () => {
  const app = boot({ hash: '#/zh/after/review' });
  await app.settle();
  app.click({ 'data-review': 'before:rejected', 'data-fk': 'r:before:rejected' });
  assert.match(app.root.innerHTML, /data-gate="rejected"/);
  assert.equal(app.log.focus.at(-1), 'r:before:rejected');
  app.go('#/zh/after/compare');
  assert.match(app.root.innerHTML, /data-state="locked-rejected"/);
  app.go('#/zh/after/review');
  app.click({ 'data-review': 'before:pending', 'data-fk': 'r:before:pending' });
  assert.match(app.root.innerHTML, /data-gate="pending"/);
  app.click({ 'data-review': 'all:reset', 'data-fk': 'r:all:reset' });
  assert.match(app.root.innerHTML, /data-gate="approved"/);
  assert.equal(app.log.fetch.length, 1);
  assert.deepEqual(app.log.storageReads, ['elpis-theme-v2']);

  app.click({ 'data-review': 'after:rejected', 'data-fk': 'r:after:rejected' });
  const reopened = boot({ hash: '#/zh/after/review' });
  await reopened.settle();
  assert.match(reopened.root.innerHTML, /data-gate="approved"/);
});

test('数据读取失败时给出失败状态，可重试，不回退到别的数据', async () => {
  const app = boot({ hash: '#/en/after/run', respond: (n) => (n === 1 ? { ok: false, json: async () => ({}) } : { ok: true, json: async () => dto() }) });
  await app.settle();
  assert.match(app.root.innerHTML, /role="alert" data-state="error"/);
  assert.ok(app.root.innerHTML.includes(Core.T.en.errBody.load));
  assert.ok(!app.root.innerHTML.includes('data-verdict'));
  app.click({ 'data-retry': '' });
  await app.settle();
  assert.equal(app.log.fetch.length, 2);
  assert.match(app.root.innerHTML, /data-version="after" data-step="run"/);

  const thrown = boot({ respond: () => { throw new TypeError('blocked'); } });
  await thrown.settle();
  assert.match(thrown.root.innerHTML, /data-state="error"/);
  const wrong = boot({ respond: () => ({ ok: true, json: async () => ({ ...dto(), mode: 'live' }) }) });
  await wrong.settle();
  assert.ok(wrong.root.innerHTML.includes(Core.T.zh.errBody.schema));
});

test('键盘：方向键在版本/步骤/语言内移动焦点，跳转链接只移焦点不改地址', async () => {
  const app = boot({ hash: '#/zh/after/run' });
  await app.settle();
  const links = ['a', 'b', 'c'].map((name) => app.element({ tag: 'a', name }));
  const group = { querySelectorAll: () => links };
  links.forEach((link) => { link.attrs.closest = { '[data-rove]': group }; });
  const press = (key, target) => {
    const event = { key, target, prevented: false, preventDefault() { this.prevented = true; } };
    app.handlers.root.keydown(event);
    return event.prevented;
  };
  assert.equal(press('ArrowRight', links[0]), true);
  assert.equal(app.log.focus.at(-1), 'b');
  assert.equal(press('ArrowLeft', links[0]), true);
  assert.equal(app.log.focus.at(-1), 'c');
  assert.equal(press('ArrowDown', links[2]), true);
  assert.equal(app.log.focus.at(-1), 'a');
  assert.equal(press('End', links[0]), true);
  assert.equal(app.log.focus.at(-1), 'c');
  assert.equal(press('Home', links[2]), true);
  assert.equal(app.log.focus.at(-1), 'a');
  const before = app.log.focus.length;
  assert.equal(press('Enter', links[0]), false, 'Enter 交给浏览器按链接处理');
  assert.equal(press('ArrowRight', app.element({ tag: 'button' })), false);
  assert.equal(app.log.focus.length, before);

  const skip = app.click({ 'data-skip': '' });
  assert.equal(skip.prevented, true);
  assert.equal(app.log.focus.at(-1), 'panel');
  assert.equal(app.location.hash, '#/zh/after/run');

  const html = app.root.innerHTML;
  assert.equal(count(html, 'data-rove'), 3);
  assert.match(html, /<section class="hx-panel" id="panel" tabindex="-1" aria-labelledby="panel-h"/);
  assert.ok(page('#/zh/after/review').includes('role="status" aria-live="polite"'));
  assert.doesNotMatch(html, /<(div|span)[^>]*(onclick|data-review)/, '可操作元素都是原生链接或按钮');
});

/* ---------- 官网入口 ---------- */

test('官网首页与侧栏各有一个入口，默认进中文；指南路由未发布时不出现失效链接', () => {
  const site = readFileSync(join(docs, 'app.js'), 'utf8');
  assert.match(site, /const HARNESS_DEMO = 'harness\/index\.html';/);
  assert.equal(count(site, 'href="${HARNESS_DEMO}#/zh"'), 2);
  // 英文不单列入口，进入后在页内切换；品牌是唯一的返回官网入口。
  assert.equal(count(site, '${HARNESS_DEMO}#/en'), 0);
  const home = page('#/zh/after/conclusion');
  assert.equal(count(home, `href="${Core.SITE_HOME}"`), 1);
  assert.ok(home.includes('data-fk="l:en"'));
  assert.ok(site.includes('合成演示 · SYNTHETIC DEMO'));
  assert.ok(site.includes('不是本机运行'));
  assert.ok(site.includes(`const HARNESS_GUIDE = '${Core.GUIDE.route}';`));
  assert.ok(site.includes('window.DOCS_BUNDLE?.[HARNESS_GUIDE] != null'));
  assert.equal(Core.GUIDE.route, 'guide/harness-integration.md');

  // 入口指向的两个深链都是有效视图，品牌返回指向官网首页。
  for (const lang of Core.LANGS) assert.equal(Core.parseRoute(`#/${lang}`, 'zh').notFound, false);
  assert.ok(existsSync(join(demo, 'index.html')) && existsSync(join(docs, 'index.html')));
  assert.equal(Core.SITE_HOME, '../index.html#index.md');
  assert.match(site, /const HOME = 'index\.md';/);

  // 指南文件存在与否必须和 Demo 里的开关一致：未发布只显示说明文字，发布后才成为链接。
  const published = existsSync(join(docs, Core.GUIDE.route));
  assert.equal(Core.GUIDE.published, published);
  const html = page('#/zh/after/conclusion');
  assert.equal(html.includes(`href="../index.html#${Core.GUIDE.route}"`), published);
  assert.equal(html.includes('data-guide="pending"'), !published);
  // 官网导航由发布测试逐项核对，入口不得把未打包的指南登记进导航。
  const nav = [...site.matchAll(/path: '([^']+\.md)'/g)].map((m) => m[1]);
  assert.equal(nav.includes(Core.GUIDE.route), published);
});

test('看懂页面的引导：背景三步、每步一句问题与分工、修复前后对照直接回答标题', () => {
  for (const lang of Core.LANGS) {
    const t = Core.T[lang];
    const d = dto();
    for (const version of Core.VERSIONS) {
      for (const step of Core.STEPS) {
        const html = page(`#/${lang}/${version}/${step}`);
        // 背景说明在版本切换之前，三点说明挪到正文之后，顶栏的合成标记始终在。
        assert.equal(count(html, 'data-story'), 1);
        assert.equal(count(html, '<span class="hx-story-no"'), 3);
        assert.ok(html.indexOf('data-story') < html.indexOf('class="hx-versions"'));
        assert.ok(html.indexOf('data-caveats') > html.indexOf('id="panel"'));
        assert.ok(html.indexOf('data-synthetic') < html.indexOf('data-story'));
        // 每个步骤都说明它在问什么、由谁回答。
        assert.equal(count(html, 'data-role'), 1);
        assert.ok(html.includes(`<b>${t.stepQ[step]}</b><span>${t.role[step]}</span>`));
        for (const s of Core.STEPS) assert.ok(html.includes(`<span class="hx-step-q">${t.stepQ[s]}</span>`));
      }
    }
    // 背景里的数字和失败回答都取自公开数据，不在代码里另写一份。
    const story = t.story(d.after.summary.count, d.after.summary.thresholdMs, d.before.output);
    const home = page(`#/${lang}/after/conclusion`);
    for (const [title, text] of story) assert.ok(home.includes(`<strong>${title}</strong><p>${text}</p>`));
    assert.equal(t.gloss.length, Core.T.zh.gloss.length);

    // 主线两版：并排给出两次回答，再用一句话回答标题；反例不出现对照，只说明这是假设。
    for (const version of ['before', 'after']) {
      const html = page(`#/${lang}/${version}/conclusion`);
      assert.equal(count(html, 'data-pair'), 1);
      assert.equal(count(html, 'hx-pair-card is-'), 2);
      assert.equal(count(html, ' is-current"'), 1);
      assert.ok(html.includes(`“${d.before.output}”`) && html.includes(`“${d.after.output}”`));
      assert.equal(count(html, 'data-answer'), 1);
      assert.ok(html.indexOf('data-pair') < html.indexOf('data-verdict'));
      assert.ok(html.indexOf('data-verdict') < html.indexOf('data-answer'));
      assert.ok(html.indexOf('data-answer') < html.indexOf('data-claim'));
    }
    assert.ok(page(`#/${lang}/after/conclusion`).includes(t.answer.after(d.after.summary.exceededCount)));
    assert.ok(page(`#/${lang}/before/conclusion`).includes(t.answer.before));
    for (const version of ['unknown', 'missing', 'changed']) {
      const html = page(`#/${lang}/${version}/conclusion`);
      assert.equal(count(html, 'data-pair') + count(html, 'data-answer'), 0);
      assert.ok(html.includes(t.counterIntro[version]));
    }
    // 对照只出现在结论页。
    assert.equal(count(page(`#/${lang}/after/run`), 'data-pair'), 0);
  }
  assert.match(Core.T.zh.answer.after(1), /检查程序坏了，不是服务变慢/);
  assert.match(Core.T.en.answer.after(1), /broken checker, not a slower service/);
});
