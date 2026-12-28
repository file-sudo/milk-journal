/* SVG-график и кольцевой индикатор */
(function (global) {
  const NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs) {
    const node = document.createElementNS(NS, tag);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    return node;
  }

  function drawLineChart(container, points) {
    container.innerHTML = '';
    if (!points || !points.length) {
      container.innerHTML = '<div class="empty">Нет данных для графика</div>';
      return;
    }

    const W = 640, H = 230;
    const padL = 46, padR = 16, padT = 18, padB = 34;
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
      'aria-label': 'График реализации по дням'
    });

    // defs: градиент заливки
    const defs = el('defs', {});
    const grad = el('linearGradient', { id: 'fillGrad', x1: '0', y1: '0', x2: '0', y2: '1' });
    grad.appendChild(el('stop', { offset: '0%', 'stop-color': '#a855f7', 'stop-opacity': '0.45' }));
    grad.appendChild(el('stop', { offset: '100%', 'stop-color': '#8b5cf6', 'stop-opacity': '0' }));
    defs.appendChild(grad);
    svg.appendChild(defs);

    // сетка
    const gridCount = 4;
    for (let g = 0; g <= gridCount; g++) {
      const gy = padT + (innerH / gridCount) * g;
      svg.appendChild(el('line', {
        x1: padL, y1: gy, x2: W - padR, y2: gy,
        stroke: '#2f2350', 'stroke-width': 1, 'stroke-dasharray': '3 4'
      }));
      const val = maxV - (range / gridCount) * g;
      const txt = el('text', {
        x: padL - 8, y: gy + 4, 'text-anchor': 'end',
        fill: '#a79bc4', 'font-size': 10
      });
      txt.textContent = Math.round(val);
      svg.appendChild(txt);
    }

    // плавная линия (Catmull-Rom → Bezier)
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

    const pts = points.map((p, i) => ({ x: x(i), y: y(values[i]) }));
    const lineD = smoothPath(pts);

    // заливка под линией
    const areaD = `${lineD} L ${pts[pts.length - 1].x} ${padT + innerH} L ${pts[0].x} ${padT + innerH} Z`;
    svg.appendChild(el('path', { d: areaD, fill: 'url(#fillGrad)' }));

    // линия
    svg.appendChild(el('path', {
      d: lineD, fill: 'none', stroke: '#a855f7',
      'stroke-width': 2.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round'
    }));

    // точки
    pts.forEach((p, i) => {
      svg.appendChild(el('circle', {
        cx: p.x, cy: p.y, r: 3.6,
        fill: '#0f0a1a', stroke: '#c4b5fd', 'stroke-width': 2
      }));
    });

    // подписи X
    const labelEvery = Math.ceil(points.length / 8);
    points.forEach((p, i) => {
      if (i % labelEvery !== 0 && i !== points.length - 1) return;
      const t = el('text', {
        x: x(i), y: H - 10, 'text-anchor': 'middle',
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

    svg.appendChild(el('circle', {
      cx, cy, r, fill: 'none', stroke: '#241a3d', 'stroke-width': 11
    }));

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

    // центр: доля «Экстра»
    const extra = segments.find(s => s.label === 'Экстра');
    const extraPct = extra ? Math.round((extra.value / total) * 100) : 0;
    const big = el('text', {
      x: cx, y: cy + 2, 'text-anchor': 'middle',
      fill: '#f5f3ff', 'font-size': 24, 'font-weight': 800
    });
    big.textContent = extraPct + '%';
    svg.appendChild(big);

    const small = el('text', {
      x: cx, y: cy + 18, 'text-anchor': 'middle',
      fill: '#a79bc4', 'font-size': 9
    });
    small.textContent = 'Экстра';
    svg.appendChild(small);

    container.appendChild(svg);
  }

  global.MilkCharts = { drawLineChart, drawRing };
})(window);
