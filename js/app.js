/* Логика приложения «Молоко — журнал» */
(function () {
  const storage = window.MilkStorage;
  const charts = window.MilkCharts;

  const form = document.getElementById('form');
  const tableWrap = document.getElementById('tableWrap');
  const monthFilter = document.getElementById('monthFilter');
  const diffModeEl = document.getElementById('diffMode');
  const overviewTotal = document.getElementById('overviewTotal');
  const lineChart = document.getElementById('lineChart');
  const ringChart = document.getElementById('ringChart');
  const gradeLegend = document.getElementById('gradeLegend');
  const qualityList = document.getElementById('qualityList');
  const sumGross = document.getElementById('sumGross');
  const sumFeed = document.getElementById('sumFeed');
  const sumReal = document.getElementById('sumReal');
  const formSubtitle = document.getElementById('formSubtitle');
  const submitBtn = document.getElementById('submitBtn');
  const cancelEditBtn = document.getElementById('cancelEditBtn');
  const toTop = document.getElementById('toTop');
  const printExtra = document.getElementById('printExtra');

  const modalBackdrop = document.getElementById('modalBackdrop');
  const modalTitle = document.getElementById('modalTitle');
  const modalBody = document.getElementById('modalBody');
  const modalClose = document.getElementById('modalClose');

  const printModalBackdrop = document.getElementById('printModalBackdrop');
  const printModalClose = document.getElementById('printModalClose');
  const printPortrait = document.getElementById('printPortrait');
  const printLandscape = document.getElementById('printLandscape');

  const chartSwitch = document.getElementById('chartSwitch');
  const cardGross = document.getElementById('cardGross');
  const cardFeed = document.getElementById('cardFeed');
  const cardReal = document.getElementById('cardReal');

  let rows = storage.loadRows();
  let editingIndex = null;
  let chartMetric = 'real';

  const GRADES = [
    { label: 'Экстра', color: '#34d399' },
    { label: 'Высший', color: '#8b5cf6' },
    { label: 'Первый', color: '#facc15' }
  ];

  function fmt(n, digits = 2) {
    if (n === '' || n === null || n === undefined || isNaN(n)) return '—';
    return Number(n).toLocaleString('ru-RU', {
      minimumFractionDigits: 0,
      maximumFractionDigits: digits
    });
  }

  function fmtDiff(v) {
    if (v === null || v === undefined || isNaN(v)) return '<span class="diff-zero">—</span>';
    const cls = v > 0 ? 'diff-pos' : v < 0 ? 'diff-neg' : 'diff-zero';
    const sign = v > 0 ? '+' : '';
    return `<span class="${cls}">${sign}${fmt(v)}</span>`;
  }

  function gradeBadge(g) {
    const cls = g === 'Экстра' ? 's-extra' : g === 'Высший' ? 's-high' : 's-first';
    return `<span class="badge ${cls}">${g}</span>`;
  }

  function sumBy(list, key) {
    return list.reduce((s, r) => s + (Number(r[key]) || 0), 0);
  }

  function averageBy(list, key) {
    const vals = list.map(r => Number(r[key])).filter(v => !isNaN(v) && v !== 0);
    if (!vals.length) return null;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  }

  function activateTab(name) {
    document.querySelectorAll('.tab-panel').forEach(p => {
      p.classList.toggle('active', p.id === 'tab-' + name);
    });
    document.querySelectorAll('.bottom-tab').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === name);
    });
  }

  document.querySelectorAll('.bottom-tab').forEach(btn => {
    btn.addEventListener('click', () => activateTab(btn.dataset.tab));
  });

  function diffForRow(row, list) {
    const mode = diffModeEl.value;
    const realOf = (r) => Number(r.real) || 0;

    if (mode === 'day') {
      const prev = list
        .filter(r => r !== row && r.date && row.date && r.date < row.date)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      if (!prev) return null;
      return realOf(row) - realOf(prev);
    }

    if (mode === 'inmonth') {
      if (!row.date) return null;
      const month = row.date.slice(0, 7);
      const inMonth = list
        .filter(r => r.date && r.date.slice(0, 7) === month)
        .sort((a, b) => a.date.localeCompare(b.date));
      if (!inMonth.length) return null;
      return realOf(row) - realOf(inMonth[0]);
    }

    if (mode === 'month') {
      if (!row.date) return null;
      const month = row.date.slice(0, 7);
      const [y, m] = month.split('-').map(Number);
      const prevMonth = `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, '0')}`;
      const curSum = sumBy(list.filter(r => r.date && r.date.slice(0, 7) === month), 'real');
      const prevSum = sumBy(list.filter(r => r.date && r.date.slice(0, 7) === prevMonth), 'real');
      if (!curSum && !prevSum) return null;
      return curSum - prevSum;
    }
    return null;
  }

  function filteredRows() {
    if (!monthFilter.value) return rows;
    return rows.filter(r => r.date && r.date.startsWith(monthFilter.value));
  }

  function monthRows() {
    if (!monthFilter.value) return rows;
    return rows.filter(r => r.date && r.date.startsWith(monthFilter.value));
  }

  function renderOverview(list) {
    const totalReal = sumBy(list, 'real');
    overviewTotal.textContent = fmt(totalReal);

    sumGross.textContent = fmt(sumBy(list, 'gross'));
    sumFeed.textContent = fmt(sumBy(list, 'feed'));
    sumReal.textContent = fmt(totalReal);

    const monthList = monthRows()
      .slice()
      .filter(r => r.date)
      .sort((a, b) => a.date.localeCompare(b.date));

    const points = monthList.map(r => ({
      label: r.date,
      value: chartMetric === 'gross' ? (Number(r.gross) || 0) : (Number(r.real) || 0)
    }));

    charts.drawLineChart(lineChart, points, {
      color: chartMetric === 'gross' ? '#8b5cf6' : '#a855f7',
      scaleLabel: chartMetric === 'gross' ? 'Вал, кг' : 'Реализация, кг',
      ariaLabel: chartMetric === 'gross' ? 'График вала' : 'График реализации'
    });

    renderPrintExtra(monthList);
  }

  function renderQuality(list) {
    const counts = {};
    GRADES.forEach(g => counts[g.label] = 0);
    list.forEach(r => {
      if (counts[r.grade] !== undefined) counts[r.grade] += 1;
    });

    const segments = GRADES.map(g => ({
      label: g.label,
      value: counts[g.label],
      color: g.color
    }));

    charts.drawRing(ringChart, segments);

    const totalCount = list.length || 1;
    gradeLegend.innerHTML = GRADES.map(g => {
      const pct = Math.round((counts[g.label] / totalCount) * 100);
      return `<div><span class="dot" style="background:${g.color}"></span>${g.label}: <b>${pct}%</b></div>`;
    }).join('');

    const metrics = [
      { key: 'fat', label: 'Жир', max: 5 },
      { key: 'protein', label: 'Белок', max: 4 },
      { key: 'somatic', label: 'Соматика', max: 1000 },
      { key: 'acidity', label: 'Кислотность', max: 21 },
      { key: 'density', label: 'Плотность', max: 1040 }
    ];

    qualityList.innerHTML = metrics.map(m => {
      const avg = averageBy(list, m.key);
      const val = avg === null ? '—' : fmt(avg);
      const pct = avg === null ? 0 : Math.min(100, Math.max(0, (avg / m.max) * 100));
      return `
        <div class="quality-row">
          <div class="q-head"><span>${m.label}</span><b>${val}</b></div>
          <div class="q-bar"><span style="width:${pct}%"></span></div>
        </div>`;
    }).join('');
  }

  function renderJournal(list) {
    if (!list.length) {
      tableWrap.innerHTML = '<div class="empty">Нет данных за выбранный период.</div>';
      return;
    }

    const cards = list.map(r => {
      const idx = rows.indexOf(r);
      const diff = diffForRow(r, rows);
      return `
        <div class="jcard">
          <div class="jcard-top">
            <span class="jcard-date">${r.date || '—'}</span>
            ${gradeBadge(r.grade)}
          </div>
          <div class="jcard-grid">
            <div><span>Вал:</span> <b>${fmt(r.gross)}</b></div>
            <div><span>Выпойка:</span> <b>${fmt(r.feed)}</b></div>
            <div><span>Реализация:</span> <b>${fmt(r.real)}</b></div>
            <div><span>Разница:</span> ${fmtDiff(diff)}</div>
            <div><span>Жир:</span> <b>${fmt(r.fat)}</b></div>
            <div><span>Белок:</span> <b>${fmt(r.protein)}</b></div>
            <div><span>Соматика:</span> <b>${fmt(r.somatic, 0)}</b></div>
            <div><span>Кислотн.:</span> <b>${fmt(r.acidity)}</b></div>
            <div><span>Плотность:</span> <b>${fmt(r.density, 0)}</b></div>
          </div>
          <div class="jcard-actions no-print">
            <button class="btn-edit" data-edit="${idx}">✎</button>
            <button class="btn-danger" data-del="${idx}">Удалить</button>
          </div>
        </div>`;
    }).join('');

    const trs = list.map(r => {
      const idx = rows.indexOf(r);
      const diff = diffForRow(r, rows);
      return `
        <tr>
          <td>${r.date || '—'}</td>
          <td class="num">${fmt(r.gross)}</td>
          <td class="num">${fmt(r.feed)}</td>
          <td class="num">${fmt(r.real)}</td>
          <td class="num">${fmtDiff(diff)}</td>
          <td class="num">${fmt(r.fat)}</td>
          <td class="num">${fmt(r.protein)}</td>
          <td class="num">${fmt(r.somatic, 0)}</td>
          <td class="num">${fmt(r.acidity)}</td>
          <td class="num">${fmt(r.density, 0)}</td>
          <td>${gradeBadge(r.grade)}</td>
          <td class="no-print">
            <button class="btn-edit" data-edit="${idx}">✎</button>
            <button class="btn-danger" data-del="${idx}">Удалить</button>
          </td>
        </tr>`;
    }).join('');

    tableWrap.innerHTML = `
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Дата</th>
              <th class="num">Вал</th>
              <th class="num">На выпойку</th>
              <th class="num">Реализация</th>
              <th class="num">Разница реализации</th>
              <th class="num">Жир</th>
              <th class="num">Белок</th>
              <th class="num">Соматика</th>
              <th class="num">Кислотность</th>
              <th class="num">Плотность</th>
              <th>Сорт</th>
              <th class="no-print"></th>
            </tr>
          </thead>
          <tbody>${trs}</tbody>
        </table>
      </div>
      <div class="jcards">${cards}</div>`;

    tableWrap.querySelectorAll('[data-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        rows.splice(Number(btn.dataset.del), 1);
        storage.saveRows(rows);
        renderAll();
      });
    });
    tableWrap.querySelectorAll('[data-edit]').forEach(btn => {
      btn.addEventListener('click', () => startEdit(Number(btn.dataset.edit)));
    });
  }

  /* Печать: 2 графика + 3 таблицы + качество + журнал на 1 лист */
  function renderPrintExtra(monthList) {
    if (!printExtra) return;

    const sorted = monthList.slice().sort((a, b) => a.date.localeCompare(b.date));

    const pointsReal = sorted.map(r => ({ label: r.date, value: Number(r.real) || 0 }));
    const pointsGross = sorted.map(r => ({ label: r.date, value: Number(r.gross) || 0 }));

    const chartReal = document.createElement('div');
    const chartGross = document.createElement('div');
    charts.drawLineChart(chartReal, pointsReal, { color: '#a855f7', scaleLabel: 'Реализация', ariaLabel: 'Реализация' });
    charts.drawLineChart(chartGross, pointsGross, { color: '#8b5cf6', scaleLabel: 'Вал', ariaLabel: 'Вал' });

    function tableFor(key, title) {
      let total = 0;
      const trs = sorted.map(r => {
        const v = Number(r[key]) || 0;
        total += v;
        return `<tr><td>${r.date || '—'}</td><td style="text-align:right">${fmt(v)}</td></tr>`;
      }).join('');
      return `
        <div class="block">
          <h4>${title}</h4>
          <table>
            <thead><tr><th>Дата</th><th style="text-align:right">Знач.</th></tr></thead>
            <tbody>${trs}
              <tr><td><b>Итого</b></td><td style="text-align:right"><b>${fmt(total)}</b></td></tr>
            </tbody>
          </table>
        </div>`;
    }

    const counts = {};
    GRADES.forEach(g => counts[g.label] = 0);
    sorted.forEach(r => { if (counts[r.grade] !== undefined) counts[r.grade] += 1; });
    const segments = GRADES.map(g => ({ label: g.label, value: counts[g.label], color: g.color }));

    const tmpRing = document.createElement('div');
    charts.drawRing(tmpRing, segments);

    const totalCount = sorted.length || 1;
    const gradeText = GRADES.map(g => {
      const pct = Math.round((counts[g.label] / totalCount) * 100);
      return `<div><span>${g.label}</span><b>${pct}%</b></div>`;
    }).join('');

    const metrics = [
      { key: 'fat', label: 'Жир' },
      { key: 'protein', label: 'Белок' },
      { key: 'somatic', label: 'Соматика' },
      { key: 'acidity', label: 'Кислотность' },
      { key: 'density', label: 'Плотность' }
    ];
    const metricsHtml = metrics.map(m => {
      const avg = averageBy(sorted, m.key);
      return `<div><span>${m.label}</span><b>${avg === null ? '—' : fmt(avg)}</b></div>`;
    }).join('');

    const journalRows = sorted.map(r => `
      <tr>
        <td>${r.date || '—'}</td>
        <td style="text-align:right">${fmt(r.gross)}</td>
        <td style="text-align:right">${fmt(r.feed)}</td>
        <td style="text-align:right">${fmt(r.real)}</td>
        <td style="text-align:right">${fmt(r.fat)}</td>
        <td style="text-align:right">${fmt(r.protein)}</td>
        <td style="text-align:right">${fmt(r.somatic, 0)}</td>
        <td style="text-align:right">${fmt(r.acidity)}</td>
        <td style="text-align:right">${fmt(r.density, 0)}</td>
        <td>${r.grade || ''}</td>
      </tr>`).join('');

    printExtra.innerHTML = `
      <div class="print-sheet">
        <div class="block">
          <h4>Реализация</h4>
          ${chartReal.innerHTML}
        </div>
        <div class="block">
          <h4>Вал</h4>
          ${chartGross.innerHTML}
        </div>
        ${tableFor('gross', 'Вал по дням')}
        ${tableFor('real', 'Реализация по дням')}
        ${tableFor('feed', 'Выпойка по дням')}
        <div class="block">
          <h4>Качество</h4>
          <div class="quality-inline">
            <div class="ring">${tmpRing.innerHTML}</div>
            <div class="q-metrics">
              ${gradeText}
              ${metricsHtml}
            </div>
          </div>
        </div>
        <div class="block journal-table">
          <h4>Журнал</h4>
          <table>
            <thead>
              <tr>
                <th>Дата</th><th style="text-align:right">Вал</th><th style="text-align:right">Выпойка</th>
                <th style="text-align:right">Реализация</th><th style="text-align:right">Жир</th>
                <th style="text-align:right">Белок</th><th style="text-align:right">Соматика</th>
                <th style="text-align:right">Кислотн.</th><th style="text-align:right">Плотн.</th><th>Сорт</th>
              </tr>
            </thead>
            <tbody>${journalRows}</tbody>
          </table>
        </div>
      </div>`;
  }

  /* Модалка детализации */
  function openDetail(metricKey, title) {
    const list = monthRows()
      .slice()
      .filter(r => r.date)
      .sort((a, b) => a.date.localeCompare(b.date));

    if (!list.length) {
      modalTitle.textContent = title;
      modalBody.innerHTML = '<div class="empty">Нет данных за выбранный период.</div>';
      modalBackdrop.classList.add('open');
      return;
    }

    let total = 0;
    const trs = list.map(r => {
      const v = Number(r[metricKey]) || 0;
      total += v;
      const d = new Date(r.date + 'T00:00:00');
      const dateStr = d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
      return `<tr><td>${dateStr}</td><td class="num">${fmt(v)}</td></tr>`;
    }).join('');

    modalTitle.textContent = title;
    modalBody.innerHTML = `
      <table class="detail-table">
        <thead><tr><th>Дата</th><th style="text-align:right">Значение</th></tr></thead>
        <tbody>
          ${trs}
          <tr><td><b>Итого</b></td><td class="num detail-total">${fmt(total)}</td></tr>
        </tbody>
      </table>`;
    modalBackdrop.classList.add('open');
  }

  function closeModal() { modalBackdrop.classList.remove('open'); }
  modalClose.addEventListener('click', closeModal);
  modalBackdrop.addEventListener('click', (e) => { if (e.target === modalBackdrop) closeModal(); });

  function openPrintModal() { printModalBackdrop.classList.add('open'); }
  function closePrintModal() { printModalBackdrop.classList.remove('open'); }
  printModalClose.addEventListener('click', closePrintModal);
  printModalBackdrop.addEventListener('click', (e) => { if (e.target === printModalBackdrop) closePrintModal(); });

  function applyPrintOrientation(orient) {
    const styleId = 'printOrientationStyle';
    let styleEl = document.getElementById(styleId);
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `@page { size: A4 ${orient}; margin: 8mm; }`;
  }

  printPortrait.addEventListener('click', () => {
    applyPrintOrientation('portrait');
    closePrintModal();
    setTimeout(() => window.print(), 100);
  });
  printLandscape.addEventListener('click', () => {
    applyPrintOrientation('landscape');
    closePrintModal();
    setTimeout(() => window.print(), 100);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeModal(); closePrintModal(); }
  });

  cardGross.addEventListener('click', () => openDetail('gross', 'Вал по дням'));
  cardFeed.addEventListener('click', () => openDetail('feed', 'Выпойка по дням'));
  cardReal.addEventListener('click', () => openDetail('real', 'Реализация по дням'));

  chartSwitch.addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    chartMetric = btn.dataset.metric;
    chartSwitch.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c === btn));
    renderAll();
  });

  function renderAll() {
    const list = filteredRows();
    renderOverview(list);
    renderQuality(list);
    renderJournal(list);
  }

  function resetForm() {
    const d = document.getElementById('date').value;
    form.reset();
    document.getElementById('date').value = d;
  }

  function fillForm(r) {
    document.getElementById('date').value = r.date || '';
    document.getElementById('gross').value = r.gross ?? '';
    document.getElementById('feed').value = r.feed ?? '';
    document.getElementById('real').value = r.real ?? '';
    document.getElementById('fat').value = r.fat ?? '';
    document.getElementById('protein').value = r.protein ?? '';
    document.getElementById('somatic').value = r.somatic ?? '';
    document.getElementById('acidity').value = r.acidity ?? '';
    document.getElementById('density').value = r.density ?? '';
    document.getElementById('grade').value = r.grade || 'Экстра';
  }

  function startEdit(idx) {
    editingIndex = idx;
    fillForm(rows[idx]);
    formSubtitle.textContent = 'Редактирование записи';
    submitBtn.textContent = 'Сохранить';
    cancelEditBtn.style.display = 'inline-block';
    activateTab('input');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function stopEdit() {
    editingIndex = null;
    formSubtitle.textContent = 'Новая запись';
    submitBtn.textContent = 'Добавить';
    cancelEditBtn.style.display = 'none';
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = (id) => document.getElementById(id).value;
    const numOrNull = (id) => val(id) === '' ? null : parseFloat(val(id));

    const record = {
      date: val('date'),
      gross: parseFloat(val('gross')) || 0,
      feed: parseFloat(val('feed')) || 0,
      real: parseFloat(val('real')) || 0,
      fat: numOrNull('fat'),
      protein: numOrNull('protein'),
      somatic: numOrNull('somatic'),
      acidity: numOrNull('acidity'),
      density: numOrNull('density'),
      grade: val('grade')
    };

    if (editingIndex !== null) {
      rows[editingIndex] = record;
      storage.saveRows(rows);
      stopEdit();
      resetForm();
      renderAll();
      activateTab('journal');
      return;
    }

    rows.push(record);
    storage.saveRows(rows);
    resetForm();
    renderAll();
  });

  cancelEditBtn.addEventListener('click', () => {
    stopEdit();
    resetForm();
    if (!document.getElementById('date').value) {
      const t = new Date();
      document.getElementById('date').value =
        t.getFullYear() + '-' +
        String(t.getMonth() + 1).padStart(2, '0') + '-' +
        String(t.getDate()).padStart(2, '0');
    }
  });

  if (!document.getElementById('date').value) {
    const t = new Date();
    document.getElementById('date').value =
      t.getFullYear() + '-' +
      String(t.getMonth() + 1).padStart(2, '0') + '-' +
      String(t.getDate()).padStart(2, '0');
  }

  monthFilter.addEventListener('change', renderAll);
  diffModeEl.addEventListener('change', renderAll);

  document.getElementById('printBtn').addEventListener('click', openPrintModal);

  document.getElementById('exportBtn').addEventListener('click', () => {
    storage.exportJSON(rows);
  });

  document.getElementById('importInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    storage.importJSON(file, (err, data) => {
      if (err) {
        alert('Не удалось прочитать файл: ' + err.message);
        return;
      }
      if (confirm('Заменить текущие данные импортированными?')) {
        rows = data;
        storage.saveRows(rows);
        renderAll();
      }
    });
    e.target.value = '';
  });

  window.addEventListener('scroll', () => {
    toTop.classList.toggle('show', window.scrollY > 400);
  });
  toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  const headMouse = document.querySelector('.head-mouse');
  if (headMouse) {
    headMouse.addEventListener('dblclick', () => {
      document.body.classList.toggle('light');
      localStorage.setItem('milk-theme', document.body.classList.contains('light') ? 'light' : 'dark');
    });
  }
  if (localStorage.getItem('milk-theme') === 'light') {
    document.body.classList.add('light');
  }

  (function splashInit() {
    const splash = document.getElementById('splash');
    if (!splash) return;
    setTimeout(() => splash.classList.add('expand'), 150);
    setTimeout(() => {
      splash.classList.add('hidden');
      setTimeout(() => splash.remove(), 450);
    }, 2200);
  })();

  renderAll();
})();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('SW не зарегистрирован:', err);
    });
  });
}
