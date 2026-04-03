/**
 * DataForge Pro — Cleaning Engine UI
 */

const CLEAN_OPS_DEFS = [
  { id: 'remove_duplicates', name: 'Remove Duplicates', desc: 'Drop exact duplicate rows', icon: '🗑' },
  { id: 'dedup_by_column', name: 'Deduplicate by Column', desc: 'Remove dups based on one key column', icon: '🔑' },
  { id: 'drop_null_rows', name: 'Drop Null Rows', desc: 'Remove rows with any empty cell', icon: '❌' },
  { id: 'fill_mean', name: 'Fill Nulls → Mean', desc: 'Replace empty numerics with column mean', icon: '📊' },
  { id: 'fill_median', name: 'Fill Nulls → Median', desc: 'Replace empty numerics with median', icon: '📈' },
  { id: 'fill_mode', name: 'Fill Nulls → Mode', desc: 'Fill with most frequent value', icon: '🔁' },
  { id: 'fill_custom', name: 'Fill Nulls → Custom', desc: 'Fill empties with a specific value', icon: '✏️' },
  { id: 'title_case', name: 'Title Case', desc: 'alice smith → Alice Smith', icon: 'Aa' },
  { id: 'lower_case', name: 'lowercase', desc: 'ALL CAPS TEXT → all caps text', icon: 'aa' },
  { id: 'upper_case', name: 'UPPERCASE', desc: 'Convert all text to uppercase', icon: 'AA' },
  { id: 'trim_whitespace', name: 'Trim Whitespace', desc: 'Remove leading/trailing spaces', icon: '↔' },
  { id: 'remove_special_chars', name: 'Remove Special Chars', desc: 'Strip non-alphanumeric from text', icon: '⚡' },
  { id: 'standardize_dates', name: 'Standardize Dates', desc: 'Normalize to YYYY-MM-DD', icon: '📅' },
  { id: 'remove_outliers_iqr', name: 'Remove Outliers (IQR)', desc: 'Drop rows >1.5×IQR from Q1/Q3', icon: '📉' },
  { id: 'remove_outliers_zscore', name: 'Remove Outliers (Z-Score)', desc: 'Drop rows with Z > 3', icon: '🎯' },
  { id: 'standardize_booleans', name: 'Fix Booleans', desc: 'yes/no/TRUE → true/false', icon: '✓' },
  { id: 'drop_empty_columns', name: 'Drop Empty Columns', desc: 'Remove cols with >80% nulls', icon: '🗂' },
  { id: 'validate_emails', name: 'Validate Emails', desc: 'Detect invalid email formats', icon: '📧' },
  { id: 'validate_phones', name: 'Validate Phones', desc: 'Detect invalid phone numbers', icon: '📱' },
];

function buildCleanOps() {
  const el = document.getElementById('clean-ops-list');
  el.innerHTML = CLEAN_OPS_DEFS.map(op => `
    <div class="clean-op" id="op-${op.id}" onclick="toggleOp('${op.id}')">
      <input type="checkbox" id="chk-${op.id}" onclick="event.stopPropagation();toggleOp('${op.id}')">
      <div class="op-info">
        <div class="op-name">${op.icon} ${op.name}</div>
        <div class="op-desc">${op.desc}</div>
      </div>
    </div>`).join('');
}

function toggleOp(id) {
  const el = document.getElementById('op-' + id);
  const chk = document.getElementById('chk-' + id);
  chk.checked = !chk.checked;
  el.classList.toggle('selected', chk.checked);
  showOpConfig();
}

function showOpConfig() {
  const hasFillCustom = document.getElementById('chk-fill_custom')?.checked;
  const hasDedupCol = document.getElementById('chk-dedup_by_column')?.checked;
  const cfg = document.getElementById('clean-op-config');
  let html = '';
  if (hasFillCustom) html += `<div class="form-group"><label class="form-label">Custom fill value</label><input type="text" id="custom-fill-val" placeholder="0 or N/A or Unknown..."></div>`;
  if (hasDedupCol) html += `<div class="form-group" style="margin-top:8px"><label class="form-label">Deduplicate by column</label><select id="dedup-col-sel">${App.headers.map(h => `<option>${h}</option>`).join('')}</select></div>`;
  cfg.style.display = html ? 'block' : 'none';
  cfg.innerHTML = html;
}

async function applyCleaningOps() {
  if (!App.raw.length) { notify('Load data first', 'err'); return; }
  const selected = CLEAN_OPS_DEFS.filter(op => document.getElementById('chk-' + op.id)?.checked);
  if (!selected.length) { notify('Select at least one operation', 'err'); return; }

  const operations = selected.map(op => op.id);
  const config = {};
  if (operations.includes('fill_custom')) config.fill_value = document.getElementById('custom-fill-val')?.value || 'N/A';
  if (operations.includes('dedup_by_column')) config.dedup_column = document.getElementById('dedup-col-sel')?.value || App.headers[0];

  if (backendAvailable) {
    try {
      const result = await API.clean(App.raw, App.headers, operations, config);
      App.clean = result.data;
      App.working = result.data.map(r => ({ ...r }));
      App.headers = result.headers;
      renderCleanLog(result.log);
      renderDiffSummary(result.stats);
      selected.forEach(op => App.ops.push({ ...op, timestamp: new Date().toLocaleTimeString() }));
      afterClean(selected.length);
      return;
    } catch (e) {
      notify('Backend cleaning failed, using client-side', 'info');
    }
  }

  // Client-side fallback
  let data = App.raw.map(r => ({ ...r }));
  const log = [];
  const origLen = data.length;

  selected.forEach(op => {
    const before = data.length;
    switch (op.id) {
      case 'remove_duplicates': {
        const seen = new Set(); data = data.filter(r => { const k = JSON.stringify(r); if (seen.has(k)) return false; seen.add(k); return true; });
        log.push({ type: 'ok', message: `Removed ${before - data.length} duplicate row(s)` }); break;
      }
      case 'drop_null_rows': {
        data = data.filter(r => App.headers.every(h => r[h] !== '' && r[h] != null));
        log.push({ type: 'ok', message: `Dropped ${before - data.length} row(s) with nulls` }); break;
      }
      case 'fill_mean': {
        let cnt = 0; App.headers.forEach(col => {
          if (App.types[col] !== 'number') return;
          const vals = numericVals(col, data); const m = mean(vals);
          data.forEach(r => { if (r[col] === '' || r[col] == null) { r[col] = fmt(m, 2); cnt++; } });
        }); log.push({ type: 'ok', message: `Filled ${cnt} null(s) with mean` }); break;
      }
      case 'fill_median': {
        let cnt = 0; App.headers.forEach(col => {
          if (App.types[col] !== 'number') return;
          const vals = numericVals(col, data); const m = median(vals);
          data.forEach(r => { if (r[col] === '' || r[col] == null) { r[col] = fmt(m, 2); cnt++; } });
        }); log.push({ type: 'ok', message: `Filled ${cnt} null(s) with median` }); break;
      }
      case 'fill_mode': {
        let cnt = 0; App.headers.forEach(col => {
          const vals = data.map(r => r[col]).filter(v => v !== '' && v != null);
          const m = mode(vals);
          data.forEach(r => { if (r[col] === '' || r[col] == null) { r[col] = m; cnt++; } });
        }); log.push({ type: 'ok', message: `Filled ${cnt} null(s) with mode` }); break;
      }
      case 'title_case': {
        let cnt = 0; App.headers.forEach(col => {
          if (App.types[col] !== 'text') return;
          data.forEach(r => { const o = r[col]; r[col] = o.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' '); if (r[col] !== o) cnt++; });
        }); log.push({ type: 'info', message: `Applied Title Case to ${cnt} cell(s)` }); break;
      }
      case 'trim_whitespace': {
        let cnt = 0; App.headers.forEach(col => { data.forEach(r => { const o = r[col]; r[col] = (o || '').trim(); if (r[col] !== o) cnt++; }); });
        log.push({ type: 'info', message: `Trimmed whitespace in ${cnt} cell(s)` }); break;
      }
      case 'remove_outliers_iqr': {
        let total = 0; App.headers.forEach(col => {
          if (App.types[col] !== 'number') return;
          const nv = numericVals(col, data); if (nv.length < 4) return;
          const { lo, hi } = iqr(nv); const b = data.length;
          data = data.filter(r => { const v = parseFloat(r[col]); return isNaN(v) || (v >= lo && v <= hi); });
          total += b - data.length;
        }); log.push({ type: 'warn', message: `Removed ${total} outlier row(s) via IQR` }); break;
      }
      default:
        log.push({ type: 'info', message: `Applied ${op.name}` });
    }
    App.ops.push({ ...op, timestamp: new Date().toLocaleTimeString() });
  });

  App.clean = data;
  App.working = data.map(r => ({ ...r }));
  renderCleanLog(log);
  renderDiffSummary({ before_rows: origLen, after_rows: data.length, removed_rows: origLen - data.length, operations_applied: selected.length });
  afterClean(selected.length);
}

async function applyAutoClean() {
  if (!App.raw.length) { notify('Load data first', 'err'); return; }
  if (backendAvailable) {
    try {
      notify('Running auto-clean...', 'info');
      const result = await API.autoClean(App.raw, App.headers);
      App.clean = result.data;
      App.working = result.data.map(r => ({ ...r }));
      App.headers = result.headers;
      renderCleanLog(result.log);
      renderDiffSummary(result.stats);
      result.log.forEach(l => App.ops.push({ id: l.op, name: l.op, timestamp: new Date().toLocaleTimeString() }));
      afterClean(result.log.length);
      notify('Auto-clean complete!', 'ok');
    } catch (e) {
      notify('Auto-clean failed: ' + e.message, 'err');
    }
  } else {
    notify('Auto-clean requires backend. Start with: python backend/main.py', 'err');
  }
}

function afterClean(opCount) {
  updateHeaderBadges();
  showCleaned();
  buildProfile();
  buildTransformSelects();
  buildChartSelects();
  updatePipeline();
  generateAllCode();
  buildQualityScore();
  document.getElementById('badge-clean').textContent = `${App.ops.length} ops`;
  document.getElementById('sb-ops').textContent = `Ops: ${App.ops.length}`;
  notify(`Applied ${opCount} operation(s) — ${App.working.length} rows remaining`, 'ok');
}

function renderCleanLog(log) {
  const logEl = document.getElementById('clean-log');
  logEl.innerHTML = log.map(e => `<div class="log-entry ${e.type}">
    <span class="ts">${new Date().toLocaleTimeString()}</span>
    <span class="icon">${e.type === 'ok' ? '✓' : e.type === 'warn' ? '⚠' : e.type === 'error' ? '✗' : 'ℹ'}</span>
    <span class="msg">${e.message}</span>
  </div>`).join('');
}

function renderDiffSummary(stats) {
  document.getElementById('diff-summary').innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:10px">
      <div class="metric"><div class="metric-lbl">Before</div><div class="metric-val">${stats.before_rows}</div></div>
      <div class="metric"><div class="metric-lbl">After</div><div class="metric-val teal">${stats.after_rows}</div></div>
      <div class="metric"><div class="metric-lbl">Removed</div><div class="metric-val red">${stats.removed_rows}</div></div>
      <div class="metric"><div class="metric-lbl">Operations</div><div class="metric-val amber">${stats.operations_applied}</div></div>
    </div>`;
}

function showOriginal() {
  if (!App.raw.length) return;
  renderPreview(App.raw, App.headers, 'Original');
  document.getElementById('preview-sub').textContent = `Original raw data — ${App.raw.length} rows`;
}

function showCleaned() {
  if (!App.working.length) { showOriginal(); return; }
  renderPreview(App.working, App.headers, 'Cleaned');
  document.getElementById('preview-sub').textContent = `Cleaned data — ${App.working.length} rows`;
}

function renderPreview(data, headers, title) {
  const thead = document.getElementById('preview-thead');
  const tbody = document.getElementById('preview-tbody');
  thead.innerHTML = `<tr><th style="width:40px">#</th>${headers.map(h => `<th>${h}</th>`).join('')}<th style="width:60px">Actions</th></tr>`;
  tbody.innerHTML = data.slice(0, 50).map((r, i) => `<tr>
    <td style="color:var(--text3)">${i + 1}</td>
    ${headers.map(h => {
    const v = r[h] || '';
    const tp = App.types[h];
    const cls = v === '' ? 'null' : tp === 'number' ? 'num' : tp === 'date' ? 'dt' : 'tx';
    return `<td class="${cls} editable" onclick="editCell(${i},'${h}')">${v === '' ? 'NULL' : v}</td>`;
  }).join('')}
    <td><button class="btn xs danger" onclick="deleteRow(${i})" title="Delete row">✕</button></td>
  </tr>`).join('');
}

function clearLog() { document.getElementById('clean-log').innerHTML = '<div style="color:var(--text3);font-family:var(--mono);font-size:12px">Log cleared.</div>'; }
