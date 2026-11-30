'use strict';

const ScoreAnnotations = (() => {
  const maxTextLength = 100;
  const maxAngle = 15;
  const clamp = (value, low, high) => Math.max(low, Math.min(value, high));
  const headerFields = ['Composer', 'Title', 'Subtitle'];

  function reserve(g, ctx, get, textSpec, metrics, annotations, bounds) {
    if (!g.reel || !annotations.length || bounds.end <= bounds.start) return g;
    const cues = annotations.filter(cue => cue.text.trim());
    if (!cues.length) return g;

    const { W, H, rows, gap } = g;
    const laneHeight = H * .07;
    const padding = H * .006;
    const branding = get('branding').checked;
    const rubric = branding && textSpec(W, H, 'Rubric', get('reelRubric').value, 'sans-serif');
    const manualY = key => H * clamp(Number(get('reel' + key + 'Y').value), 0, 100) / 100;
    const bottomOf = (spec, y) => {
      if (!spec) return 0;
      ctx.save();
      ctx.font = spec.size + 'px ' + spec.font;
      ctx.textBaseline = 'middle';
      const descent = ctx.measureText(spec.value).actualBoundingBoxDescent;
      ctx.restore();
      return y + Math.max(spec.height / 2, descent) + padding;
    };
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
    if (stackHeader) {
      let rowTop = y - metrics.top - laneHeight;
      actualHeaderBottom = 0;
      for (const key of metrics.header) {
        const spec = metrics.specs[key];
        actualHeaderBottom = Math.max(actualHeaderBottom, bottomOf(spec, rowTop + spec.height / 2));
        rowTop += spec.height + metrics.lineGap;
      }
    }
    const top = Math.max(y - laneHeight + padding, actualHeaderBottom, rubricBottom);
    return {
      ...g, band, y, scale: band / g.c.h, metrics,
      annotationHeader: stackHeader,
      annotationSpace: laneHeight,
      annotationLane: { top, bottom: y - padding, cues }
    };
  }

  function draw(ctx, g, positionAtTime) {
    const lane = g.annotationLane;
    if (!lane || g.outro || lane.bottom <= lane.top) return;
    const { W } = g;
    const visible = [];
    for (const cue of lane.cues) {
      const scoreX = cue.scoreX ?? (g.base.l + positionAtTime(cue.time) * g.base.w);
      const x = (scoreX - g.left) * g.scale;
      if (scoreX >= g.c.l && scoreX <= g.c.r && x > 0 && x < W) visible.push({ cue, x });
    }
    visible.sort((a, b) => Math.abs(a.x - g.head) - Math.abs(b.x - g.head) || b.cue.time - a.cue.time);
    const drawn = [];
    for (const { cue, x } of visible) drawCue(ctx, g, lane, cue, x, drawn);
  }

  function slideX(scoreX, frameWidth, offset, left, right) {
    const travel = frameWidth * .08;
    const leftJoin = left + travel;
    const rightJoin = right - travel;
    const anchoredX = scoreX + offset;
    if (anchoredX < leftJoin) return left + travel * scoreX / (leftJoin - offset);
    if (anchoredX > rightJoin) return right - travel * (frameWidth - scoreX) / (frameWidth - rightJoin + offset);
    return anchoredX;
  }

  function drawCue(ctx, g, lane, cue, scoreX, drawn) {
    const { W, H } = g;
    const angle = cue.angle * Math.PI / 180;
    const left = W * .07, right = W * .84;
    const size = H * .019;
    ctx.save();
    ctx.fillStyle = '#00522C';
    ctx.font = cue.italic ? 'italic ' + size + 'px Georgia, serif' : size + 'px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const value = cue.text.trim();
    const text = ctx.measureText(value);
    const halfWidth = Math.max(text.width / 2, text.actualBoundingBoxLeft, text.actualBoundingBoxRight);
    const halfHeight = Math.max(size / 2, text.actualBoundingBoxAscent, text.actualBoundingBoxDescent);
    const cos = Math.abs(Math.cos(angle)), sin = Math.abs(Math.sin(angle));
    const halfRotatedWidth = cos * halfWidth + sin * halfHeight;
    const halfRotatedHeight = sin * halfWidth + cos * halfHeight;
    const scale = Math.min(1, W * .155 / halfRotatedWidth, (lane.bottom - lane.top) / (2 * halfRotatedHeight));
    const width = halfRotatedWidth * scale, height = halfRotatedHeight * scale;
    const offset = g.head + 2 * width <= right ? width : -width;
    const x = slideX(scoreX, W, offset, left + width, right - width);
    const y = lane.bottom - height - (lane.bottom - lane.top - 2 * height) * cue.height / 100;
    const box = { left: x - width, right: x + width, top: y - height, bottom: y + height };
    const gap = H * .003;
    if (!drawn.some(other => box.left < other.right + gap && box.right + gap > other.left &&
      box.top < other.bottom + gap && box.bottom + gap > other.top)) {
      drawn.push(box);
      const edgeFade = W * .18;
      const progress = Math.min(1, scoreX / edgeFade, (W - scoreX) / edgeFade);
      ctx.globalAlpha *= progress * progress * (3 - 2 * progress);
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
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

  return { reserve, draw, valid, maxTextLength, maxAngle };
})();
