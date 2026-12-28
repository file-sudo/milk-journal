/* SVG-график (шкала слева, дата у точки) + кольцо */
(function (global) {
  const NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs) {
    const node = document.createElementNS(NS, tag);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    return node;
  }

  function fmtVal(v) {
    if (v === null || v === undefined || isNaN(v)) return '—';
    return Number(v).toLocaleString('ru-RU', { maximumFractionDigits: 2 });
  }

  function drawLineChart(container, points, opts = {}) {
    container.innerHTML = '';
    if (!points || !points.length) {
      container.innerHTML = '<div class="empty">Нет данных для графика</div>';
      return;
    }

    const color = opts.color || '#a855f7';
    const scaleLabel = opts.scaleLabel || '';
    const gradId = 'fillGrad' + Math.random().toString(36).slice(2, 7);

    const W = 640, H = 260;
    const padL = 68, padR = 22, padT = 30, padB = 44;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const values = points.map(p => Number(p.value) || 0);
    const maxV = Math.max(...values, 1);
    const minV = Math.min(...values, 0);
    const range = (maxV - minV) || 1;

    const stepX = points.length > 1 ? innerW / (points.length - 1) : 0;
    const x = (i) => padL + stepX * i;
    const y = (v) => padT + innerH - ((v - minV) / range) * innerH;

    const svg = el('svg', {
      viewBox: `0 0 ${W} ${H}`,
      preserveAspectRatio: 'xMidYMid meet',
      role: 'img',
      'aria-label': opts.ariaLabel || 'График'
    });

    const defs = el('defs', {});
    const grad = el('linearGradient', { id: gradId, x1: '0', y1: '0', x2: '0', y2: '1' });
    grad.appendChild(el('stop', { offset: '0%', 'stop-color': color, 'stop-opacity': '0.45' }));
    grad.appendChild(el('stop', { offset: '100%', 'stop-color': color, 'stop-opacity': '0' }));
    defs.appendChild(grad);

    const shadowId = 'shadow' + gradId;
    const filter = el('filter', { id: shadowId, x: '-50%', y: '-50%', width: '200%', height: '200%' });
    filter.appendChild(el('feDropShadow', { dx: 0, dy: 2, stdDeviation: 2, 'flood-color': '#000', 'flood-opacity': '0.5' }));
    defs.appendChild(filter);
    svg.appendChild(defs);

    if (scaleLabel) {
      const sl = el('text', {
        x: 18, y: padT + innerH / 2, 'text-anchor': 'middle',
        fill: '#a79bc4', 'font-size': 11, 'font-weight': 700,
        transform: `rotate(-90 18 ${padT + innerH / 2})`
      });
      sl.textContent = scaleLabel;
      svg.appendChild(sl);
    }

    const gridCount = 4;
    for (let g = 0; g <= gridCount; g++) {
      const gy = padT + (innerH / gridCount) * g;
      svg.appendChild(el('line', {
        x1: padL, y1: gy, x2: W - padR, y2: gy,
        stroke: '#2f2350', 'stroke-width': 1, 'stroke-dasharray': '3 4'
      }));
      const val = maxV - (range / gridCount) * g;
      const txt = el('text', {
        x: padL - 10, y: gy + 4, 'text-anchor': 'end',
        fill: '#a79bc4', 'font-size': 10
      });
      txt.textContent = Math.round(val).toLocaleString('ru-RU');
      svg.appendChild(txt);
    }

    function smoothPath(pts) {
      if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y} L ${pts[0].x} ${pts[0].y}`;
      let d = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[i + 2] || p2;
        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = p1.y + (p2.y - p0.y) / 6;
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = p2.y - (p3.y - p1.y) / 6;
        d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
      }
      return d;
    }

    const pts = points.map((p, i) => ({ x: x(i), y: y(values[i]), raw: p }));
    const lineD = smoothPath(pts);
    const areaD = `${lineD} L ${pts[pts.length - 1].x} ${padT + innerH} L ${pts[0].x} ${padT + innerH} Z`;
    svg.appendChild(el('path', { d: areaD, fill: `url(#${gradId})` }));
    svg.appendChild(el('path', {
      d: lineD, fill: 'none', stroke: color,
      'stroke-width': 2.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round'
    }));

    const tipGroup = el('g', { style: 'opacity:0; transition: opacity .12s;' });
    const tipRect = el('rect', { rx: 6, ry: 6, fill: '#241a3d', stroke: color, 'stroke-width': 1, filter: `url(#${shadowId})` });
    const tipText = el('text', { fill: '#f5f3ff', 'font-size': 11, 'font-weight': 600 });
    tipGroup.appendChild(tipRect);
    tipGroup.appendChild(tipText);
    const tipW = 150, tipH = 34;

    pts.forEach((p, i) => {
      const hit = el('circle', { cx: p.x, cy: p.y, r: 14, fill: 'transparent', style: 'cursor:pointer;' });
      const dot = el('circle', { cx: p.x, cy: p.y, r: 4, fill: '#0f0a1a', stroke: color, 'stroke-width': 2 });

      function showTip() {
        const dateStr = String(p.raw.label || '');
        const valStr = fmtVal(values[i]);
        tipText.textContent = `${dateStr} — ${valStr}`;
        let tx = p.x + 12;
        let ty = p.y - tipH - 10;
        if (tx + tipW > W - 4) tx = p.x - tipW - 12;
        if (tx < 4) tx = 4;
        if (ty < 4) ty = p.y + 14;
        tipRect.setAttribute('x', tx);
        tipRect.setAttribute('y', ty);
        tipRect.setAttribute('width', tipW);
        tipRect.setAttribute('height', tipH);
        tipText.setAttribute('x', tx + 10);
        tipText.setAttribute('y', ty + 21);
        tipGroup.style.opacity = 1;
        dot.setAttribute('r', 5.5);
      }
      function hideTip() {
        tipGroup.style.opacity = 0;
        dot.setAttribute('r', 4);
      }

      hit.addEventListener('mouseenter', showTip);
      hit.addEventListener('mouseleave', hideTip);
      hit.addEventListener('touchstart', (e) => { e.preventDefault(); showTip(); }, { passive: false });
      hit.addEventListener('touchend', () => setTimeout(hideTip, 1500));

      svg.appendChild(dot);
      svg.appendChild(hit);
    });
    svg.appendChild(tipGroup);

    const labelEvery = Math.max(1, Math.ceil(points.length / 7));
    points.forEach((p, i) => {
      if (i % labelEvery !== 0 && i !== points.length - 1) return;
      const t = el('text', {
        x: x(i), y: H - 12, 'text-anchor': 'middle',
        fill: '#a79bc4', 'font-size': 10
      });
      t.textContent = String(p.label).slice(5);
      svg.appendChild(t);
    });

    container.appendChild(svg);
  }

  function drawRing(container, segments) {
    container.innerHTML = '';
    const total = segments.reduce((s, x) => s + (Number(x.value) || 0), 0);

    const size = 132, cx = size / 2, cy = size / 2, r = 52;
    const circumference = 2 * Math.PI * r;

    const svg = el('svg', { viewBox: `0 0 ${size} ${size}`, role: 'img', 'aria-label': 'Распределение по сортам' });
    svg.appendChild(el('circle', { cx, cy, r, fill: 'none', stroke: '#241a3d', 'stroke-width': 11 }));

    if (!total) {
      const txt = el('text', { x: cx, y: cy + 4, 'text-anchor': 'middle', fill: '#a79bc4', 'font-size': 10 });
      txt.textContent = 'нет данных';
      svg.appendChild(txt);
      container.appendChild(svg);
      return;
    }

    let offset = 0;
    segments.forEach(seg => {
      const val = Number(seg.value) || 0;
      if (!val) return;
      const len = (val / total) * circumference;
      svg.appendChild(el('circle', {
        cx, cy, r, fill: 'none', stroke: seg.color, 'stroke-width': 11,
        'stroke-dasharray': `${len} ${circumference - len}`,
        'stroke-dashoffset': -offset,
        transform: `rotate(-90 ${cx} ${cy})`,
        'stroke-linecap': 'round'
      }));
      offset += len;
    });

    const extra = segments.find(s => s.label === 'Экстра');
    const extraPct = extra ? Math.round((extra.value / total) * 100) : 0;
    const big = el('text', { x: cx, y: cy + 2, 'text-anchor': 'middle', fill: '#f5f3ff', 'font-size': 24, 'font-weight': 800 });
    big.textContent = extraPct + '%';
    svg.appendChild(big);

    const small = el('text', { x: cx, y: cy + 18, 'text-anchor': 'middle', fill: '#a79bc4', 'font-size': 9 });
    small.textContent = 'Экстра';
    svg.appendChild(small);

    container.appendChild(svg);
  }

  global.MilkCharts = { drawLineChart, drawRing };
})(window);
