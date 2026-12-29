// Project each silhouette onto the ground once, then reuse it for every frame.
function battlefieldLighting(night) {
  const shadows = new WeakMap();
  function contact(ctx, x, y, rx, ry) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    shade.addColorStop(0, 'rgba(8,10,18,.83)');
    shade.addColorStop(.52, 'rgba(8,10,18,.52)');
    shade.addColorStop(1, 'rgba(8,10,18,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  // Sprite sheets have a 6% transparent bottom margin. Anchor at the feet.
  function cast(ctx, img, x, y, size, mirrored = false) {
    if (!img?.naturalWidth) return;
    let mask = shadows.get(img);
    if (!mask) {
      mask = document.createElement('canvas');
      mask.width = 224; mask.height = 96;
      const m = mask.getContext('2d');
      m.save();
      m.setTransform(mirrored ? -1 : 1, 0, -.55, -.39, 72, 12);
      m.filter = 'blur(3px)';
      m.drawImage(img, -64, -120, 128, 128);
      m.restore();
      m.globalCompositeOperation = 'source-in';
      const falloff = m.createLinearGradient(0, 10, 0, 62);
      falloff.addColorStop(0, night ? '#041028a6' : '#25181495');
      falloff.addColorStop(1, night ? '#04102826' : '#25181445');
      m.fillStyle = falloff;
      m.fillRect(0, 0, mask.width, mask.height);
      shadows.set(img, mask);
    }
    const k = size / 128;
    ctx.drawImage(mask, x - 72*k, y - 12*k, mask.width*k, mask.height*k);
  }
  // Keep the stone crisp and let the outer dirt fade into local ground cover.
  const toned = new WeakMap();
  function tint(img, foundation = false) {
    if (toned.has(img)) return toned.get(img);
    const tile = document.createElement('canvas');
    tile.width = Math.min(img.naturalWidth, 256);
    tile.height = Math.round(tile.width * img.naturalHeight / img.naturalWidth);
    const g = tile.getContext('2d');
    g.drawImage(img, 0, 0, tile.width, tile.height);
    g.globalCompositeOperation = 'source-atop';
    const color = g.createLinearGradient(0, 0, 0, tile.height);
    color.addColorStop(0, night ? '#769dd319' : '#ffcf7220');
    color.addColorStop(1, night ? '#092d59'+(foundation ? '96' : '58') : '#5c4c1244');
    g.fillStyle = color;
    g.fillRect(0, 0, tile.width, tile.height);
    if (foundation) {
      g.globalCompositeOperation = 'destination-in';
      g.scale(tile.width, tile.height);
      const edge = g.createRadialGradient(.5,.44,.28,.5,.44,.53);
      edge.addColorStop(0, '#000');
      edge.addColorStop(.38, '#000e');
      edge.addColorStop(1, '#0000');
      g.fillStyle = edge;
      g.fillRect(0,0,1,1);
    }
    toned.set(img, tile);
    return tile;
  }

  return { contact, cast, tint };
}
