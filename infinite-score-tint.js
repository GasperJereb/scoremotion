'use strict';

const ScoreTint = (() => {
  const tilesBySource = new WeakMap();
  const green = [105, 135, 120];

  function tintedTile(source) {
    const cached = tilesBySource.get(source);
    if (cached) return cached;

    const tile = typeof OffscreenCanvas === 'function'
      ? new OffscreenCanvas(source.width, source.height)
      : Object.assign(document.createElement('canvas'), { width: source.width, height: source.height });
    const ctx = tile.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0);
    const image = ctx.getImageData(0, 0, tile.width, tile.height);
    const pixels = image.data;
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i] += (255 - pixels[i]) * green[0] / 255;
      pixels[i + 1] += (255 - pixels[i + 1]) * green[1] / 255;
      pixels[i + 2] += (255 - pixels[i + 2]) * green[2] / 255;
    }
    ctx.putImageData(image, 0, 0);
    tilesBySource.set(source, tile);
    return tile;
  }

  function draw(ctx, g, tiles) {
    const { c, left, head, scale, W, y, band } = g;
    const start = Math.max(0, (c.l - left) * scale);
    const end = Math.min(W, (c.r - left) * scale);
    const split = Math.round(head);
    for (const [from, to, tint] of [[start, Math.min(split, end), true], [Math.max(split, start), end, false]]) {
      if (to <= from) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(from, y, to - from, band);
      ctx.clip();
      for (const [index, tile] of tiles) {
        const x = index * 1024 - left * scale;
        if (x >= to || x + tile.width <= from) continue;
        ctx.drawImage(tint ? tintedTile(tile) : tile, x, y);
      }
      ctx.restore();
    }
  }

  return { draw };
})();
