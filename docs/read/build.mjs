import { writeFile } from 'node:fs/promises';
import marked from '../vendor/marked-17.0.1.js';

const esc = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const title = md => md.match(/^# (.+)$/m)?.[1] || 'Elpis';
const slug = html => html.replace(/<[^>]+>/g, '').trim().toLowerCase()
  .replace(/\s+/g, '-').replace(/[^\w\u4e00-\u9fa5$-]/g, '');

export async function buildReader(bundle, chapters, homepage) {
  const pages = new Set([...chapters, 'guide/collaboration.md', 'guide/capability-reference.md', 'guide/maintenance-reference.md']);
  const targets = new Set(pages);
  const articles = [...pages].map(file => {
    const html = marked.parse(bundle[file]).replace(/<h([1-3])>(.*?)<\/h\1>/g, (_, level, label) => {
      const name = file + '#' + slug(label);
      let key = name;
      for (let i = 1; targets.has(key); i++) key = name + '-' + i;
      targets.add(key);
      return `<h${level} id="${key}">${label}</h${level}>`;
    });
    return `<article id="${file}"><a href="#contents">返回目录</a> · <a href="../${file}">Markdown 原文</a>${html}</article>`;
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
    }).replace(/src="(?:\.\/)?assets\//g, 'src="../assets/');
  const content = `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Elpis 中文指南 · 静态阅读</title>
<meta name="description" content="无需脚本即可阅读 Elpis 的安装、完整代码、已有项目接入与业务验收示例。">
<link rel="icon" href="../assets/favicon.svg">
<style>
:root{color-scheme:light dark}body{font:16px/1.8 system-ui,sans-serif;margin:2rem auto;padding:0 1.2rem;max-width:52rem;overflow-wrap:anywhere}
a{color:light-dark(#154ac9,#8ac2ff)}pre,table{display:block;overflow:auto;padding:1rem;background:light-dark(#f0f4fe,#172235);border-radius:.65rem}
pre{line-height:1.55}table{border-collapse:collapse}td,th{padding:.5rem;text-align:left;border:1px solid #8893ab66}article{margin:4rem 0;border-top:1px solid #8893ab66;padding-top:1rem}img{max-width:100%}
@media(min-width:720px){ul.index{columns:2}}li{break-inside:avoid}h1,h2{line-height:1.35}
</style></head>
<body><main id="contents"><h1>Elpis 中文指南</h1>
<p><a href="../index.html#index.md">交互版</a> · <a href="../en/index.html">English</a> · <a href="#sources">全部原文</a></p>
<p>以下核心教程可在浏览器中直接查找。按 Ctrl+F 或 ⌘F 搜索命令和错误码。</p>
<ul class="index">${links.join('\n')}</ul>
${body}
<h2 id="sources">更多 Markdown 原文</h2>
<ul class="index">${extra.join('\n')}<li id="changelog.md"><a href="https://github.com/fsiaonma/elpis/blob/main/CHANGELOG.md">更新日志</a></li></ul>
</main></body></html>
`;
  await writeFile(new URL('index.html', import.meta.url), content);
  const urls = ['', 'read/', 'en/', 'en/home/', 'applications/', 'en/applications/', 'harness-lab/', 'en/harness-lab/'].map(page => `  <url><loc>${esc(new URL(page, homepage).href)}</loc></url>`);
  await writeFile(new URL('../sitemap.xml', import.meta.url),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
}
