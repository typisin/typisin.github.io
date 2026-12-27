// Standalone poster. Draw from the settled game values, even if the board is
// still playing a win or loss animation. No external fonts or bitmap inputs.
export function drawScoreCard({ day, score, peak, maxChain, turn, won, best }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 1500;
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  const font = 'ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif';
  const number = n => n.toLocaleString('en-US');
  const ink = '#151339';
  const gold = '#ffe373';
  const lime = '#c2ff67';
  const mint = '#7fffe1';

  function gradient(y, height, ...colors) {
    const g = ctx.createLinearGradient(0, y, 0, y + height);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function halo(x, y, radius, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  function box(x, y, w, h, r, color) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function dot(x, y, rx, ry, color, angle = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function path(d, fill, stroke, width) {
    const p = new Path2D(d);
    if (fill) { ctx.fillStyle = fill; ctx.fill(p); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(p); }
  }
  function sparkle(x, y, r, color) {
    halo(x, y, r * 2.7, color + '65');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, 1.24 * r);
    path('M-1 0 Q0 0 0 -1 Q0 0 1 0 Q0 0 0 1 Q0 0 -1 0', color);
    ctx.restore();
  }
  function text(value, x, y, size, color, width = 550, weight = 900, depth = 0) {
    const str = String(value);
    ctx.font = weight + ' ' + size + 'px ' + font;
    const natural = ctx.measureText(str).width;
    if (natural > width) ctx.font = weight + ' ' + (size * width / natural) + 'px ' + font;
    const m = ctx.measureText(str);
    const baseline = y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    if (depth) {
      ctx.lineWidth = depth * 1.75;
      ctx.strokeStyle = ink;
      ctx.strokeText(str, x, baseline + depth);
      ctx.strokeText(str, x, baseline);
      ctx.fillStyle = '#7e6bc4';
      ctx.fillText(str, x, baseline + depth);
    }
    ctx.fillStyle = color;
    ctx.fillText(str, x, baseline);
  }

  // Night sky, swimming-pool light and a receding field behind the snake.
  box(0, 0, 600, 750, 0, gradient(0, 750, '#111334', '#292065', '#191743', '#10102c'));
  halo(71, 246, 285, '#009ee575');
  halo(474, 224, 276, '#9955ff98');
  halo(268, 714, 289, '#45449345');
  ctx.save();
  ctx.translate(300, 265);
  ctx.rotate(-.13);
  ctx.strokeStyle = gradient(-140, 275, '#b4ffff00', '#b4ffff28', '#b4ffff00');
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = -9; i <= 9; i++) {
    ctx.moveTo(i * 30, -140); ctx.lineTo(i * 75, 135);
  }
  for (const y of [-115, -86, -49, -3, 53, 119]) {
    ctx.moveTo(-341, y); ctx.lineTo(341, y);
  }
  ctx.stroke();
  ctx.restore();
  for (let i = 0; i < 120; i++) {
    const x = (i * 193 + 13) % 600, y = (i * 237 + i * i * 43) % 750;
    if (x > 59 && x < 541 && (y > 352 || y < 150)) continue;
    const r = .6 + (i % 5) * .36;
    dot(x, y, r, r, i % 2 ? '#ccf8ff8c' : '#f6d0ff88');
  }

  ctx.save();
  ctx.translate(300, 62);
  ctx.transform(1, 0, -.15, 1, 0, 0);
  text('2048', -110, 0, 69, gradient(-29, 54, '#ffffe3', gold, '#ffab46'), 182, 1000, 5);
  text('SNAKE', 94, 2, 65, gradient(-26, 54, '#ffffff', '#f3ffcc', lime), 221, 1000, 5);
  ctx.restore();
  const mode = day ? 'DAILY  /  ' + day + '  UTC' : 'CLASSIC';
  text(mode, 300, 123, 21, '#d3dcff', 385, 800);
  const side = ctx.measureText(mode).width / 2 + 20;
  for (const d of [-1, 1]) sparkle(300 + side * d, 123, 6, mint);

  // The nearest jelly shows the peak tile. Use its powers of two for the tail.
  const colors = [
    ['#78d7ff', '#3f7ac9', '#103976'], ['#61f5c5', '#009e8c', '#064942'],
    ['#ffe36f', '#d9892b', '#633604'], ['#ff9e72', '#e55248', '#691e23'],
    ['#ff91c9', '#d34e96', '#641841'], ['#c5a1ff', '#885add', '#3d196f'],
    ['#a6ff7a', '#4c9e62', '#22441d'], ['#ffabeb', '#9845a3', '#43143e'],
    ['#75fbf2', '#17a4c6', '#053456'], ['#ffac70', '#b84e53', '#542236'],
    ['#fff391', '#f4901b', '#5a2b13']
  ];
  function jelly(x, y, scale, tilt, value) {
    const [hue, rim, shade] = colors[Math.log2(value) - 1] || colors[0];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(scale, scale);
    box(-55, -48, 110, 112, 31, '#130e4899');
    box(-54, -54, 108, 109, 30, '#e1fff1');
    box(-50, -50, 100, 102, 27, rim);
    box(-50, -50, 100, 94, 27, gradient(-50, 94, '#fff', hue, rim));
    box(-46, -46, 92, 87, 23, gradient(-46, 87, '#fff8', hue, hue));
    dot(-21, -36, 12, 3.3, '#ffffffde', -.26);
    dot(34, 27, 4, 3, '#ffffff7a');
    text(value, 0, -2, 62, shade, 85, 1000);
    ctx.restore();
  }
  const tiles = [[66, 253, .66, -.26], [143, 210, .82, .12], [225, 258, .93, .34], [327, 275, 1.11, .03]];
  tiles.forEach(([x, y, scale, tilt], i) => jelly(x, y, scale, tilt, Math.max(2, peak / 2 ** (3 - i))));

  // Sprout, face, soft reflected highlights.
  ctx.save();
  ctx.translate(460, 241);
  ctx.rotate(-.17);
  halo(0, 0, 122, '#b6ff6670');
  box(-81, -56, 162, 149, 54, '#120c4966');
  for (const d of [-1, 1]) {
    ctx.save();
    ctx.scale(d, 1);
    ctx.rotate(d * .21);
    path('M0 -53 Q-2 -99 54 -99 Q48 -54 0 -53Z', gradient(-99, 50, '#edff93', '#50ee92', '#04917c'), '#163954', 5);
    path('M2 -60 Q16 -80 34 -88', null, '#f0ffb7', 4);
    ctx.restore();
  }
  box(-80, -66, 160, 148, 55, '#184c51');
  box(-76, -66, 152, 142, 52, '#f8ffd3');
  box(-71, -61, 142, 130, 47, gradient(-61, 130, '#edff79', '#b4ff4d', '#61cb39'));
  dot(0, 38, 56, 27, '#edffa1');
  dot(-29, -47, 19, 6, '#ffffe3d4', -.25);
  for (const d of [-1, 1]) {
    const x = d * 33;
    dot(x * 1.43, 24, 14, 9, '#ff9782');
    dot(x, 0, 18, 25, '#fffde3');
    dot(x + 2, -1, 15, 21, '#142745');
    dot(x - 3, -10, 6, 6, 'white');
    dot(x + 6, 8, 4, 3.5, '#8f9cff');
  }
  path('M-17 21 Q0 28 17 21 C17 52 -17 52 -17 21', '#542043', '#182b36', 3);
  path('M-10 36 Q0 29 10 36 Q0 47 -10 36', '#ff8697');
  ctx.restore();
  for (const [x, y, r, color] of [[37, 171, 9, mint], [283, 186, 13, gold],
    [357, 166, 5, '#ffffff'], [164, 325, 9, mint], [62, 303, 5, '#ffffff'],
    [561, 218, 12, lime], [500, 341, 10, gold], [526, 324, 4, '#ffffff']]) {
    sparkle(x, y, r, color);
  }

  text(won ? '2048 REACHED!' : 'FINAL SCORE', 300, 378, 23, won ? gold : mint, 310);
  text(number(score), 300, 462, 132, gradient(412, 100, '#fff', '#fffeee', '#ffdf77'), 477, 1000, 7);
  for (const d of [-1, 1]) sparkle(300 + d * 263, 448, 8, gold);
  const stats = [['PEAK TILE', peak, gold], ['BEST CHAIN', maxChain + '×', '#ffa5d9'], ['MOVES', number(turn), mint]];
  stats.forEach(([label, value, color], i) => {
    const x = 126 + 174 * i;
    text(label, x, 558, 17, '#d2d2fa', 150, 800);
    text(value, x, 600, 44, color, 148);
    if (i) box(x - 88, 554, 2, 61, 1, '#c3c8ff40');
  });
  const personalBest = Number.isSafeInteger(best) && best > score;
  text(personalBest ? 'Personal best  ·  ' + number(best) : 'Can you beat my score?', 300, 666, 25, '#faf9ff', 515);
  const link = 'tappzo.com/games/2048-snake/' + (day ? '?daily=' + day : '');
  text(link, 300, 709, 24, lime, 538, 800);
  return canvas;
}
