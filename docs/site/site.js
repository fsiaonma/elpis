(() => {
  const site = document.querySelector('.site');
  const landing = site.querySelector('[data-sky-src]');
  const language = site.querySelector('.site-tools [lang]');
  const homeLanguage = language.href;
  const guide = document.getElementById('guide-shell');
  const tutorial = document.getElementById('how-to');
  const menu = site.querySelector('.site-nav nav');
  const title = document.title;
  for (const link of site.querySelectorAll('[data-route]')) link.href = link.dataset.route;
  for (const copy of site.querySelectorAll('[data-clip]')) {
    copy.hidden = false;
    copy.onclick = async () => {
      const block = copy.previousElementSibling;
      const shopMessage = block.matches('.shop-brief');
      const text = shopMessage
        ? block.previousElementSibling.textContent + '\n\n' + block.querySelector('p').textContent
        : block.textContent;
      const status = copy.nextElementSibling;
      try {
        await navigator.clipboard.writeText(text);
        copy.classList.add('copied');
        status.textContent = document.documentElement.lang === 'en' ? 'Copied' : '已复制';
      } catch {
        if (shopMessage) {
          block.open = true;
          const range = document.createRange();
          range.setStartBefore(block.previousElementSibling);
          range.setEndAfter(block);
          getSelection().removeAllRanges();
          getSelection().addRange(range);
        } else getSelection().selectAllChildren(block);
        const english = document.documentElement.lang === 'en';
        status.textContent = tutorial
          ? (english ? 'Selected. Copy manually.' : '已选中，请手动复制')
          : (english ? 'Selected' : '已选中');
      }
      setTimeout(() => { copy.classList.remove('copied'); status.textContent = ''; }, 1800);
    };
  }

  if (tutorial) {
    const steps = [...tutorial.querySelectorAll('article')];
    const compare = document.getElementById('compare');
    const resume = document.querySelector('[data-resume]');
    const key = 'elpis-shop-v1-step';
    function restore() {
      try {
        const id = localStorage.getItem(key);
        const i = steps.findIndex(step => step.id === id);
        resume.hidden = i < 1;
        if (i > 0) {
          resume.href = '#' + id;
          resume.querySelector('span').textContent = String(i + 1);
        }
      } catch { resume.hidden = true; }
    }
    function lesson() {
      const hash = location.hash;
      const match = steps.find(step => '#' + step.id === hash);
      const active = match || steps[0];
      if (hash !== '#compare') {
        for (const item of steps) item.hidden = item !== active;
        tutorial.querySelector('[aria-current]')?.removeAttribute('aria-current');
        tutorial.querySelector('.shop-steps a[href="#' + active.id + '"]').setAttribute('aria-current', 'step');
      }
      language.href = homeLanguage + hash;
      if (match) {
        try { localStorage.setItem(key, active.id); } catch { /* optional */ }
        restore();
        active.focus({preventScroll:true});
        tutorial.querySelector('.shop-body').scrollIntoView();
      } else if (hash === '#compare') {
        compare.open = true;
        compare.scrollIntoView();
      } else window.scrollTo(0, 0);
    }
    restore();
    window.addEventListener('hashchange', lesson);
    lesson();
    return;
  }

  let guideState = 'idle';
  let sky = false;
  function route() {
    const hash = location.hash;
    if (/^#how-to(-[1-9])?$/.test(hash)) {
      const target = menu.querySelector('a[href$="tutorial/index.html"]').href;
      location.replace(target + (hash === '#how-to' ? '' : hash));
      return;
    }
    const docs = guide && !!hash && hash !== '#applications';
    landing.hidden = !!docs;
    const active = menu.querySelector(docs ? '[data-route]' : 'a:first-child');
    menu.querySelector('[aria-current]')?.removeAttribute('aria-current');
    active.setAttribute('aria-current', 'page');
    language.href = docs ? './en/index.html' : homeLanguage;
    if (guide) {
      document.documentElement.classList.toggle('guide-open', docs);
      guide.hidden = !docs || guideState !== 'ready';
      document.documentElement.classList.toggle('guide-pending', docs && guide.hidden);
    }
    if (!docs) {
      document.title = title;
      if (!sky) {
        const script = document.createElement('script');
        script.src = landing.dataset.skySrc;
        document.body.append(script);
        sky = true;
      }
      return;
    }
    if (guideState !== 'idle') return;
    guideState = 'loading';
    const required = [];
    // Load in parallel, keeping local scripts in order. Fonts and highlighting are optional.
    for (const element of document.getElementById('guide-assets').content.children) {
      const resource = element.cloneNode(true);
      if (resource.matches('script[src]:not([async]), link[rel="stylesheet"]:not([media])')) {
        if (resource.tagName === 'SCRIPT') resource.async = false;
        required.push(new Promise((resolve, reject) => {
          resource.onload = resolve;
          resource.onerror = reject;
        }));
      }
      document.head.append(resource);
    }
    Promise.all(required).then(() => {
      guideState = 'ready';
      // Recheck the current hash before measuring the sidebar or scrolling to an anchor.
      route();
      guide.dispatchEvent(new Event('guide-ready'));
    }, () => {
      guideState = 'failed';
      document.querySelector('#loading-guide [role="status"]').textContent = '文档加载失败，请刷新重试。';
    });
  }
  window.addEventListener('hashchange', route);
  route();
})();
