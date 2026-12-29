import { applications, renderProjectLogo } from './apps.mjs';

// Static markup also serves browsers without JS. Paths are relative for file:// previews.
const icons = {
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  out: 'M5 19 19 5M6 5h13v13',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z',
  copy: 'M9 9h12v12H9zM15 5V3H3v12h2',
  right: 'M9 5l7 7-7 7',
  pause: 'M8 5v14M16 5v14',
  play: 'M7 4v16l12-8z',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  tick: 'M4 12l5 5L20 6',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
};
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
const github = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.03c-3.34.73-4.04-1.61-4.04-1.61a3.18 3.18 0 0 0-1.33-1.76c-1.09-.74.08-.73.08-.73a2.52 2.52 0 0 1 1.84 1.24 2.56 2.56 0 0 0 3.5 1 2.56 2.56 0 0 1 .76-1.61c-2.67-.3-5.47-1.33-5.47-5.93a4.64 4.64 0 0 1 1.24-3.22 4.3 4.3 0 0 1 .12-3.18s1.01-.32 3.3 1.23a11.38 11.38 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23a4.3 4.3 0 0 1 .12 3.18 4.64 4.64 0 0 1 1.24 3.22c0 4.61-2.81 5.62-5.48 5.92a2.87 2.87 0 0 1 .82 2.23v3.3c0 .32.22.7.83.58A12 12 0 0 0 12 .5Z"/></svg>';
const repo = 'https://github.com/fsiaonma/elpis';

function header() {
  return `<header class="site-nav wrap">
  <a class="wordmark" href="./index.html"><img src="./assets/favicon.svg" alt="" width="34" height="34">Elpis</a>
  <nav aria-label="主导航">
    <a aria-current="page" href="./index.html">首页</a>
    <a href="#index.md">文档</a>
    <a href="#applications">Applications</a>
  </nav>
  <div class="site-tools">
    <a href="./en/index.html" lang="en" aria-label="English">${icon('globe')} EN</a>
    <a href="${repo}" aria-label="GitHub">${github} <span>GitHub</span>${icon('out')}</a>
  </div>
</header>`;
}

function hero(version) {
  return `<section class="cosmos">
  <canvas data-sky hidden aria-hidden="true"></canvas>
  <div class="intro wrap">
    <a class="new-version" href="#changelog.md"><i></i>v${version} <span>更新日志</span>${icon('right')}</a>
    <h1>Elpis</h1>
    <p class="pitch">面向 AI 编程助手的全栈框架</p>
    <p class="explain">用 TypeScript 构建传统系统与 AI 应用。让编程助手读懂业务规则，找出受影响的代码，验证每一次改动。</p>
    <div class="go">
      <a href="#guide/quick-start.md">快速开始 ${icon('arrow')}</a>
      <a href="#applications">${icon('grid')} Applications</a>
    </div>
    <div class="command"><code>npm i @fsiaonma/elpis</code><button type="button" data-clip hidden aria-label="复制安装命令">${icon('copy')}${icon('tick')}</button><span role="status"></span></div>
  </div>
  <div class="orbit wrap" data-sky-controls hidden>
    <button type="button" data-next data-galaxy="旋涡星系" data-nebula="初生星云" aria-label="切换星空"><span aria-live="polite">旋涡星系</span>${icon('right')}</button>
    <button type="button" data-pause="暂停星空" data-play="播放星空" aria-label="暂停星空">${icon('pause')}${icon('play')}</button>
  </div>
</section>`;
}

function gallery() {
  const cards = applications.map(app => `<a class="app-card" href="${app.href}" target="_blank" rel="noopener noreferrer">
    <img class="preview" src="./site/previews/${app.id}.webp" width="800" height="500" loading="lazy" decoding="async" alt="">
    <div class="app-title">${renderProjectLogo(app.logo)}<div><h3>${app.en}</h3><p>${app.name}</p></div>${icon('out')}</div>
    <p class="purpose">${app.purpose}</p>
  </a>`);
  return `<section class="wrap showcase" id="applications">
  <div class="section-head"><h2>Applications</h2></div>
  <div class="app-grid">${cards.join('\n')}</div>
</section>`;
}

export async function renderSite(html, version, assetVersion) {
  const style = await assetVersion('site/site.css');
  const script = await assetVersion('site/site.js');
  const sky = await assetVersion('site/sky.js');
  const markup = `<link rel="stylesheet" href="./site/site.css?v=${style}">
<div class="site" data-sky-src="./site/sky.js?v=${sky}">
${header()}
<div role="main">
${hero(version)}
${gallery()}
</div>
<footer class="wrap">Elpis · MIT <a href="./read/index.html">静态指南</a></footer>
</div>
<script src="./site/site.js?v=${script}"></script>`;
  return html.replace(/<!-- landing -->[\s\S]*?<!-- \/landing -->/, () => `<!-- landing -->\n${markup}\n<!-- /landing -->`);
}
