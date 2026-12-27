// Show links only in a publisher's cross-origin iframe. A same-origin iframe
// (our own launcher or preview) has a frameElement, even without a referrer.
(() => {
  if (window.parent === window || window.frameElement) return;
  const game = location.pathname.split('/')[2];
  if (!game) return;

  const style = document.createElement('style');
  style.textContent = `
    [data-embed-return] {
      width:100%; max-width:360px; margin:12px auto 0; padding-top:6px;
      display:flex; flex-wrap:wrap; flex-shrink:0; justify-content:center; align-items:center;
      gap:0 6px; border-top:1px solid #dbe3ff35; box-sizing:border-box;
    }
    [data-embed-return] a {
      display:inline-flex; align-items:center; justify-content:center; gap:5px;
      min-height:40px; padding:0 6px; border-radius:9px; color:#f3f5ff;
      font:650 13px/1.25 system-ui,sans-serif; letter-spacing:0; text-decoration:none;
      touch-action:manipulation;
    }
    [data-embed-return] a:first-child {color:#aaf7df}
    [data-embed-return] a:hover, [data-embed-return] a:focus-visible {background:#d6e5ff25}
    [data-embed-return] a:focus-visible {outline:2px solid #ffeb97; outline-offset:1px}
    [data-embed-return] img {width:18px; height:18px; border-radius:5px}
    @media (max-width:340px) {
      [data-embed-return] a {font-size:12px; padding:0 4px}
    }
  `;

  window.tappzoEmbedReturn = panel => {
    if (panel.querySelector('[data-embed-return]')) return;
    if (!style.isConnected) document.head.append(style);
    const links = document.createElement('nav');
    links.dataset.embedReturn = '';
    links.setAttribute('aria-label', 'Play on Tappzo');
    for (const [path, text] of [['/daily-games/', 'Daily games'], ['/', 'More on Tappzo']]) {
      const a = document.createElement('a');
      const url = new URL(path, location.origin);
      url.searchParams.set('via', 'embed');
      url.searchParams.set('game', game);
      if (path === '/') url.hash = 'games';
      a.href = url.href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer nofollow';
      a.setAttribute('aria-label', text + ' (opens in a new tab)');
      if (path === '/') {
        const logo = new Image(18, 18);
        logo.alt = '';
        logo.src = '/images/brand-icon.webp';
        a.append(logo);
      }
      a.append(text + ' ↗');
      links.append(a);
    }
    panel.append(links);
  };
})();
