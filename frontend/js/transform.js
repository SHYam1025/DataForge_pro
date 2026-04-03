/**
 * DataForge Pro — Transform Operations
 */

function buildTransformSelects() {
  const h = App.headers;
  ['sort-col', 'filter-col', 'group-col', 'agg-col'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = h.map(col => `<option value="${col}">${col}</option>`).join('');
  });
  const colChk = document.getElementById('col-checkboxes');
  if (colChk) colChk.innerHTML = h.map(col => `<label><input type="checkbox" class="col-chk" value="${col}" checked> ${col} <span class="badge ${App.types[col] === 'number' ? 'blue' : App.types[col] === 'date' ? 'amber' : 'teal'}" style="font-size:9px">${App.types[col]}</span></label>`).join('');
}

function applySort() {
  const col = document.getElementById('sort-col').value;
  const dir = document.getElementById('sort-dir').value;
  const isNum = App.types[col] === 'number';
  App.working.sort((a, b) => {
    const av = isNum ? parseFloat(a[col]) : a[col], bv = isNum ? parseFloat(b[col]) : b[col];
    return dir === 'asc' ? (av > bv ? 1 : -1) : (av < bv ? 1 : -1);
  });
  addTransformLog(`Sorted by <b>${col}</b> ${dir === 'asc' ? '↑ ASC' : '↓ DESC'}`);
  updateHeaderBadges(); showCleaned();
  notify(`Sorted by ${col} ${dir}`, 'info');
}

function applyFilter() {
  const col = document.getElementById('filter-col').value;
  const op = document.getElementById('filter-op').value;
  const val = document.getElementById('filter-val').value;
  const before = App.working.length;
  const isNum = App.types[col] === 'number';
  App.working = App.working.filter(r => {
    const rv = r[col] || '';
    const nrv = parseFloat(rv), nv = parseFloat(val);
    switch (op) {
      case 'eq': return isNum ? nrv === nv : rv === val;
      case 'neq': return isNum ? nrv !== nv : rv !== val;
      case 'gt': return nrv > nv; case 'lt': return nrv < nv;
      case 'gte': return nrv >= nv; case 'lte': return nrv <= nv;
      case 'contains': return rv.toLowerCase().includes(val.toLowerCase());
      case 'not_contains': return !rv.toLowerCase().includes(val.toLowerCase());
      case 'starts': return rv.toLowerCase().startsWith(val.toLowerCase());
      case 'ends': return rv.toLowerCase().endsWith(val.toLowerCase());
      case 'isnull': return rv === '';
      case 'notnull': return rv !== '';
      default: return true;
    }
  });
  addTransformLog(`Filtered: <b>${col} ${op} "${val}"</b> → ${before - App.working.length} removed, ${App.working.length} kept`);
  updateHeaderBadges(); showCleaned();
  notify(`Filter applied: ${App.working.length} rows remain`, 'info');
}

function applySelectCols() {
  const selected = [...document.querySelectorAll('.col-chk:checked')].map(el => el.value);
  if (!selected.length) { notify('Select at least one column', 'err'); return; }
  App.headers = selected;
  App.working = App.working.map(r => { const o = {}; selected.forEach(c => o[c] = r[c]); return o; });
  addTransformLog(`Selected columns: <b>${selected.join(', ')}</b>`);
  buildTransformSelects(); showCleaned();
  notify(`Kept ${selected.length} columns`, 'info');
}

function toggleAllCols() {
  const chks = document.querySelectorAll('.col-chk');
  const allChecked = [...chks].every(c => c.checked);
  chks.forEach(c => { c.checked = !allChecked; });
}

function applyGroupBy() {
  const groupCol = document.getElementById('group-col').value;
  const aggCol = document.getElementById('agg-col').value;
  const fn = document.getElementById('agg-fn').value;
  const groups = {};
  App.working.forEach(r => { const k = r[groupCol] || '(blank)'; if (!groups[k]) groups[k] = []; groups[k].push(r); });
  const resultRows = Object.entries(groups).map(([k, rows]) => {
    const vals = rows.map(r => parseFloat(r[aggCol])).filter(v => !isNaN(v));
    let agg = '—';
    if (fn === 'count') agg = rows.length;
    else if (fn === 'sum') agg = vals.reduce((a, b) => a + b, 0).toFixed(2);
    else if (fn === 'avg') agg = mean(vals).toFixed(2);
    else if (fn === 'min') agg = vals.length ? Math.min(...vals) : '—';
    else if (fn === 'max') agg = vals.length ? Math.max(...vals) : '—';
    else if (fn === 'median') agg = median(vals).toFixed(2);
    else if (fn === 'std') agg = stddev(vals).toFixed(2);
    return { [groupCol]: k, [`${fn}(${aggCol})`]: agg, 'count': rows.length };
  }).sort((a, b) => parseFloat(b[Object.keys(b)[1]] || 0) - parseFloat(a[Object.keys(a)[1]] || 0));
  const pivotCols = Object.keys(resultRows[0]);
  document.getElementById('pivot-result').innerHTML = `<div class="tbl-wrap" style="max-height:300px"><table>
    <thead><tr>${pivotCols.map(c => `<th>${c}</th>`).join('')}</tr></thead>
    <tbody>${resultRows.map(r => `<tr>${pivotCols.map(c => `<td class="${!isNaN(parseFloat(r[c])) ? 'num' : 'tx'}">${r[c]}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
  addTransformLog(`Pivot: GROUP BY <b>${groupCol}</b>, ${fn.toUpperCase()}(<b>${aggCol}</b>)`);
  notify(`Pivot table: ${resultRows.length} groups`, 'ok');
}

function addTransformLog(msg) {
  App.transforms.push({ msg, time: new Date().toLocaleTimeString() });
  document.getElementById('transform-log').innerHTML = App.transforms.map((t, i) =>
    `<div class="transform-row"><span class="tr-label">#${i + 1} ${t.time}</span><span style="flex:1;color:var(--text2)">${t.msg}</span></div>`).join('');
}

function resetToClean() {
  App.working = App.clean.map(r => ({ ...r }));
  App.transforms = [];
  document.getElementById('transform-log').innerHTML = '<span style="color:var(--text3);font-family:var(--mono)">Reset to cleaned data.</span>';
  document.getElementById('pivot-result').innerHTML = '';
  buildTransformSelects(); showCleaned(); updateHeaderBadges();
  notify('Data reset to cleaned state', 'info');
}
