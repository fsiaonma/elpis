(() => {
  const dialog = document.querySelector('.app-viewer');
  if (!dialog?.showModal) return;

  const body = dialog.querySelector('.viewer-body');
  const status = body.querySelector('[role="status"]');
  const close = () => dialog.close();
  dialog.querySelector('button').addEventListener('click', close);
  window.addEventListener('hashchange', close);
  window.addEventListener('pagehide', close);

  for (const card of document.querySelectorAll('.app-card[data-demo]')) {
    card.setAttribute('aria-haspopup', 'dialog');
    card.addEventListener('click', event => {
      // Keep normal browser shortcuts and the static project link.
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const frame = document.createElement('iframe');
      frame.title = card.querySelector('h3').textContent;
      frame.src = card.dataset.demo;
      frame.referrerPolicy = 'no-referrer';
      frame.allowFullscreen = true;
      dialog.querySelector('#app-name').textContent = frame.title;
      dialog.querySelector('[data-project]').href = card.href;
      dialog.querySelector('[data-open]').href = frame.src;
      status.hidden = false;
      frame.addEventListener('load', () => {
        status.hidden = true;
        // On Pages, demos share our origin. Keys inside a frame don't bubble
        // to the parent dialog. Leave Escape to the demo's own modal first.
        const doc = frame.contentDocument;
        doc?.defaultView.addEventListener('keydown', e => {
          if (e.key === 'Escape' && !e.defaultPrevented && !doc.fullscreenElement && !doc.querySelector('dialog[open]')) close();
        });
      });
      dialog.addEventListener('close', () => frame.remove(), { once: true });
      card.focus({ preventScroll: true });
      dialog.showModal();
      body.append(frame);
    });
  }
})();
