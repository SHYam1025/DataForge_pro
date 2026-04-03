/**
 * DataForge Pro — SQL Query Engine (DuckDB backend)
 */

function buildSQLPresets() {
  if (backendAvailable) {
    API.sqlPresets(App.headers, 'data').then(result => {
      document.getElementById('sql-presets').innerHTML = result.presets.map(p =>
        `<button class="btn xs" onclick="document.getElementById('sql-input').value=\`${p.query}\`;runSQL()">${p.label}</button>`
      ).join('');
    }).catch(() => buildSQLPresetsFallback());
  } else {
    buildSQLPresetsFallback();
  }
}

function buildSQLPresetsFallback() {
  const presets = [
    { label: 'SELECT *', q: 'SELECT * FROM data LIMIT 20' },
    { label: 'COUNT', q: 'SELECT COUNT(*) AS total FROM data' },
    { label: 'GROUP BY', q: `SELECT ${App.headers[3] || App.headers[0]}, COUNT(*) AS count FROM data GROUP BY ${App.headers[3] || App.headers[0]} ORDER BY count DESC` },
    { label: 'ORDER BY', q: `SELECT * FROM data ORDER BY ${App.headers[App.headers.length - 2] || App.headers[0]} DESC LIMIT 10` },
    { label: 'DISTINCT', q: `SELECT DISTINCT ${App.headers[1] || App.headers[0]} FROM data` },
  ];
  document.getElementById('sql-presets').innerHTML = presets.map(p =>
    `<button class="btn xs" onclick="document.getElementById('sql-input').value=\`${p.q}\`;runSQL()">${p.label}</button>`
  ).join('');
}

async function runSQL() {
  const q = document.getElementById('sql-input').value.trim();
  const errEl = document.getElementById('sql-error');
  errEl.style.display = 'none';
  if (!App.working.length) { showSQLError('No data loaded.'); return; }
  if (!q) { showSQLError('Enter a SQL query.'); return; }

  const startTime = Date.now();

  if (backendAvailable) {
    try {
      const result = await API.sql(App.working, App.headers, q, 'data');
      App.sqlLastResult = result.data;
      const elapsed = Date.now() - startTime;
      document.getElementById('sql-status').innerHTML = `<span style="color:var(--green)">✓</span> ${result.row_count} row(s) in ${elapsed}ms <span class="badge teal" style="margin-left:8px">DuckDB</span>`;
      renderSQLResult({ cols: result.columns, rows: result.data });
      notify(`Query returned ${result.row_count} row(s)`, 'ok');
    } catch (e) {
      showSQLError(e.message);
    }
  } else {
    // Client-side fallback SQL
    try {
      const result = executeSQLClientSide(q, App.working, App.headers);
      App.sqlLastResult = result.rows;
      document.getElementById('sql-status').innerHTML = `${result.rows.length} row(s) <span class="badge amber" style="margin-left:8px">Client-side</span>`;
      renderSQLResult(result);
      notify(`Query returned ${result.rows.length} row(s)`, 'ok');
    } catch (e) { showSQLError(e.message); }
  }
}

function showSQLError(msg) {
  const el = document.getElementById('sql-error');
  el.textContent = '✗ ' + msg;
  el.style.display = 'block';
}

function renderSQLResult(result) {
  const card = document.getElementById('sql-result-card');
  card.style.display = 'block';
  document.getElementById('sql-result-info').textContent = `${result.rows.length} rows × ${result.cols.length} columns`;
  const t = document.getElementById('sql-table');
  t.querySelector('thead').innerHTML = `<tr>${result.cols.map(c => `<th>${c}</th>`).join('')}</tr>`;
  t.querySelector('tbody').innerHTML = result.rows.slice(0, 200).map(r => `<tr>${result.cols.map(c => {
    const v = r[c] !== undefined ? r[c] : '';
    const cls = !isNaN(parseFloat(v)) && v !== '' ? 'num' : 'tx';
    return `<td class="${cls}">${v}</td>`;
  }).join('')}</tr>`).join('');
}

function exportSQLResult() {
  if (!App.sqlLastResult.length) { notify('No SQL results', 'err'); return; }
  const cols = Object.keys(App.sqlLastResult[0]);
  const csv = [cols.join(','), ...App.sqlLastResult.map(r => cols.map(c => `"${r[c] || ''}"`).join(','))].join('\n');
  download('sql_result.csv', csv);
  notify('SQL results exported!', 'ok');
}

// Client-side SQL fallback (basic)
function executeSQLClientSide(query, data, allHeaders) {
  const q = query.trim().replace(/\s+/g, ' ');
  const uq = q.toUpperCase();
  if (!uq.startsWith('SELECT')) throw new Error('Only SELECT queries supported');
  const fromMatch = q.match(/\bFROM\s+\w+/i);
  if (!fromMatch) throw new Error('Missing FROM clause');
  const selectPart = q.match(/SELECT\s+(.+?)\s+FROM/i)[1].trim();
  let rows = data.map(r => ({ ...r }));
  const whereMatch = q.match(/\bWHERE\s+(.+?)(?=\s+GROUP BY|\s+ORDER BY|\s+LIMIT|$)/i);
  if (whereMatch) {
    const cond = whereMatch[1].trim();
    const m = cond.match(/(\w+)\s*(=|!=|<>|>=|<=|>|<)\s*['"]?([^'"]+)['"]?/);
    if (m) {
      const [, col, op, val] = m;
      rows = rows.filter(r => {
        const rv = r[col] || '', cv = val.trim();
        const isN = !isNaN(parseFloat(rv));
        const nrv = parseFloat(rv), nv = parseFloat(cv);
        switch (op) {
          case '=': return isN ? nrv === nv : rv === cv;
          case '!=': case '<>': return isN ? nrv !== nv : rv !== cv;
          case '>': return nrv > nv; case '<': return nrv < nv;
          case '>=': return nrv >= nv; case '<=': return nrv <= nv;
          default: return true;
        }
      });
    }
  }
  const orderMatch = q.match(/\bORDER BY\s+(\w+)\s*(DESC|ASC)?/i);
  if (orderMatch) {
    const [, oc, dir] = orderMatch;
    rows.sort((a, b) => {
      const av = parseFloat(a[oc]) || a[oc], bv = parseFloat(b[oc]) || b[oc];
      return (dir || 'ASC').toUpperCase() === 'DESC' ? (bv > av ? 1 : -1) : (av > bv ? 1 : -1);
    });
  }
  const limitMatch = q.match(/\bLIMIT\s+(\d+)/i);
  if (limitMatch) rows = rows.slice(0, parseInt(limitMatch[1]));
  const outCols = selectPart === '*' ? allHeaders : selectPart.split(',').map(c => c.trim());
  return { cols: outCols, rows };
}
