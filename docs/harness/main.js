/*
 * Elpis Harness 五项目联动 · 静态交互 Demo（页面接线）。
 * 只读取同目录的 public.json；不写存储、不访问其他地址。
 */
(function () {
  'use strict';

  const Core = window.HarnessDemo;
  const root = document.getElementById('app');
  const state = { status: 'loading', dto: null, error: null, review: Core.defaultReview() };

  // 跟随官网已选的明暗主题（只读）。
  try {
    const theme = window.localStorage.getItem('elpis-theme-v2');
    if (theme === 'light' || theme === 'dark') document.documentElement.setAttribute('data-theme', theme);
  } catch (_) { /* 读不到就用默认深色 */ }

  const fallbackLang = () => (/^zh/i.test(navigator.language || '') ? 'zh' : 'en');

  function currentRoute() {
    const route = Core.parseRoute(location.hash, fallbackLang());
    // 补全省略的片段，不新增历史记录，后退不会被困住。
    if (route.redirect) history.replaceState(null, '', route.canonical);
    return route;
  }

  function render(options) {
    const route = currentRoute();
    const active = document.activeElement;
    const focusKey = (options && options.focusKey) || (active && active.getAttribute ? active.getAttribute('data-fk') : null);
    root.innerHTML = Core.renderApp(state, route);
    document.documentElement.lang = Core.T[route.lang].htmlLang;
    document.title = Core.pageTitle(state, route);
    // Each render rebuilds the step list. Only scroll its horizontal mobile strip.
    const steps = root.querySelector('.hx-steps ol');
    const current = steps?.querySelector('[aria-current]');
    if (current && steps.scrollWidth > steps.clientWidth) {
      steps.scrollLeft = current.getBoundingClientRect().left - steps.getBoundingClientRect().left - 4;
    }
    const keep = focusKey ? root.querySelector(`[data-fk="${focusKey}"]`) : null;
    if (keep) { keep.focus(); return; }
    if (options && options.toPanel) {
      const panel = root.querySelector('#panel');
      if (panel) panel.focus();
    }
  }

  async function load() {
    state.status = 'loading';
    state.error = null;
    render();
    try {
      const response = await fetch('./public.json');
      if (!response.ok) throw new Error('load');
      state.dto = Core.validate(await response.json());
      state.status = 'ready';
    } catch (error) {
      state.dto = null;
      state.status = 'error';
      state.error = error && error.code === 'schema' ? 'schema' : 'load';
    }
    render();
  }

  window.addEventListener('hashchange', () => render({ toPanel: true }));

  root.addEventListener('click', (event) => {
    const target = event.target;
    if (!target || !target.closest) return;

    const skip = target.closest('[data-skip]');
    if (skip) {
      // 跳转链接只移动焦点，不改动路由。
      event.preventDefault();
      const panel = root.querySelector('#panel') || root.querySelector('.hx-main');
      if (panel) panel.focus();
      return;
    }

    const review = target.closest('[data-review]');
    if (review) {
      state.review = Core.applyReview(state.review, review.getAttribute('data-review'));
      render({ focusKey: review.getAttribute('data-fk') });
      return;
    }

    if (target.closest('[data-retry]')) { load(); return; }

    const copy = target.closest('[data-copy]');
    if (copy && navigator.clipboard && navigator.clipboard.writeText) {
      const label = copy.textContent;
      navigator.clipboard.writeText(copy.getAttribute('data-copy')).then(() => {
        copy.textContent = copy.getAttribute('data-copied');
        setTimeout(() => { copy.textContent = label; }, 1200);
      }).catch(() => {});
    }
  });

  // 版本、步骤、语言三组链接支持方向键移动焦点；Enter 照常打开。
  root.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    const edge = event.key === 'Home' || event.key === 'End';
    if (!step && !edge) return;
    const target = event.target;
    const group = target && target.closest ? target.closest('[data-rove]') : null;
    if (!group || !target.matches('a')) return;
    const links = Array.from(group.querySelectorAll('a'));
    const index = links.indexOf(target);
    const next = edge
      ? links[event.key === 'Home' ? 0 : links.length - 1]
      : links[(index + step + links.length) % links.length];
    if (next) { event.preventDefault(); next.focus(); }
  });

  load();
})();
