(() => {
  const articles = [...document.querySelectorAll('article')];
  const links = [...document.querySelectorAll('#chapters a')];
  const search = document.querySelector('#search');
  const status = document.querySelector('#status');

  function filter() {
    const term = search.value.toLowerCase().trim();
    let count = 0;
    articles.forEach((article, i) => {
      links[i].hidden = ![article.dataset.title, article.textContent].join(' ').toLowerCase().includes(term);
      if (!links[i].hidden) count++;
    });
    status.textContent = !term ? '' : count ? count + ' matching chapters' : 'No results. Try “agent” or “445”.';
    return count;
  }

  function openChapter() {
    const current = articles.find(a => a.id === location.hash.slice(1)) || articles[0];
    articles.forEach((a, i) => {
      a.hidden = a !== current;
      if (a === current) links[i].setAttribute('aria-current', 'page');
      else links[i].removeAttribute('aria-current');
    });
    document.title = current.dataset.title + ' · Elpis';
    document.querySelector('#language').href = '../index.html#' + current.id;
    search.value = '';
    filter();
    // Reveal the selected chapter without moving the article or the page header.
    const active = links[articles.indexOf(current)];
    const nav = active.parentElement;
    if (nav.scrollWidth > nav.clientWidth) {
      nav.scrollLeft += active.getBoundingClientRect().left - nav.getBoundingClientRect().left;
    } else {
      const bounds = nav.parentElement.getBoundingClientRect();
      const item = active.getBoundingClientRect();
      if (item.bottom > bounds.bottom || item.top < bounds.top) nav.parentElement.scrollTop += item.top - bounds.top;
    }
    if (location.hash) current.scrollIntoView();
  }

  search.addEventListener('input', filter);
  search.addEventListener('keydown', event => {
    if (event.key === 'Enter' && filter()) {
      const first = links.find(a => !a.hidden);
      if (first.hash === location.hash) openChapter();
      else location.hash = first.hash;
    }
  });
  window.addEventListener('hashchange', openChapter);
  const steps = document.querySelector('.project-steps');
  const copyAll = document.createElement('button');
  copyAll.type = 'button';
  copyAll.textContent = 'Copy all four steps';
  copyAll.addEventListener('click', async () => {
    const text = [...steps.querySelectorAll('pre code')].map(el => el.textContent.trimEnd()).join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      copyAll.textContent = 'Copied';
      setTimeout(() => { copyAll.textContent = 'Copy all four steps'; }, 1600);
    } catch {
      window.prompt('Copy all four steps',text);
    }
  });
  steps.prepend(copyAll);
  for (const pre of document.querySelectorAll('pre')) {
    const button = document.createElement('button');
    button.textContent = 'Copy';
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(pre.querySelector('code').textContent);
        button.textContent = 'Copied';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(pre.querySelector('code'));
        const selection = getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        button.textContent = 'Selected';
      }
      setTimeout(() => { button.textContent = 'Copy'; }, 1600);
    });
    pre.append(button);
  }
  openChapter();
})();
