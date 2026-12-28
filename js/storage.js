/* Хранилище и резервные копии */
(function (global) {
  const STORAGE_KEY = 'milk-journal-rows-v5';

  function loadRows() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch (e) {
      return [];
    }
  }

  function saveRows(rows) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
  }

  function exportJSON(rows) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `milk-backup-${y}-${m}-${d}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function importJSON(file, callback) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (!Array.isArray(data)) throw new Error('Ожидается массив записей');
        callback(null, data);
      } catch (err) {
        callback(err);
      }
    };
    reader.readAsText(file);
  }

  global.MilkStorage = {
    STORAGE_KEY,
    loadRows,
    saveRows,
    exportJSON,
    importJSON
  };
})(window);
