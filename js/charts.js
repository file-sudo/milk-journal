/* SVG-график и кольцевой индикатор */
(function (global) {
  const NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs) {
    const node = document.createElementNS(NS, tag);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    return node;
  }

  /**
   * Линейный график
   * @param {HTMLElement} container
   * @param {{label: string, value: number}[]} points
   */
  function drawLineChart(container, points) {
    container.innerHTML = '';
    if (!points || !points.length) {
      container.innerHTML = '<div class="empty">Нет данных для графика</div>';
      return;
    }

    const W = 640;
    const H = 220;
    const padL = 44, padR = 14, padT = 16, padB = 34;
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

    // Горизонтальные линии сетки
    const gridCount = 4;
    for (let g = 0; g <= gridCount; g++) {
      const gy = padT + (innerH / gridCount) * g;
      svg.appendChild(el('line', {
        x1: padL, y1: gy, x2: W - padR, y2: gy,
        stroke: '#2c2c30', 'stroke-width': 1
      }));
      const val = maxV - (range / gridCount) * g;
      const txt = el('text', {
        x: padL - 8, y: gy + 4,
        'text-anchor': 'end',
        fill: '#8e8e93',
        'font-size': 10
      });
      txt.textContent = Math.round(val);
      svg.appendChild(txt);
    }

    // Линия
    const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(values[i])}`).join(' ');
    svg.appendChild(el('path', {
      d,
      fill: 'none',
      stroke: '#e53935',
      'stroke-width': 2.5,
      'stroke-linejoin': 'round',
      'stroke-linecap': 'round'
    }));

    // Точки
    points.forEach((p, i) => {
      svg.appendChild(el('circle', {
        cx: x(i), cy: y(values[i]), r: 3.5,
        fill: '#121214', stroke: '#e53935', 'stroke-width': 2
      }));
    });

    // Подписи по X (каждая n-я, чтобы не налезали)
    const labelEvery = Math.ceil(points.length / 8);
    points.forEach((p, i) => {
      if (i % labelEvery !== 0 && i !== points.length - 1) return;
      const t = el('text', {
        x: x(i), y: H - 10,
        'text-anchor': 'middle',
        fill: '#8e8e93',
        'font-size': 10
      });
      t.textContent = String(p.label).slice(5); // DD из YYYY-MM-DD
      svg.appendChild(t);
    });

    container.appendChild(svg);
  }

  /**
   * Кольцевой индикатор долей
   * @param {HTMLElement} container
   * @param {{label: string, value: number, color: string}[]} segments
   */
  function drawRing(container, segments) {
    container.innerHTML = '';
    const total = segments.reduce((s, x) => s + (Number(x.value) || 0), 0);

    const size = 120;
    const cx = size / 2, cy = size / 2;
    const r = 46;
    const circumference = 2 * Math.PI * r;

    const svg = el('svg', {
      viewBox: `0 0 ${size} ${size}`,
      role: 'img',
      'aria-label': 'Распределение по сортам'
    });

    // Фон кольца
    svg.appendChild(el('circle', {
      cx, cy, r,
      fill: 'none',
      stroke: '#232327',
      'stroke-width': 10
    }));

    if (!total) {
      const txt = el('text', {
        x: cx, y: cy + 4,
        'text-anchor': 'middle',
        fill: '#8e8e93',
        'font-size': 10
      });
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
      const c = el('circle', {
        cx, cy, r,
        fill: 'none',
        stroke: seg.color,
        'stroke-width': 10,
        'stroke-dasharray': `${len} ${circumference - len}`,
        'stroke-dashoffset': -offset,
        transform: `rotate(-90 ${cx} ${cy})`,
        'stroke-linecap': 'butt'
      });
      svg.appendChild(c);
      offset += len;
    });

    container.appendChild(svg);
  }

  global.MilkCharts = {
    drawLineChart,
    drawRing
  };
})(window);
