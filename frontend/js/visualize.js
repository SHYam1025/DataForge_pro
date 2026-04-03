/**
 * DataForge Pro — Visualization & Stats
 */

const CHART_COLORS = ['#00e5c0', '#5b9cf6', '#fbb040', '#ff6b6b', '#40d97b', '#c084fc', '#22d3ee', '#f472b6', '#a3e635', '#fb923c'];

function buildChartSelects() {
  const h = App.headers;
  ['chart-x', 'chart-y'].forEach(id => {
    const el = document.getElementById(id); if (!el) return;
    el.innerHTML = h.map(c => `<option value="${c}">${c}</option>`).join('');
  });
  const numCol = h.find(c => App.types[c] === 'number');
  if (numCol) document.getElementById('chart-y').value = numCol;
  const txtCol = h.find(c => App.types[c] === 'text' || App.types[c] === 'boolean');
  if (txtCol) document.getElementById('chart-x').value = txtCol;
  buildStatsTable();
}

function buildChart() {
  const type = document.getElementById('chart-type').value;
  const xCol = document.getElementById('chart-x').value;
  const yCol = document.getElementById('chart-y').value;
  const aggFn = document.getElementById('chart-agg').value;
  if (!App.working.length) { notify('No data loaded', 'err'); return; }

  const groups = {};
  App.working.forEach(r => {
    const k = r[xCol] || '(blank)';
    const v = parseFloat(r[yCol]);
    if (!groups[k]) groups[k] = [];
    if (!isNaN(v)) groups[k].push(v);
    else groups[k].push(0);
  });

  let labels = Object.keys(groups);
  let vals = labels.map(k => {
    const arr = groups[k];
    if (aggFn === 'sum') return arr.reduce((a, b) => a + b, 0);
    if (aggFn === 'avg') return mean(arr);
    if (aggFn === 'count') return arr.length;
    if (aggFn === 'max') return Math.max(...arr);
    if (aggFn === 'min') return Math.min(...arr);
    return arr.length;
  });

  if (!['scatter', 'histogram'].includes(type)) {
    const pairs = labels.map((l, i) => ({ l, v: vals[i] })).sort((a, b) => b.v - a.v);
    labels = pairs.map(p => p.l); vals = pairs.map(p => p.v);
  }

  const ctx = document.getElementById('main-chart').getContext('2d');
  if (App.chartInstance) App.chartInstance.destroy();
  const isPie = type === 'pie' || type === 'doughnut';
  const isBar = type === 'bar' || type === 'horizontalBar';

  const cfg = {
    type: type === 'horizontalBar' ? 'bar' : type,
    data: {
      labels,
      datasets: [{
        label: `${aggFn.toUpperCase()}(${yCol})`,
        data: vals.map(v => parseFloat(v.toFixed(2))),
        backgroundColor: isPie ? CHART_COLORS : CHART_COLORS[0] + 'cc',
        borderColor: isPie ? CHART_COLORS : CHART_COLORS[0],
        borderWidth: 1,
        borderRadius: isBar ? 6 : 0,
        tension: 0.3,
        fill: type === 'line' ? { target: 'origin', above: 'rgba(0,229,192,0.08)' } : false,
        pointBackgroundColor: CHART_COLORS[0],
        pointRadius: 4,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      indexAxis: type === 'horizontalBar' ? 'y' : 'x',
      plugins: {
        legend: { display: isPie, labels: { color: '#8a94b8', font: { family: 'JetBrains Mono', size: 12 }, padding: 16 } },
        tooltip: {
          backgroundColor: '#1c2030', borderColor: '#2a3050', borderWidth: 1,
          titleColor: '#dde2f0', bodyColor: '#8a94b8',
          titleFont: { family: 'JetBrains Mono', size: 12 }, bodyFont: { family: 'JetBrains Mono', size: 11 },
          callbacks: { label: ctx => `  ${aggFn.toUpperCase()}: ${ctx.raw.toLocaleString()}` }
        }
      },
      scales: isPie ? {} : {
        x: { grid: { color: '#1e2438' }, ticks: { color: '#4a5278', font: { family: 'JetBrains Mono', size: 11 } }, border: { color: '#1e2438' } },
        y: { grid: { color: '#1e2438' }, ticks: { color: '#4a5278', font: { family: 'JetBrains Mono', size: 11 }, callback: v => typeof v === 'number' ? v.toLocaleString() : v }, border: { color: '#1e2438' } }
      },
      animation: { duration: 700, easing: 'easeOutQuart' }
    }
  };
  App.chartInstance = new Chart(ctx, cfg);
  notify(`Chart: ${type} · ${labels.length} categories`, 'ok');
}

function buildStatsTable() {
  const numCols = App.headers.filter(c => App.types[c] === 'number');
  if (!numCols.length) { document.getElementById('stats-table').innerHTML = '<div style="padding:12px;font-family:var(--mono);font-size:12px;color:var(--text3)">No numeric columns.</div>'; return; }
  const cols = ['Column', 'Count', 'Mean', 'Median', 'Std Dev', 'Min', 'Max', 'Q1', 'Q3'];
  const rows = numCols.map(col => {
    const vals = numericVals(col, App.working);
    if (!vals.length) return null;
    const { q1, q3 } = iqr(vals);
    return { col, count: vals.length, mean: mean(vals).toFixed(2), median: median(vals).toFixed(2), std: stddev(vals).toFixed(2), min: Math.min(...vals), max: Math.max(...vals), q1: q1.toFixed(2), q3: q3.toFixed(2) };
  }).filter(Boolean);
  document.getElementById('stats-table').innerHTML = `<table>
    <thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>
      <td class="tx" style="color:var(--text)">${r.col}</td>
      <td class="num">${r.count}</td><td class="num">${r.mean}</td>
      <td class="num">${r.median}</td><td class="num">${r.std}</td>
      <td class="num">${r.min}</td><td class="num">${r.max}</td>
      <td class="num">${r.q1}</td><td class="num">${r.q3}</td>
    </tr>`).join('')}</tbody>
  </table>`;
}

function buildProfile() {
  const data = App.working, h = App.headers, types = App.types;
  const nullTotal = h.reduce((s, c) => s + data.filter(r => r[c] === '' || r[c] == null).length, 0);
  const dupCount = data.length - new Set(data.map(r => JSON.stringify(r))).size;

  document.getElementById('profile-metrics').innerHTML = `
    <div class="metric"><div class="metric-lbl">Total Rows</div><div class="metric-val teal">${data.length}</div></div>
    <div class="metric"><div class="metric-lbl">Columns</div><div class="metric-val">${h.length}</div></div>
    <div class="metric"><div class="metric-lbl">Null Values</div><div class="metric-val ${nullTotal ? 'amber' : 'green'}">${nullTotal}</div></div>
    <div class="metric"><div class="metric-lbl">Duplicates</div><div class="metric-val ${dupCount ? 'red' : 'green'}">${dupCount}</div></div>`;

  const cpEl = document.getElementById('col-profile');
  cpEl.innerHTML = h.map(col => {
    const vals = data.map(r => r[col] || '');
    const nonNull = vals.filter(v => v !== '');
    const nullPct = ((vals.length - nonNull.length) / vals.length * 100).toFixed(1);
    const unique = new Set(nonNull).size;
    const type = types[col];
    const nv = numericVals(col, data);
    const minV = nv.length ? Math.min(...nv) : '—';
    const maxV = nv.length ? Math.max(...nv) : '—';
    const samples = [...new Set(nonNull)].slice(0, 3).join(', ');
    const typeBadge = type === 'number' ? 'badge blue' : type === 'date' ? 'badge amber' : type === 'boolean' ? 'badge purple' : 'badge teal';
    const typeLabel = type === 'number' ? 'NUM' : type === 'date' ? 'DAT' : type === 'boolean' ? 'BOOL' : 'TXT';
    const fillPct = nonNull.length / vals.length * 100;
    return `<div class="col-row">
      <span class="col-name">${col}</span>
      <span class="col-type"><span class="${typeBadge}">${typeLabel}</span></span>
      <span class="col-null" style="color:${parseFloat(nullPct) > 5 ? 'var(--amber)' : 'var(--text2)'}">${nullPct}% null</span>
      <span class="col-uniq" style="color:var(--text2)">${unique} uniq</span>
      <span class="col-stat" style="color:var(--text2)">${nv.length ? fmt(minV) + ' / ' + fmt(maxV) : '—'}</span>
      <div class="col-bar" style="flex:1;margin:0 12px"><div class="col-bar-fill" style="width:${fillPct}%"></div></div>
      <span class="col-sample">${samples}</span>
    </div>`;
  }).join('');
}
