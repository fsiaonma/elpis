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
      const text = block.textContent;
      const status = copy.nextElementSibling;
      try {
        await navigator.clipboard.writeText(text);
        copy.classList.add('copied');
        status.textContent = document.documentElement.lang === 'en' ? 'Copied' : '已复制';
      } catch {
        getSelection().selectAllChildren(block);
        const english = document.documentElement.lang === 'en';
        status.textContent = tutorial
          ? (english ? 'Selected. Copy manually.' : '已选中，请手动复制')
          : (english ? 'Selected' : '已选中');
      }
      setTimeout(() => { copy.classList.remove('copied'); status.textContent = ''; }, 1800);
    };
  }

  if (tutorial) {
    const tunnel = tutorial.querySelector('[data-tunnel]');
    if (tunnel) {
      const port = tunnel.querySelector('input');
      const code = tunnel.querySelector('.lab-command code');
      const button = tunnel.querySelector('[data-clip]');
      const template = code.textContent;
      port.oninput = () => {
        const valid = port.validity.valid && /^[1-9][0-9]{0,4}$/.test(port.value);
        code.textContent = template.replace('PORT', valid ? port.value : 'PORT');
        button.disabled = !valid;
        tunnel.querySelector('[role=status]').textContent = '';
      };
      port.oninput();
    }
    const en = document.documentElement.lang === 'en';
    const steps = [...tutorial.querySelectorAll('article')];
    const links = [...tutorial.querySelectorAll('.shop-steps a')];
    const pane = tutorial.querySelector('.shop-content');
    const select = tutorial.querySelector('select');
    const moves = tutorial.querySelectorAll('[data-move]');
    // Preserve links shared from older editions of the tutorial.
    const previous = {
      '#how-to-3':'rules', '#how-to-4':'handoff', '#how-to-5':'agent', '#how-to-6':'trace',
      '#how-to-7':'handoff', '#how-to-8':'rules', '#how-to-9':'rollback', '#how-to-vendor':'agent',
      '#how-to-infra':'deploy', '#how-to-replicas':'deploy', '#how-to-scope':'trace',
      '#how-to-repair':'upgrade', '#how-to-slow':'trace'
    };
    if (Object.hasOwn(previous,location.hash)) history.replaceState(null, '', '#how-to-'+previous[location.hash]);
    let current = -1;
    function lesson() {
      const index = Math.max(0, steps.findIndex(step => '#' + step.id === location.hash));
      if (current === index) return;
      current = index;
      steps.forEach((step,i) => {
        step.hidden = i !== index;
        if (i === index) links[i].setAttribute('aria-current','step');
        else links[i].removeAttribute('aria-current');
      });
      select.selectedIndex = index;
      moves[0].disabled = index === 0;
      moves[1].disabled = index === steps.length - 1;
      tutorial.querySelector('.shop-progress').textContent = steps[index].dataset.progress;
      tutorial.querySelector('.shop-shortcut').hidden = steps[index].id === 'how-to-handoff';
      const nav = links[index].parentElement;
      const top = links[index].getBoundingClientRect().top - nav.getBoundingClientRect().top;
      const bottom = top + links[index].offsetHeight;
      if (top < -1) nav.scrollTop += top;
      else if (bottom > nav.clientHeight+1) nav.scrollTop += bottom-nav.clientHeight;
      language.href = homeLanguage + location.hash;
      pane.scrollTop = 0;
    }
    // The fragment is a shareable address. Only the reading pane changes position.
    function navigate(index) {
      if (index === current || !steps[index]) return;
      history.pushState(null, '', '#' + steps[index].id);
      lesson();
    }
    for (const link of tutorial.querySelectorAll('a[href^="#how-to-"]')) link.onclick = event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      navigate(steps.findIndex(step => '#' + step.id === link.hash));
    };
    const editor = tutorial.querySelector('.project-dialog');
    if (typeof editor.showModal === 'function') {
      const open = tutorial.querySelector('[data-project]');
      const form = editor.querySelector('form');
      const fields = [...form.querySelectorAll('[name]')];
      const bindings = [...tutorial.querySelectorAll('[data-own]')].map(node => [node,node.textContent]);
      let active = null;
      function update(values) {
        active = values;
        for (const [node,original] of bindings) {
          node.textContent = values ? node.dataset.own.replace(/\{(idea|rule|change)\}/g,(_,key)=>values[key]) : original;
        }
        for (const detail of tutorial.querySelectorAll('details')) detail.open = false;
        editor.close();
        navigate(0);
        pane.scrollTop = 0;
      }
      open.hidden = false;
      open.onclick = () => {
        form.reset();
        for (const field of fields) {
          field.setCustomValidity('');
          if (active) field.value = active[field.name];
        }
        editor.showModal();
      };
      editor.querySelector('[data-dismiss]').onclick = () => editor.close();
      editor.querySelector('[data-example]').onclick = () => update(null);
      for (const field of fields) field.oninput = () => field.setCustomValidity('');
      form.onsubmit = event => {
        event.preventDefault();
        const values = {};
        for (const field of fields) {
          const value = field.value.trim().replace(/\s+/g,' ').replace(/[.。]+$/,'').trim();
          if (!value) {
            field.setCustomValidity(en ? 'Describe the feature or rule.' : '请写下具体需求。');
            field.reportValidity();
            return;
          }
          values[field.name] = value;
        }
        update(values);
      };
    }
    select.onchange = () => navigate(select.selectedIndex);
    for (const button of moves) button.onclick = () => navigate(current + Number(button.dataset.move));
    window.addEventListener('popstate',lesson);
    window.addEventListener('hashchange',lesson);
    tutorial.querySelector('.shop-controls').hidden = false;
    site.classList.add('in-session');
    lesson();
    return;
  }

  let guideState = 'idle';
  let sky = false;
  function route() {
    const hash = location.hash;
    if (/^#how-to(-[a-z1-9]+)?$/.test(hash)) {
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
