'use strict';

const ScoreAnnotations = (() => {
  const maxTextLength = 100;
  const maxAngle = 15;
  const maxWidth = .31;
  const ink = '#00522C';
  const clamp = (value, low, high) => Math.max(low, Math.min(value, high));
  const headerFields = ['Composer', 'Title', 'Subtitle'];

  function readInk(ctx, width, height, scale) {
    const pixels = ctx.getImageData(0, 0, width, height).data;
    const ink = new Uint8Array(width * height);
    for (let i = 0; i < ink.length; i++) {
      const offset = i * 4;
      ink[i] = pixels[offset] < 210 && pixels[offset + 1] < 210 && pixels[offset + 2] < 210;
    }
    return { ink, width, height, scale };
  }

  function scoreTopInset(g, left, right) {
    if (!g.annotationInk) return 0;
    const { ink, width, height, scale } = g.annotationInk;
    const sourceLeft = Math.max(g.c.l, left);
    const sourceRight = Math.min(g.c.r, right);
    const firstColumn = Math.max(0, Math.floor(sourceLeft * scale));
    const lastColumn = Math.min(width, Math.ceil(sourceRight * scale));
    const firstRow = Math.max(0, Math.floor(g.c.t * scale));
    const lastRow = Math.min(height, Math.ceil(g.c.b * scale));
    if (firstColumn >= lastColumn) return 0;
    for (let row = firstRow; row < lastRow; row++) {
      const start = row * width + firstColumn;
      if (ink.subarray(start, row * width + lastColumn).includes(1)) {
        return Math.max(0, row / scale - g.c.t) * g.scale;
      }
    }
    return 0;
  }

  function reserve(g, ctx, get, textSpec, metrics, annotations, bounds) {
    if (!g.reel || !annotations.length || bounds.end <= bounds.start) return g;
    const cues = annotations.filter(cue => cue.text.trim());
    if (!cues.length) return g;

    const { W, H, rows, gap } = g;
    const laneHeight = H * .043;
    const padding = H * .006;
    const branding = get('branding').checked;
    const rubric = branding && textSpec(W, H, 'Rubric', get('reelRubric').value);
    const manualY = key => H * clamp(Number(get('reel' + key + 'Y').value), 0, 100) / 100;
    const textDescent = spec => {
      ctx.save();
      ctx.font = (spec.weight || '') + spec.size + 'px ' + spec.font;
      ctx.textBaseline = 'middle';
      const descent = ctx.measureText(spec.value).actualBoundingBoxDescent;
      ctx.restore();
      return descent;
    };
    const bottomOf = (spec, y) => spec ? y + Math.max(spec.height / 2, textDescent(spec)) + padding : 0;
    const rubricBottom = bottomOf(rubric, manualY('Rubric'));
    const headerBottom = Math.max(0, ...headerFields.map(key => bottomOf(metrics?.specs[key], manualY(key))));
    const stackHeader = !!(metrics?.header.length && (g.adaptive || headerBottom > g.y - laneHeight));
    const topOfLane = stackHeader ? H * .105 + metrics.top : headerBottom;
    const minBand = H * .06;
    const gaps = (rows - 1) * gap;
    const minY = Math.min(H - rows * minBand - gaps, Math.max(topOfLane, rubricBottom) + laneHeight);
    const bottom = g.adaptive ? H * .75 - metrics.bottom : g.y + rows * g.band + gaps;
    const available = Math.min(H, Math.max(bottom, minY + rows * minBand + gaps));
    const band = Math.min(g.band, (available - minY - gaps) / rows);
    const y = clamp(g.y, minY, available - rows * band - gaps);

    let actualHeaderBottom = headerBottom;
    let headerInkBottom = 0;
    if (stackHeader) {
      let rowTop = y - metrics.top - laneHeight;
      actualHeaderBottom = 0;
      for (const key of metrics.header) {
        const spec = metrics.specs[key];
        const baseline = rowTop + spec.height / 2;
        const descent = textDescent(spec);
        actualHeaderBottom = Math.max(actualHeaderBottom, baseline + Math.max(spec.height / 2, descent) + padding);
        headerInkBottom = Math.max(headerInkBottom, baseline + descent);
        rowTop += spec.height + metrics.lineGap;
      }
    }
    const top = Math.max(y - laneHeight + padding, actualHeaderBottom, rubricBottom);
    const laneBottom = y - padding;
    // Keep at least three quarters of the original lane for tall or tilted labels.
    const maxLaneTop = top + Math.max(0, laneBottom - top) / 4;
    const rise = get('reelTextFade').checked && get('reelSoftRise').checked ? H * .006 : 0;
    const headerLimit = headerInkBottom + padding + rise;
    const headerDrop = stackHeader && g.adaptive
      ? clamp(maxLaneTop - headerLimit, 0, H * .027)
      : 0;
    return {
      ...g, band, y, scale: band / g.c.h, metrics,
      annotationHeader: stackHeader,
      annotationSpace: laneHeight - headerDrop,
      annotationLane: { top: headerDrop ? Math.max(top, headerLimit + headerDrop) : top, bottom: laneBottom, cues }
    };
  }

  function draw(ctx, g, positionAtTime, opacity, edges) {
    const lane = g.annotationLane;
    if (!lane || opacity <= 0 || lane.bottom <= lane.top) return;
    const { W } = g;
    const maxOverhang = W * maxWidth;
    const visible = [];
    for (const cue of lane.cues) {
      const scoreX = cue.scoreX ?? (g.base.l + positionAtTime(cue.time) * g.base.w);
      const x = (scoreX - g.left) * g.scale;
      if (scoreX >= g.c.l && scoreX <= g.c.r && x > -maxOverhang && x < W + maxOverhang) visible.push({ cue, scoreX, x });
    }
    visible.sort((a, b) => Math.abs(a.x - g.head) - Math.abs(b.x - g.head) || b.cue.time - a.cue.time);
    const drawn = [];
    for (const entry of visible) drawCue(ctx, g, lane, entry, drawn, opacity, edges);
  }

  function edgeInk(ctx, W, x, angle, scale, edges) {
    // Project the frame's horizontal gradient into the rotated text coordinates.
    const dx = Math.cos(angle) / scale, dy = -Math.sin(angle) / scale;
    const gradient = ctx.createLinearGradient(-x * dx, -x * dy, (W - x) * dx, (W - x) * dy);
    gradient.addColorStop(0, edges.left ? ink + '00' : ink);
    gradient.addColorStop(edges.left, ink);
    gradient.addColorStop(1 - edges.right, ink);
    gradient.addColorStop(1, edges.right ? ink + '00' : ink);
    return gradient;
  }

  function drawCue(ctx, g, lane, { cue, scoreX, x: anchor }, drawn, opacity, edges) {
    const { W, H } = g;
    const tilted = cue.angle !== 0;
    const angle = cue.angle * Math.PI / 180;
    const size = H * .016;
    ctx.save();
    ctx.font = (cue.italic ? 'italic ' : '') + size + 'px ' + ReelTypography.family;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const value = cue.text.trim();
    const text = ctx.measureText(value);
    const halfWidth = Math.max(text.width / 2, text.actualBoundingBoxLeft, text.actualBoundingBoxRight);
    const halfHeight = Math.max(size / 2, text.actualBoundingBoxAscent, text.actualBoundingBoxDescent);
    const cos = Math.abs(Math.cos(angle)), sin = Math.abs(Math.sin(angle));
    const halfRotatedWidth = cos * halfWidth + sin * halfHeight;
    const rotatedAscent = sin * halfWidth + cos * text.actualBoundingBoxAscent;
    const rotatedDescent = sin * halfWidth + cos * text.actualBoundingBoxDescent;
    const rotatedHeight = rotatedAscent + rotatedDescent;
    const widthScale = Math.min(1, W * maxWidth / (2 * halfRotatedWidth));
    const laneScale = Math.min(widthScale, (lane.bottom - lane.top) / rotatedHeight);
    const preferredWidth = halfRotatedWidth * (tilted ? widthScale : laneScale);
    const extendsRight = g.head + 2 * preferredWidth <= W * .84;
    const bottomForWidth = width => {
      const span = 2 * width / g.scale, padding = H * .004 / g.scale;
      const left = scoreX - (extendsRight ? 0 : span) - padding;
      const right = scoreX + (extendsRight ? span : 0) + padding;
      return lane.bottom + scoreTopInset(g, left, right);
    };
    // Measure against the notation at this anchor so the font size stays steady while scrolling.
    const preferredBottom = bottomForWidth(preferredWidth);
    const scale = tilted ? Math.min(widthScale, (preferredBottom - lane.top) / rotatedHeight) : laneScale;
    const width = halfRotatedWidth * scale, ascent = rotatedAscent * scale, descent = rotatedDescent * scale;
    const x = anchor + (extendsRight ? width : -width);
    const bottom = tilted && scale < widthScale ? Math.max(preferredBottom, bottomForWidth(width)) : preferredBottom;
    const highest = lane.top + ascent;
    const lowest = Math.max(highest, bottom - descent);
    const y = lowest - (lowest - highest) * cue.height / 100;
    const box = { left: Math.max(0, x - width), right: Math.min(W, x + width), top: y - ascent, bottom: y + descent };
    const gap = H * .003;
    if (box.right > box.left && !drawn.some(other => box.left < other.right + gap && box.right + gap > other.left &&
      box.top < other.bottom + gap && box.bottom + gap > other.top)) {
      drawn.push(box);
      ctx.globalAlpha *= opacity;
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      ctx.fillStyle = box.left < W * edges.left || box.right > W * (1 - edges.right)
        ? edgeInk(ctx, W, x, angle, scale, edges) : ink;
      ctx.fillText(value, 0, 0);
    }
    ctx.restore();
  }

  function valid(cue) {
    return cue && typeof cue.text === 'string' && cue.text.length <= maxTextLength &&
      Number.isFinite(cue.time) && cue.time >= 0 &&
      (cue.scoreX === undefined || (Number.isFinite(cue.scoreX) && cue.scoreX >= 0)) &&
      Number.isFinite(cue.height) && cue.height >= 0 && cue.height <= 100 &&
      Number.isFinite(cue.angle) && Math.abs(cue.angle) <= maxAngle && typeof cue.italic === 'boolean';
  }

  return { reserve, draw, readInk, valid, maxTextLength, maxAngle };
})();
