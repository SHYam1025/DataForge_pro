/**
 * ═══════════════════════════════════════════════════════════════
 *  DataForge Pro — API Integration Layer
 *  Centralized backend communication
 * ═══════════════════════════════════════════════════════════════
 */

const API_BASE = window.location.origin.includes('file://') 
  ? 'http://localhost:8000/api' 
  : `${window.location.origin}/api`;

const API = {
  /** Check backend health */
  async health() {
    try {
      const r = await fetch(`${API_BASE}/health`);
      return await r.json();
    } catch { return null; }
  },

  /** Upload CSV/Excel file */
  async uploadFile(file) {
    const form = new FormData();
    form.append('file', file);
    const r = await fetch(`${API_BASE}/upload`, { method: 'POST', body: form });
    if (!r.ok) throw new Error((await r.json()).detail || 'Upload failed');
    return await r.json();
  },

  /** Parse CSV text */
  async parseCSV(csvText, datasetName = 'custom') {
    const r = await fetch(`${API_BASE}/parse-csv`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csv_text: csvText, dataset_name: datasetName }),
    });
    if (!r.ok) throw new Error((await r.json()).detail || 'Parse failed');
    return await r.json();
  },

  /** Apply cleaning operations */
  async clean(data, headers, operations, config = {}) {
    const r = await fetch(`${API_BASE}/clean`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data, headers, operations, config }),
    });
    if (!r.ok) throw new Error((await r.json()).detail || 'Cleaning failed');
    return await r.json();
  },

  /** One-click auto-clean */
  async autoClean(data, headers) {
    const r = await fetch(`${API_BASE}/auto-clean`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data, headers }),
    });
    if (!r.ok) throw new Error((await r.json()).detail || 'Auto-clean failed');
    return await r.json();
  },

  /** Profile dataset */
  async profile(data, headers) {
    const r = await fetch(`${API_BASE}/profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data, headers }),
    });
    if (!r.ok) throw new Error((await r.json()).detail || 'Profile failed');
    return await r.json();
  },

  /** Execute SQL query (DuckDB) */
  async sql(data, headers, query, tableName = 'data') {
    const r = await fetch(`${API_BASE}/sql`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data, headers, query, table_name: tableName }),
    });
    if (!r.ok) {
      const err = await r.json();
      throw new Error(err.detail || 'SQL failed');
    }
    return await r.json();
  },

  /** Get SQL presets */
  async sqlPresets(headers, tableName = 'data') {
    const r = await fetch(`${API_BASE}/sql/presets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ headers, table_name: tableName }),
    });
    return await r.json();
  },

  /** Export as CSV (returns blob) */
  async exportCSV(data, headers, filename) {
    const r = await fetch(`${API_BASE}/export/csv`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data, headers, filename }),
    });
    return await r.blob();
  },

  /** Export as Excel (returns blob) */
  async exportExcel(data, headers, filename) {
    const r = await fetch(`${API_BASE}/export/excel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data, headers, filename }),
    });
    return await r.blob();
  },

  /** AI: Suggest cleaning steps */
  async aiSuggest(data, headers) {
    const r = await fetch(`${API_BASE}/ai/suggest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data, headers }),
    });
    if (!r.ok) throw new Error('AI suggestion failed');
    return await r.json();
  },

  /** AI: Explain dataset */
  async aiExplain(data, headers) {
    const r = await fetch(`${API_BASE}/ai/explain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data, headers }),
    });
    if (!r.ok) throw new Error('AI explanation failed');
    return await r.json();
  },

  /** AI: NL to SQL */
  async aiNL2SQL(question, headers, tableName = 'data') {
    const r = await fetch(`${API_BASE}/ai/nl2sql`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, headers, table_name: tableName }),
    });
    if (!r.ok) throw new Error('NL2SQL failed');
    return await r.json();
  },

  /** AI: Chat with data (Gemini) */
  async aiChat(question, data, headers, context = '') {
    const r = await fetch(`${API_BASE}/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, data, headers, context }),
    });
    if (!r.ok) throw new Error('Chat failed');
    return await r.json();
  },

  /** AI: Explain chart (Gemini) */
  async aiExplainChart(chartType, xCol, yCol, aggFn, data, headers) {
    const r = await fetch(`${API_BASE}/ai/explain-chart`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chart_type: chartType, x_col: xCol, y_col: yCol, agg_fn: aggFn, data, headers }),
    });
    if (!r.ok) throw new Error('Chart explain failed');
    return await r.json();
  },

  /** AI: Explain cleaning actions (Gemini) */
  async aiExplainActions(operations, beforeStats, afterStats, data, headers) {
    const r = await fetch(`${API_BASE}/ai/explain-actions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operations, before_stats: beforeStats, after_stats: afterStats, data, headers }),
    });
    if (!r.ok) throw new Error('Action explain failed');
    return await r.json();
  },

  /** AI: Business insights (Gemini) */
  async aiInsights(data, headers, role = 'data analyst') {
    const r = await fetch(`${API_BASE}/ai/insights`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data, headers, role }),
    });
    if (!r.ok) throw new Error('Insights failed');
    return await r.json();
  },

  /** AI: Status */
  async aiStatus() {
    try {
      const r = await fetch(`${API_BASE}/ai/status`);
      return await r.json();
    } catch { return { gemini_available: false, llm_available: false, rule_engine: true }; }
  },

  /** CRUD: Edit row */
  async editRow(data, headers, rowIndex, updatedRow) {
    const r = await fetch(`${API_BASE}/crud/edit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data, headers, row_index: rowIndex, updated_row: updatedRow }),
    });
    return await r.json();
  },

  /** CRUD: Delete rows */
  async deleteRows(data, headers, rowIndices) {
    const r = await fetch(`${API_BASE}/crud/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data, headers, row_indices: rowIndices }),
    });
    return await r.json();
  },
};

// Check if backend is available
let backendAvailable = false;
API.health().then(h => {
  backendAvailable = !!h;
  if (h) console.log('✅ DataForge Pro Backend connected:', h);
  else console.warn('⚠️ Backend not running — using client-side fallbacks');
});
