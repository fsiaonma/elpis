import { readerHeader } from '../site/render.mjs';
import { writeFile } from 'node:fs/promises';
import marked from '../vendor/marked-17.0.1.js';

const esc = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const title = md => md.match(/^# (.+)$/m)?.[1] || 'Elpis';
const slug = html => html.replace(/<[^>]+>/g, '').trim().toLowerCase()
  .replace(/\s+/g, '-').replace(/[^\w\u4e00-\u9fa5$-]/g, '');

export async function buildReader(bundle, chapters, homepage, siteStyle) {
  const pages = new Set([...chapters, 'guide/collaboration.md', 'guide/capability-reference.md', 'guide/maintenance-reference.md']);
  const targets = new Set(pages);
  const overview = [
    ['architecture', '编程助手与应用内 Agent', 'guide/collaboration.md'],
    ['maintenance', '编程助手如何验证一次改动', 'guide/ai-maintenance.md'],
    ['core', '普通服务与 Agent Skill 共用业务规则', 'guide/core.md'],
  ].map(([name, label, doc]) => {
    const id = 'index.md#fig-' + name;
    targets.add(id);
    return `<h3 id="${id}"><a href="#${doc}">${label}</a></h3>
<picture>
  <source media="(max-width: 700px)" srcset="assets/${name}-compact.svg">
  <img src="assets/${name}.svg" alt="${label}" loading="lazy">
</picture>`;
  }).join('\n');
  const articles = [...pages].map(file => {
    const html = marked.parse(bundle[file])
      .replaceAll('<a href="https://github.com/', '<a target="_blank" rel="noopener noreferrer" href="https://github.com/')
      .replace(/<h([1-3])>(.*?)<\/h\1>/g, (_, level, label) => {
      const name = file + '#' + slug(label);
      let key = name;
      for (let i = 1; targets.has(key); i++) key = name + '-' + i;
      targets.add(key);
      return `<h${level} id="${key}">${label}</h${level}>`;
    });
    return `<article id="${file}"><a href="#contents">返回目录</a> · <a href="../${file}">Markdown 原文</a>${html}${file === 'index.md' ? overview : ''}</article>`;
  });
  const links = [...pages].map(file => `<li><a href="#${file}">${esc(title(bundle[file]))}</a></li>`);
  const extra = Object.keys(bundle).filter(f => !pages.has(f) && f !== 'changelog.md').sort()
    .map(f => `<li id="${f}"><a href="../${f}">${esc(title(bundle[f]))}</a></li>`);
  const body = articles.join('\n').replace(/href="(?:https:\/\/fsiaonma\.github\.io\/elpis\/)?#([^"]+\.md(?:#[^"]*)?)"/g,
    (_, href) => {
      const decoded = decodeURIComponent(href);
      const file = decoded.split('#')[0];
      if (targets.has(decoded)) return `href="#${esc(decoded)}"`;
      if (pages.has(file)) return `href="#${esc(file)}"`;
      return file === 'changelog.md' ? 'href="#changelog.md"' : `href="../${esc(file)}"`;
    }).replace(/(src|srcset)="(?:\.\/)?assets\//g, '$1="../assets/');
  const content = `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Elpis 中文指南 · 静态阅读</title>
<meta name="description" content="无需脚本即可阅读 Elpis 的安装、完整代码、已有项目接入与业务验收示例。">
<link rel="icon" href="../assets/favicon.svg">
<link rel="stylesheet" href="../site/site.css?v=${siteStyle}">
<style>
:root { color-scheme: light dark; --line: #8893ab66; --panel: light-dark(#f0f4fe,#172235); }
html { scroll-padding-top: var(--site-nav-height); }
body { margin: 0; color: light-dark(#16213a,#e4edff); background: light-dark(#fff,#090e19); font: 16px/1.8 system-ui,sans-serif; }
main { margin: 2rem auto; padding: 0 1.2rem; max-width: 52rem; overflow-wrap: anywhere; }
a { color: light-dark(#154ac9,#8ac2ff); text-underline-offset: .18em; }
pre, table { display: block; overflow-x: auto; background: var(--panel); border-radius: .65rem; }
pre { padding: 1rem; font-size: .9rem; line-height: 1.6; }
pre .language-text { white-space: pre-wrap; overflow-wrap: anywhere; }
table { border-collapse: collapse; font-size: .92rem; }
td, th { min-width: 6em; padding: .6rem .75rem; vertical-align: top; text-align: left; border: 1px solid var(--line); }
:is(td, th):not(:first-child) { min-width: 9em; }
article { margin: 4rem 0; border-top: 1px solid var(--line); padding-top: 1rem; }
img { max-width: 100%; height: auto; }
ul.index { list-style: none; margin: 1.5rem 0; padding: 0; }
.index li { break-inside: avoid; border-bottom: 1px solid var(--line); }
.index a { display: block; padding: .6rem 0; text-decoration: none; line-height: 1.6; text-wrap: balance; }
.index a:hover { text-decoration: underline; }
h1, h2, h3 { line-height: 1.35; text-wrap: balance; }
:is(h1,h2,h3,article)[id] { scroll-margin-top: 1rem; }
blockquote { margin-inline: 0; padding-left: 1rem; border-left: 3px solid var(--line); }
@media (min-width:720px) { ul.index { columns: 2; column-gap: 2.5rem; } }
@media (max-width:719px) {
  main { margin: 1.25rem auto; padding: 0 1rem; }
  h1 { font-size: 1.65rem; }
  h2 { font-size: 1.3rem; }
  ul, ol { padding-left: 1.4em; }
  pre { font-size: .82rem; padding: .8rem; }
  td, th { padding: .55rem; }
}
</style></head>
<body>
${readerHeader(false)}
<main id="contents"><h1>Elpis 中文指南</h1>
<p><a href="../index.html#index.md">交互版</a> · <a href="../en/index.html">English</a> · <a href="#sources">全部原文</a></p>
<p>以下核心教程可在浏览器中直接查找。按 Ctrl+F 或 ⌘F 搜索命令和错误码。</p>
<ul class="index">${links.join('\n')}</ul>
${body}
<h2 id="sources">更多 Markdown 原文</h2>
<ul class="index">${extra.join('\n')}<li id="changelog.md"><a href="https://github.com/fsiaonma/elpis/blob/main/CHANGELOG.md" target="_blank" rel="noopener noreferrer">更新日志</a></li></ul>
</main></body></html>
`;
  await writeFile(new URL('index.html', import.meta.url), content);
  const urls = ['', 'read/', 'en/', 'en/home/', 'applications/', 'en/applications/', 'tutorial/', 'en/tutorial/'].map(page => `  <url><loc>${esc(new URL(page, homepage).href)}</loc></url>`);
  await writeFile(new URL('../sitemap.xml', import.meta.url),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
}
