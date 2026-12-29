(() => {
  const site = document.querySelector('.site');
  const guide = document.getElementById('guide-shell');
  const title = document.title;
  for (const link of site.querySelectorAll('[data-route]')) link.href = link.dataset.route;
  for (const copy of site.querySelectorAll('[data-clip]')) {
    copy.hidden = false;
    copy.onclick = async () => {
      const code = copy.previousElementSibling;
      const status = copy.nextElementSibling;
      try {
        await navigator.clipboard.writeText(code.textContent);
        copy.classList.add('copied');
        status.textContent = document.documentElement.lang === 'en' ? 'Copied' : '已复制';
      } catch {
        getSelection().selectAllChildren(code);
        status.textContent = document.documentElement.lang === 'en' ? 'Selected' : '已选中';
      }
      setTimeout(() => { copy.classList.remove('copied'); status.textContent = ''; }, 1800);
    };
  }

  let guideState = 'idle';
  let sky = false;
  function route() {
    const docs = guide && !!location.hash && location.hash !== '#applications';
    site.hidden = !!docs;
    if (guide) {
      guide.hidden = !docs || guideState !== 'ready';
      document.documentElement.classList.toggle('guide-pending', docs && guide.hidden);
    }
    if (!docs) {
      document.title = title;
      if (!sky) {
        const script = document.createElement('script');
        script.src = site.dataset.skySrc;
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
