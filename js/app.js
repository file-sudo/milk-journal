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
  const sumDiff = document.getElementById('sumDiff');

  let rows = storage.loadRows();

  const GRADES = [
    { label: 'Экстра', color: '#34c759' },
    { label: 'Высший', color: '#5aa0ff' },
    { label: 'Первый', color: '#ffc400' }
  ];

  /* ---------- утилиты ---------- */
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

  /* ---------- вкладки ---------- */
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

  /* ---------- разница реализации ---------- */
  function diffForRow(row, list) {
    const mode = diffModeEl.value;
    const realOf = (r) => Number(r.real) || 0;

    if (mode === 'day') {
      const prev = list
        .filter(r => r !== row && r.date < row.date)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      if (!prev) return null;
      return realOf(row) - realOf(prev);
    }

    if (mode === 'inmonth') {
      const month = row.date.slice(0, 7);
      const inMonth = list
        .filter(r => r.date.slice(0, 7) === month)
        .sort((a, b) => a.date.localeCompare(b.date));
      if (!inMonth.length) return null;
      return realOf(row) - realOf(inMonth[0]);
    }

    if (mode === 'month') {
      const month = row.date.slice(0, 7);
      const [y, m] = month.split('-').map(Number);
      const prevMonth = `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, '0')}`;
      const curSum = sumBy(list.filter(r => r.date.slice(0, 7) === month), 'real');
      const prevSum = sumBy(list.filter(r => r.date.slice(0, 7) === prevMonth), 'real');
      if (!curSum && !prevSum) return null;
      return curSum - prevSum;
    }
    return null;
  }

  /* ---------- фильтр по месяцу ---------- */
  function filteredRows() {
    if (!monthFilter.value) return rows;
    return rows.filter(r => r.date && r.date.startsWith(monthFilter.value));
  }

  /* ---------- обзор ---------- */
  function renderOverview(list) {
    const totalReal = sumBy(list, 'real');
    overviewTotal.textContent = fmt(totalReal);

    sumGross.textContent = fmt(sumBy(list, 'gross'));
    sumFeed.textContent = fmt(sumBy(list, 'feed'));
    sumReal.textContent = fmt(totalReal);

    // разница за период: сравниваем с прошлым месяцем (если выбран месяц)
    if (monthFilter.value) {
      const [y, m] = monthFilter.value.split('-').map(Number);
      const prevMonth = `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, '0')}`;
      const prevSum = sumBy(rows.filter(r => r.date.startsWith(prevMonth)), 'real');
      sumDiff.innerHTML = fmtDiff(totalReal - prevSum);
    } else {
      sumDiff.innerHTML = '—';
    }

    const points = list
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(r => ({ label: r.date, value: Number(r.real) || 0 }));

    charts.drawLineChart(lineChart, points);
  }

  /* ---------- качество ---------- */
  function renderQuality(list) {
    // доли по сортам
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

    // средние показатели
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

  /* ---------- журнал ---------- */
  function renderJournal(list) {
    if (!list.length) {
      tableWrap.innerHTML = '<div class="empty">Нет данных за выбранный период.</div>';
      return;
    }

    const trs = list.map((r) => {
      const idx = rows.indexOf(r);
      const diff = diffForRow(r, rows);
      return `
        <tr>
          <td>${r.date}</td>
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
          <td class="no-print"><button class="btn-danger" data-del="${idx}">Удалить</button></td>
        </tr>`;
    }).join('');

    tableWrap.innerHTML = `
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
      </table>`;

    tableWrap.querySelectorAll('[data-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        rows.splice(Number(btn.dataset.del), 1);
        storage.saveRows(rows);
        renderAll();
      });
    });
  }

  /* ---------- общий рендер ---------- */
  function renderAll() {
    const list = filteredRows();
    renderOverview(list);
    renderQuality(list);
    renderJournal(list);
  }

  /* ---------- форма ---------- */
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = (id) => document.getElementById(id).value;
    const numOrNull = (id) => val(id) === '' ? null : parseFloat(val(id));

    rows.push({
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
    });

    storage.saveRows(rows);

    // дата остаётся, остальное сбрасываем
    const keepDate = val('date');
    form.reset();
    document.getElementById('date').value = keepDate;

    renderAll();
  });

  // сегодняшняя дата по умолчанию
  if (!document.getElementById('date').value) {
    const t = new Date();
    document.getElementById('date').value =
      t.getFullYear() + '-' +
      String(t.getMonth() + 1).padStart(2, '0') + '-' +
      String(t.getDate()).padStart(2, '0');
  }

  /* ---------- фильтр и режим разницы ---------- */
  monthFilter.addEventListener('change', renderAll);
  diffModeEl.addEventListener('change', renderAll);

  /* ---------- печать ---------- */
  document.getElementById('printBtn').addEventListener('click', () => window.print());

  /* ---------- экспорт / импорт ---------- */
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

  /* ---------- старт ---------- */
  renderAll();
})();
