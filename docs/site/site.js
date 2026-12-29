(() => {
  const site = document.querySelector('.site');
  const guide = document.getElementById('guide-shell');
  const title = document.title;
  for (const link of site.querySelectorAll('[data-route]')) link.href = link.dataset.route;
  const copy = site.querySelector('[data-clip]');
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

  let loaded = false;
  let sky = false;
  function route() {
    const docs = guide && !!location.hash && location.hash !== '#applications';
    site.hidden = !!docs;
    if (guide) guide.hidden = !docs;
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
    if (loaded) return;
    loaded = true;
    // Insert in dependency order, without fetching any of these on the landing page.
    const assets = document.getElementById('guide-assets').content;
    for (const element of assets.children) {
      const resource = element.cloneNode(true);
      if (resource.tagName === 'SCRIPT' && !resource.hasAttribute('async')) resource.async = false;
      document.head.append(resource);
    }
  }
  window.addEventListener('hashchange', route);
  route();
})();
