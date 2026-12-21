// Animate the rendered cards only. A new board render safely cancels the deal.
function dealCards(cards, origin, stagger = 20) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) return;
  const from = origin?.getBoundingClientRect() ?? { left: innerWidth * .82, top: -60 };
  Array.from(cards).forEach((card, index) => {
    const rect = card.getBoundingClientRect();
    card.animate([
      { transform: `translate(${from.left - rect.left}px, ${from.top - rect.top}px) rotate(-12deg) scale(.8)`, opacity: 0 },
      { opacity: 1, offset: .18 },
      { transform: 'none', opacity: 1 }
    ], { duration: 285, delay: index * stagger, fill: 'backwards', easing: 'cubic-bezier(.2,.72,.28,1)' });
  });
}

function dealTableau(selector, origin) {
  const columns = Array.from(document.querySelector(selector).children,
    column => column.querySelectorAll('.playing-card'));
  const order = [];
  for (let row = 0; row < Math.max(...columns.map(col => col.length)); row++) {
    for (const col of columns) if (col[row]) order.push(col[row]);
  }
  dealCards(order, origin, 600 / order.length);
}
