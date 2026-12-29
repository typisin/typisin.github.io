// /play/ is the internal board. Open the full page for standalone visits,
// and give external frames a user-initiated link without navigating the host.
(() => {
  const link = document.querySelector('.onsite-link');
  const board = link.nextElementSibling;
  const game = link.dataset.game;
  function insideTappzo() {
    if (window === window.top) return false;
    try {
      // Check the entire frame chain, including a Tappzo page inside another site.
      for (let ancestor = parent; ; ancestor = ancestor.parent) {
        if (ancestor.location.origin !== location.origin) return false;
        if (ancestor === top) return true;
      }
    } catch {
      return false;
    }
  }
  if (insideTappzo()) {
    link.hidden = true;
    board.hidden = false;
    const script = document.createElement('script');
    script.type = 'module';
    script.src = document.currentScript.dataset.module;
    script.onerror = () => { board.hidden = true; link.hidden = false; };
    document.head.append(script);
    return;
  }
  const query = new URLSearchParams(location.search);
  const isBlock = game === 'block-puzzle-torture';
  const friendly = isBlock && query.get('entry') === 'friendly';
  const japanese = friendly && query.get('lang') === 'ja';
  // Destinations are fixed by this board, never taken from an incoming URL.
  const dest = new URL(link.href);
  if (friendly) dest.pathname = (japanese ? '/ja' : '') + dest.pathname + 'friendly/';
  const day = !friendly && query.get('daily');
  if (day === 'today' || /^\d{4}-\d{2}-\d{2}$/.test(day)) {
    dest.searchParams.set('daily', day);
    const score = query.get('score');
    if (!isBlock && day !== 'today' && /^(0|[1-9]\d{0,8})$/.test(score)) dest.searchParams.set('score', score);
  } else if (isBlock && !friendly && query.get('mode') === 'friendly') {
    dest.searchParams.set('mode', 'friendly');
  }
  // An intermediate page can lose its referrer. Only retain this fixed hint,
  // never the referring URL, and never copy publisher from the incoming query.
  if (!friendly && document.referrer.startsWith('https://gggames.cc/')) {
    dest.searchParams.set('publisher', 'gggames');
  }
  if (window === top) {
    for (const [key, value] of query) {
      if (/^utm_(source|medium|campaign|content|term|id)$/.test(key) ||
          (key === 'via' && ['friend', 'embed', 'x-daily'].includes(value))) dest.searchParams.set(key, value);
    }
    dest.searchParams.set('entry', 'player');
    location.replace(dest.href);
    return;
  }
  board.remove();
  dest.searchParams.set('via', 'embed');
  dest.searchParams.set('game', game);
  link.href = dest.href;
  const image = new Image();
  image.alt = '';
  image.src = '/images/games/' + game + '.webp';
  link.prepend(image);
  if (/^zh/i.test(navigator.language)) link.querySelector('span').textContent = '前往 Tappzo 游玩 ↗';
  if (japanese || /^ja/i.test(navigator.language)) link.querySelector('span').textContent = 'Tappzo で遊ぶ ↗';
})();
