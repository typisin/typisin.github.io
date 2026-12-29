// All effects use the simulation clock. Nothing advances while paused.
function combatArt(ctx) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fallen = [];
  const lights = new Map();
  function glow(x, y, radius, color, intensity = 1) {
    if (!lights.has(color)) {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 80;
      const g = tile.getContext('2d');
      const gradient = g.createRadialGradient(40,40,0,40,40,40);
      gradient.addColorStop(0, '#fff');
      gradient.addColorStop(.22, color);
      gradient.addColorStop(1, 'transparent');
      g.fillStyle = gradient;
      g.fillRect(0,0,80,80);
      lights.set(color, tile);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= intensity;
    ctx.drawImage(lights.get(color), x-radius, y-radius, radius*2, radius*2);
    ctx.restore();
  }

  function launch(x, y, age, color, power) {
    if (age < 0 || age >= .2 || reduced.matches) return;
    const fade = 1 - age / .2;
    glow(x, y, power * (1.35 - fade * .55), color, fade * .82);
  }

  function trail(x, y, angle, length, color) {
    if (reduced.matches || length < 2) return;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    const fade = ctx.createLinearGradient(-length,0,0,0);
    fade.addColorStop(0,'transparent');
    fade.addColorStop(1,color);
    ctx.fillStyle = fade;
    ctx.beginPath();
    ctx.moveTo(-length,0);
    ctx.lineTo(0,-2);
    ctx.lineTo(0,2);
    ctx.fill();
    ctx.restore();
  }

  function defeat(enemy, now) {
    if (!enemy.pose || reduced.matches) return;
    if (fallen.length >= 24) fallen.shift();
    fallen.push({...enemy.pose, time: now, x: enemy.x, duration: enemy.boss ? .6 : .36});
  }

  function drawFallen(now) {
    for (let i = fallen.length - 1; i >= 0; i--) {
      const f = fallen[i];
      const t = (now - f.time) / f.duration;
      if (t >= 1) { fallen.splice(i,1); continue; }
      ctx.save();
      ctx.translate(f.x, f.feet);
      ctx.globalAlpha = Math.min(1, (1-t)*1.5);
      ctx.fillStyle = '#20181370';
      ctx.beginPath();
      ctx.ellipse(0,0,f.size*.32,5,0,0,Math.PI*2);
      ctx.fill();
      // Kick up dust as the unit falls. Keep the pivot at its feet.
      ctx.fillStyle = '#bbaa8b70';
      for (let j=0;j<6;j++) {
        ctx.beginPath();
        ctx.arc((j-2.5)*t*15,-Math.sin(t*Math.PI)*(5+j%3*5),2+t*5,0,Math.PI*2);
        ctx.fill();
      }
      if (f.mirror) ctx.scale(-1,1);
      ctx.rotate(-Math.min(1,t*t*2.1)*1.22);
      ctx.drawImage(f.sprite,-f.size/2,-f.size*.93,f.size,f.size);
      ctx.restore();
    }
  }
  return {glow, launch, trail, defeat, drawFallen, reduced, reset() { fallen.length = 0; }};
}
