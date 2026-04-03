/**
 * DataForge Pro — CRUD Operations
 */
function editCell(rowIdx, colName) {
  const val = App.working[rowIdx][colName] || '';
  const newVal = prompt(`Edit "${colName}" (row ${rowIdx + 1}):`, val);
  if (newVal === null) return;
  App.working[rowIdx][colName] = newVal;
  showCleaned();
  notify(`Updated row ${rowIdx + 1}, column "${colName}"`, 'ok');
}

async function deleteRow(rowIdx) {
  if (!confirm(`Delete row ${rowIdx + 1}?`)) return;
  if (backendAvailable) {
    try {
      const r = await API.deleteRows(App.working, App.headers, [rowIdx]);
      App.working = r.data;
      showCleaned(); updateHeaderBadges();
      notify(`Deleted row ${rowIdx + 1}`, 'ok');
      return;
    } catch {}
  }
  App.working.splice(rowIdx, 1);
  showCleaned(); updateHeaderBadges();
  notify(`Deleted row ${rowIdx + 1}`, 'ok');
}
