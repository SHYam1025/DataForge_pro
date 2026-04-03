/**
 * DataForge Pro — Export Functions
 */
async function exportCSV() {
  if (!App.working.length) { notify('No data', 'err'); return; }
  if (backendAvailable) {
    try {
      const blob = await API.exportCSV(App.working, App.headers, `dataforge_${App.datasetName}`);
      downloadBlob(blob, `dataforge_${App.datasetName}.csv`);
      notify('CSV exported!', 'ok'); return;
    } catch {}
  }
  const csv = [App.headers.join(','), ...App.working.map(r => App.headers.map(h => `"${r[h] || ''}"`).join(','))].join('\n');
  download(`dataforge_${App.datasetName}.csv`, csv);
  notify('CSV exported!', 'ok');
}

async function exportExcel() {
  if (!App.working.length) { notify('No data', 'err'); return; }
  if (backendAvailable) {
    try {
      const blob = await API.exportExcel(App.working, App.headers, `dataforge_${App.datasetName}`);
      downloadBlob(blob, `dataforge_${App.datasetName}.xlsx`);
      notify('Excel exported!', 'ok'); return;
    } catch (e) { notify('Excel export needs backend', 'err'); }
  } else { notify('Excel export requires backend', 'err'); }
}

async function exportJSON() {
  if (!App.working.length) { notify('No data', 'err'); return; }
  download(`dataforge_${App.datasetName}.json`, JSON.stringify(App.working, null, 2));
  notify('JSON exported!', 'ok');
}

function download(filename, content) {
  const blob = new Blob([content], { type: 'text/plain' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
}

function downloadBlob(blob, filename) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
}

function copyCode(id) {
  const el = document.getElementById(id);
  const text = el.innerText || el.textContent;
  navigator.clipboard.writeText(text).then(() => notify('Copied!', 'ok')).catch(() => notify('Copy failed', 'err'));
}
