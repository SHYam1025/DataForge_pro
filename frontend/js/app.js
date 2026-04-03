/**
 * ═══════════════════════════════════════════════════════════════
 *  DataForge Pro — Core App State & Navigation
 * ═══════════════════════════════════════════════════════════════
 */

// ─── APPLICATION STATE ────────────────────────────────────────
const App = {
  raw: [], headers: [], types: {},
  clean: [], working: [],
  ops: [], transforms: [],
  sqlHistory: [], sqlLastResult: [],
  chartInstance: null,
  datasetName: 'dataset',
  profile: null,
  backendMode: false,
};

// ─── SAMPLE DATASETS ──────────────────────────────────────────
const SAMPLES = {
  employees: `id,name,email,department,hire_date,salary,city,active
1,Alice Smith,alice@co.com,Engineering,2022-03-15,85000,Mumbai,true
2,bob jones,BOB@co.com,marketing,2021-07-20,55000,Delhi,TRUE
3,Carol White,carol@co.com,Sales,2023-01-10,62000,Bangalore,true
4,DAVID LEE,david@co.com,engineering,2024-06-01,,Pune,true
5,Eve Brown,eve@co.com,Sales,2021-11-30,58000,Mumbai,true
6,frank miller,frank@co.com,Marketing,2023-08-12,71000,,true
7,Grace Hall,grace@co.com,HR,2020-04-05,67000,Delhi,false
8,henry king,henry@co.com,HR,2022-09-14,64000,Kolkata,true
2,bob jones,BOB@co.com,marketing,2021-07-20,55000,Delhi,TRUE
9,Iris Lane,iris@co.com,Engineering,2023-03-28,92000,Hyderabad,true
10,james park,james@co.com,Sales,,45000,Chennai,true
11,Karen Ross,karen@co.com,Marketing,2022-12-01,73000,Mumbai,true
12,leo fox,leo@co.com,Engineering,2021-05-19,880000,Pune,true
13,Mia Cruz,mia@co.com,HR,2023-07-07,66000,Delhi,true
14,NEIL SHAW,neil@co.com,sales,2022-02-14,53000,Bangalore,true
15,Olivia Mann,olivia@co.com,Engineering,2024-01-20,97000,Mumbai,true
3,Carol White,carol@co.com,Sales,2023-01-10,62000,Bangalore,true
16,peter king,peter@co.com,Marketing,,69000,Hyderabad,true
17,Quinn Bell,quinn@co.com,HR,2021-08-11,61000,,true
18,Rachel Stone,rachel@co.com,Engineering,2020-11-25,89000,Chennai,true
19,sam woods,sam@co.com,sales,2023-05-30,49000,Kolkata,false
20,Tina Marsh,tina@co.com,Marketing,2022-06-18,75000,Mumbai,true`,

  sales: `order_id,product,category,salesperson,region,quantity,unit_price,order_date,status
1001,Laptop Pro,Electronics,Alice,North,2,75000,2024-01-05,completed
1002,office desk,furniture,Bob,South,5,12000,2024-01-07,completed
1003,Laptop Pro,Electronics,alice,NORTH,2,75000,2024-01-05,completed
1004,Monitor HD,Electronics,Carol,East,3,18500,2024-01-10,completed
1005,keyboard,accessories,Bob,south,10,2500,2024-01-12,Completed
1006,Mouse Wireless,accessories,David,West,15,1800,2024-01-15,completed
1007,Standing Desk,Furniture,,North,2,25000,2024-01-18,pending
1008,Laptop Pro,Electronics,Alice,North,1,75000,2024-01-20,completed
1009,webcam hd,Electronics,Eve,East,8,6500,2024-01-22,completed
1010,Office Chair,Furniture,Carol,South,3,15000,2024-01-25,COMPLETED
1011,Headphones,accessories,Bob,West,6,3200,2024-01-28,completed
1012,Tablet Mini,Electronics,Alice,North,,22000,2024-01-30,completed
1013,Desk Lamp,accessories,Frank,East,20,850,2024-02-02,completed
1014,Laptop Pro,Electronics,David,West,3,75000,2024-02-05,cancelled
1015,office chair,furniture,Eve,south,2,15000,2024-02-08,completed
1016,Monitor HD,Electronics,Carol,North,4,18500,2024-02-10,completed
1017,Keyboard,accessories,Frank,East,12,2500,2024-02-12,completed
1018,Webcam HD,Electronics,Alice,West,5,6500,2024-02-15,completed
1019,Tablet Mini,Electronics,,North,2,22000,2024-02-18,pending
1020,Standing Desk,Furniture,Bob,South,1,2500000,2024-02-20,completed`,

  survey: `respondent_id,age,gender,satisfaction,nps_score,product_usage,income_bracket,city,recommend,comments
R001,28,Male,4,8,daily,50000-75000,Mumbai,yes,Great product overall
R002,35,female,5,9,weekly,75000-100000,Delhi,yes,Very satisfied
R003,42,Male,3,6,monthly,100000+,Bangalore,maybe,Could be better
R004,25,FEMALE,5,10,daily,25000-50000,Pune,yes,Love it
R005,31,male,4,7,daily,50000-75000,Mumbai,yes,Good value
R006,,Female,3,5,rarely,75000-100000,Hyderabad,no,Too expensive
R007,29,Male,2,3,monthly,50000-75000,Chennai,no,Needs improvement
R008,38,female,5,9,weekly,,Delhi,yes,Excellent support
R009,45,Male,4,8,daily,100000+,Mumbai,yes,
R010,27,Female,5,10,daily,25000-50000,Kolkata,yes,Amazing experience
R001,28,Male,4,8,daily,50000-75000,Mumbai,yes,Great product overall
R011,33,male,3,6,monthly,75000-100000,Bangalore,maybe,Decent but pricey
R012,41,MALE,4,7,weekly,100000+,Pune,yes,Works as expected
R013,26,female,5,9,daily,25000-50000,Hyderabad,yes,Best in class
R014,39,Male,,4,rarely,50000-75000,Chennai,no,Disappointing
R015,52,Female,3,6,monthly,100000+,Mumbai,maybe,Average experience`
};

// ─── CSV PARSER (Client-side fallback) ────────────────────────
function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return null;
  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = smartSplit(lines[i]);
    if (vals.length === 0) continue;
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = (vals[idx] || '').trim().replace(/^"|"$/g, ''); });
    rows.push(obj);
  }
  return { headers, rows };
}

function smartSplit(line) {
  const result = []; let cur = ''; let inQ = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') { inQ = !inQ; continue; }
    if (line[i] === ',' && !inQ) { result.push(cur); cur = ''; continue; }
    cur += line[i];
  }
  result.push(cur);
  return result;
}

// ─── TYPE INFERENCE (Client-side fallback) ────────────────────
function inferTypes(headers, rows) {
  const types = {};
  headers.forEach(h => {
    const vals = rows.map(r => r[h]).filter(v => v !== '' && v !== null && v !== undefined);
    if (vals.length === 0) { types[h] = 'text'; return; }
    const ratio = vals.length;
    const numCount = vals.filter(v => !isNaN(parseFloat(v)) && isFinite(v)).length;
    const dateCount = vals.filter(v => /\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4}/.test(v)).length;
    const boolCount = vals.filter(v => /^(true|false|yes|no|1|0)$/i.test(v.trim())).length;
    if (numCount / ratio > 0.8) types[h] = 'number';
    else if (dateCount / ratio > 0.6) types[h] = 'date';
    else if (boolCount / ratio > 0.8) types[h] = 'boolean';
    else types[h] = 'text';
  });
  return types;
}

// ─── STATS HELPERS ────────────────────────────────────────────
function numericVals(col, data) { return data.map(r => parseFloat(r[col])).filter(v => !isNaN(v)); }
function mean(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0; }
function median(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
function mode(arr) {
  if (!arr.length) return '';
  const freq = {}; arr.forEach(v => freq[v] = (freq[v] || 0) + 1);
  return Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0];
}
function stddev(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr); return Math.sqrt(arr.reduce((s, v) => s + Math.pow(v - m, 2), 0) / (arr.length - 1));
}
function iqr(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const q1 = s[Math.floor(s.length * 0.25)], q3 = s[Math.floor(s.length * 0.75)];
  return { q1, q3, iqr: q3 - q1, lo: q1 - 1.5 * (q3 - q1), hi: q3 + 1.5 * (q3 - q1) };
}
function fmt(v, dp = 1) { return typeof v === 'number' ? (Number.isInteger(v) ? v : v.toFixed(dp)) : v; }

// ─── LOAD DATA ────────────────────────────────────────────────
async function loadSample(name) {
  if (backendAvailable) {
    try {
      const result = await API.parseCSV(SAMPLES[name], name);
      App.raw = result.data;
      App.headers = result.headers;
      App.profile = result.profile;
      App.types = {};
      result.profile.columns.forEach(c => {
        const t = c.semantic_type;
        App.types[c.name] = t === 'numeric' ? 'number' : t === 'boolean' ? 'boolean' : t === 'date' ? 'date' : 'text';
      });
    } catch {
      loadSampleFallback(name);
    }
  } else {
    loadSampleFallback(name);
  }

  App.clean = App.raw.map(r => ({ ...r }));
  App.working = App.clean.map(r => ({ ...r }));
  App.ops = []; App.transforms = [];
  App.datasetName = name;
  afterLoad(name);
}

function loadSampleFallback(name) {
  const result = parseCSV(SAMPLES[name]);
  if (!result) return;
  App.raw = result.rows.map(r => ({ ...r }));
  App.headers = result.headers;
  App.types = inferTypes(App.headers, App.raw);
}

async function parseAndLoad() {
  const txt = document.getElementById('csv-paste').value.trim();
  if (!txt) { notify('Paste CSV data first', 'err'); return; }

  if (backendAvailable) {
    try {
      const result = await API.parseCSV(txt, 'custom');
      App.raw = result.data;
      App.headers = result.headers;
      App.profile = result.profile;
      App.types = {};
      result.profile.columns.forEach(c => {
        const t = c.semantic_type;
        App.types[c.name] = t === 'numeric' ? 'number' : t === 'boolean' ? 'boolean' : t === 'date' ? 'date' : 'text';
      });
    } catch (e) {
      notify('Backend parse failed, using client-side parser', 'info');
      const result = parseCSV(txt);
      if (!result) { notify('Could not parse CSV', 'err'); return; }
      App.raw = result.rows.map(r => ({ ...r }));
      App.headers = result.headers;
      App.types = inferTypes(App.headers, App.raw);
    }
  } else {
    const result = parseCSV(txt);
    if (!result) { notify('Could not parse CSV', 'err'); return; }
    App.raw = result.rows.map(r => ({ ...r }));
    App.headers = result.headers;
    App.types = inferTypes(App.headers, App.raw);
  }

  App.clean = App.raw.map(r => ({ ...r }));
  App.working = App.clean.map(r => ({ ...r }));
  App.ops = []; App.transforms = [];
  App.datasetName = 'custom';
  afterLoad('custom');
}

async function handleFileUpload(file) {
  if (!file) return;
  const ext = file.name.split('.').pop().toLowerCase();

  if (backendAvailable && (ext === 'xlsx' || ext === 'xls' || ext === 'csv')) {
    try {
      const result = await API.uploadFile(file);
      App.raw = result.data;
      App.headers = result.headers;
      App.profile = result.profile;
      App.types = {};
      result.profile.columns.forEach(c => {
        const t = c.semantic_type;
        App.types[c.name] = t === 'numeric' ? 'number' : t === 'boolean' ? 'boolean' : t === 'date' ? 'date' : 'text';
      });
      App.clean = App.raw.map(r => ({ ...r }));
      App.working = App.clean.map(r => ({ ...r }));
      App.ops = []; App.transforms = [];
      App.datasetName = result.dataset_name;
      afterLoad(result.dataset_name);
      return;
    } catch (e) {
      notify('Backend upload failed: ' + e.message, 'err');
    }
  }

  // Fallback: read as text
  const reader = new FileReader();
  reader.onload = ev => {
    document.getElementById('csv-paste').value = ev.target.result;
    parseAndLoad();
  };
  reader.readAsText(file);
}

function fileSelected(e) { handleFileUpload(e.target.files[0]); }
function dragOver(e) { e.preventDefault(); document.getElementById('drop-zone').classList.add('dragover'); }
function dragLeave(e) { document.getElementById('drop-zone').classList.remove('dragover'); }
function dropFile(e) { e.preventDefault(); dragLeave(e); handleFileUpload(e.dataTransfer.files[0]); }

function afterLoad(name) {
  updateHeaderBadges();
  buildProfile();
  buildCleanOps();
  buildTransformSelects();
  buildChartSelects();
  buildSQLPresets();
  buildStatsTable();
  showCleaned();
  generateAllCode();
  updatePipeline();
  buildQualityScore();
  notify(`Loaded "${name}" — ${App.raw.length} rows × ${App.headers.length} cols`, 'ok');
  switchPanel('profile');
}

function updateHeaderBadges() {
  const total = App.working.length, h = App.headers;
  const nullCount = h.reduce((s, col) => s + App.working.filter(r => r[col] === '' || r[col] === null || r[col] === undefined).length, 0);
  document.getElementById('ds-name').textContent = App.datasetName;
  document.getElementById('ds-rows').textContent = total;
  document.getElementById('ds-cols').textContent = h.length;
  document.getElementById('ds-nulls').textContent = nullCount;
  document.getElementById('sb-rows').textContent = `Rows: ${total}`;
  document.getElementById('sb-cols').textContent = `Cols: ${h.length}`;
  document.getElementById('badge-profile').textContent = `${h.length} cols`;
}

// ─── NAVIGATION ───────────────────────────────────────────────
function switchPanel(name) {
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('panel-' + name)?.classList.add('active');
  document.getElementById('nav-' + name)?.classList.add('active');
  if (name === 'visualize') { buildChartSelects(); if (App.working.length) setTimeout(buildChart, 50); }
  if (name === 'pipeline') { updatePipeline(); generateAllCode(); buildQualityScore(); }
  if (name === 'profile' && App.working.length) buildProfile();
  if (name === 'transform') buildTransformSelects();
  if (name === 'sql') buildSQLPresets();
  if (name === 'ai' && !document.getElementById('ai-chat-messages')?.children.length) {
    clearChat();
  }
}

// ─── NOTIFICATIONS ────────────────────────────────────────────
function notify(msg, type = 'info') {
  const el = document.createElement('div');
  el.className = `notify-item ${type}`;
  el.textContent = msg;
  const wrap = document.getElementById('notify');
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0'; el.style.transform = 'translateX(30px)'; el.style.transition = 'all .3s';
    setTimeout(() => el.remove(), 300);
  }, 3500);
}

// ─── INIT ─────────────────────────────────────────────────────
window.addEventListener('load', () => {
  // Wait for backend check, then load
  setTimeout(() => loadSample('employees'), 300);
});
