// /play/ is the internal board. Open the full page for standalone visits,
// and give external frames a user-initiated link without navigating the host.
(() => {
  const link = document.getElementById('snake-link');
  const board = document.getElementById('jelly-serpent');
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
    script.src = 'game.js?v=onsite1';
    script.onerror = () => { board.hidden = true; link.hidden = false; };
    document.head.append(script);
    return;
  }
  const dest = new URL('/games/2048-snake/', location.origin);
  const query = new URLSearchParams(location.search);
  const day = query.get('daily');
  if (day === 'today' || /^\d{4}-\d{2}-\d{2}$/.test(day)) {
    dest.searchParams.set('daily', day);
    const score = query.get('score');
    if (day !== 'today' && /^(0|[1-9]\d{0,8})$/.test(score)) dest.searchParams.set('score', score);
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
  dest.searchParams.set('game', '2048-snake');
  link.href = dest.href;
  const image = new Image();
  image.alt = '';
  image.src = '/images/games/2048-snake.webp';
  link.prepend(image);
  if (/^zh/i.test(navigator.language)) link.querySelector('span').textContent = '前往 Tappzo 游玩 ↗';
  if (/^ja/i.test(navigator.language)) link.querySelector('span').textContent = 'Tappzo で遊ぶ ↗';
})();
