/**
 * DataForge Pro — AI Assistant Panel (Gemini-Powered)
 * Chat with data, explain charts, get business insights
 */

// Chat history
let chatHistory = [];

// ─── CHAT WITH DATA ─────────────────────────────────
async function sendChat() {
  const input = document.getElementById('ai-chat-input');
  const q = input.value.trim();
  if (!q) return;
  if (!App.working.length) { notify('Load data first', 'err'); return; }

  // Add user message to chat
  addChatMessage('user', q);
  input.value = '';

  // Show typing indicator
  const typingId = addChatMessage('ai', '<div class="ai-loading"><div class="spinner"></div>Gemini is analyzing your data...</div>', true);

  try {
    if (backendAvailable) {
      const context = chatHistory.slice(-4).map(m => `${m.role}: ${m.text}`).join('\n');
      const result = await API.aiChat(q, App.working, App.headers, context);
      removeChatMessage(typingId);
      addChatMessage('ai', formatMarkdown(result.answer), false, result.gemini_powered);
      chatHistory.push({ role: 'user', text: q });
      chatHistory.push({ role: 'ai', text: result.answer });
    } else {
      removeChatMessage(typingId);
      addChatMessage('ai', '⚠️ Backend not running. Start with: `python backend/main.py`');
    }
  } catch (e) {
    removeChatMessage(typingId);
    addChatMessage('ai', `❌ Error: ${e.message}. Make sure the backend is running.`);
  }
}

function addChatMessage(role, content, isTemp = false, geminiPowered = false) {
  const container = document.getElementById('ai-chat-messages');
  const id = 'msg-' + Date.now();
  const isUser = role === 'user';
  const div = document.createElement('div');
  div.id = id;
  div.className = `chat-msg ${isUser ? 'chat-user' : 'chat-ai'}`;
  div.innerHTML = `
    <div class="chat-avatar">${isUser ? '👤' : '🤖'}</div>
    <div class="chat-bubble ${isUser ? 'bubble-user' : 'bubble-ai'}">
      ${isTemp ? content : `<div class="chat-content">${content}</div>`}
      ${!isUser && !isTemp && geminiPowered ? '<div class="chat-badge">✨ Gemini</div>' : ''}
    </div>`;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
  return id;
}

function removeChatMessage(id) {
  document.getElementById(id)?.remove();
}

function formatMarkdown(text) {
  if (!text) return '';
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code style="background:var(--bg);padding:2px 6px;border-radius:4px;font-size:11px">$1</code>')
    .replace(/^### (.+)$/gm, '<div style="font-size:14px;font-weight:700;color:var(--text);margin:10px 0 6px">$1</div>')
    .replace(/^## (.+)$/gm, '<div style="font-size:15px;font-weight:700;color:var(--text);margin:12px 0 6px">$1</div>')
    .replace(/^• /gm, '→ ')
    .replace(/^- /gm, '→ ')
    .replace(/\n/g, '<br>');
}

// Quick question buttons
function askQuick(question) {
  document.getElementById('ai-chat-input').value = question;
  sendChat();
}

// ─── CLEANING SUGGESTIONS ───────────────────────────
async function loadAISuggestions() {
  if (!App.working.length) { notify('Load data first', 'err'); return; }
  const c = document.getElementById('ai-suggestions');
  c.innerHTML = '<div class="ai-loading"><div class="spinner"></div>Analyzing with Gemini...</div>';
  if (backendAvailable) {
    try { const r = await API.aiSuggest(App.working, App.headers); renderAISuggestions(r); return; } catch (e) { notify('AI failed: ' + e.message, 'err'); }
  }
  renderAISuggestions({ suggestions: generateClientSuggestions(), quality_score: calcQuality(), llm_available: false, llm_insight: null });
}

function generateClientSuggestions() {
  const s = [], data = App.working, h = App.headers;
  const dups = data.length - new Set(data.map(r => JSON.stringify(r))).size;
  if (dups > 0) s.push({ priority: 1, category: 'Dedup', title: 'Remove Duplicates', description: `${dups} duplicate rows`, action: 'remove_duplicates', impact: `Remove ${dups} rows`, icon: '🗑' });
  h.forEach(col => {
    const nc = data.filter(r => r[col] === '' || r[col] == null).length;
    if (nc > data.length * 0.1) {
      const isN = App.types[col] === 'number';
      s.push({ priority: 2, category: 'Nulls', title: `Fill '${col}' nulls`, description: `${(nc / data.length * 100).toFixed(1)}% missing`, action: isN ? 'fill_median' : 'fill_mode', impact: `Fill ${nc} values`, icon: isN ? '📊' : '🔁' });
    }
  });
  h.forEach(col => {
    if (App.types[col] !== 'number') return;
    const vals = numericVals(col, data); if (vals.length < 4) return;
    const { lo, hi } = iqr(vals);
    const out = vals.filter(v => v < lo || v > hi).length;
    if (out > 0) s.push({ priority: 4, category: 'Outliers', title: `${out} outliers in '${col}'`, description: `Outside [${lo.toFixed(0)}, ${hi.toFixed(0)}]`, action: 'remove_outliers_iqr', impact: `Review ${out} values`, icon: '📉' });
  });
  s.push({ priority: 0, category: 'Hygiene', title: 'Trim whitespace', description: 'Remove spaces', action: 'trim_whitespace', impact: 'Clean text', icon: '↔' });
  return s.sort((a, b) => a.priority - b.priority);
}

function calcQuality() {
  const d = App.working, h = App.headers, t = d.length * h.length;
  const n = h.reduce((s, c) => s + d.filter(r => r[c] === '' || r[c] == null).length, 0);
  const dp = d.length - new Set(d.map(r => JSON.stringify(r))).size;
  return Math.max(0, Math.min(100, Math.round(100 - (n / t * 100) - (dp / d.length * 100 * 2))));
}

function renderAISuggestions(result) {
  const c = document.getElementById('ai-suggestions');
  let h = '';
  if (result.quality_score !== undefined) {
    const cl = result.quality_score >= 80 ? 'var(--green)' : result.quality_score >= 60 ? 'var(--amber)' : 'var(--red)';
    h += `<div style="text-align:center;padding:8px 0"><div style="font-size:36px;font-weight:700;font-family:var(--mono);color:${cl}">${result.quality_score}<span style="font-size:18px">%</span></div><div style="font-size:11px;color:var(--text3);font-family:var(--mono)">Quality Score</div></div>`;
  }
  result.suggestions.forEach(s => {
    h += `<div class="ai-suggestion" onclick="applySuggestedOp('${s.action}')"><div class="sug-icon">${s.icon}</div><div class="sug-info"><div class="sug-title">${s.title}</div><div class="sug-desc">${s.description}</div><div class="sug-impact">→ ${s.impact}</div></div><span class="badge purple" style="font-size:9px">${s.category}</span></div>`;
  });
  if (result.llm_insight) h += `<div class="ai-card" style="margin-top:12px"><div class="card-title" style="margin-bottom:8px">✨ Gemini Insight</div><div style="font-size:12px;color:var(--text2);line-height:1.8;white-space:pre-wrap">${formatMarkdown(result.llm_insight)}</div></div>`;
  c.innerHTML = h;
}

function applySuggestedOp(action) {
  const chk = document.getElementById('chk-' + action);
  if (chk) { chk.checked = true; document.getElementById('op-' + action)?.classList.add('selected'); switchPanel('clean'); notify(`Selected "${action}"`, 'info'); }
}

// ─── EXPLAIN DATASET ────────────────────────────────
async function loadAIExplanation() {
  if (!App.working.length) { notify('Load data first', 'err'); return; }
  const c = document.getElementById('ai-explanation');
  c.innerHTML = '<div class="ai-loading"><div class="spinner"></div>Gemini is studying your data...</div>';
  if (backendAvailable) {
    try {
      const r = await API.aiExplain(App.working, App.headers);
      let html = '<div style="font-size:13px;line-height:2;color:var(--text2)">';
      r.explanations.forEach(e => html += `<div>${e}</div>`);
      html += '</div>';
      if (r.llm_explanation) html += `<div class="ai-card" style="margin-top:14px"><div class="card-title" style="margin-bottom:8px">✨ Gemini Analysis</div><div style="font-size:12px;color:var(--text2);line-height:1.9">${formatMarkdown(r.llm_explanation)}</div></div>`;
      c.innerHTML = html; return;
    } catch {}
  }
  const d = App.working, hd = App.headers;
  const nt = hd.reduce((s, col) => s + d.filter(r => r[col] === '' || r[col] == null).length, 0);
  const dc = d.length - new Set(d.map(r => JSON.stringify(r))).size;
  c.innerHTML = `<div style="font-size:13px;line-height:2;color:var(--text2)"><div>📋 ${d.length} rows × ${hd.length} cols</div><div>📊 Quality: ${calcQuality()}%</div><div>${nt > 0 ? '⚠️' : '✅'} Nulls: ${nt}</div><div>${dc > 0 ? '⚠️' : '✅'} Duplicates: ${dc}</div></div>`;
}

// ─── EXPLAIN CHART ──────────────────────────────────
async function explainCurrentChart() {
  if (!App.working.length || !App.chartInstance) { notify('Create a chart first', 'err'); return; }
  const btn = document.getElementById('btn-explain-chart');
  const container = document.getElementById('chart-explanation');
  if (btn) btn.disabled = true;
  container.innerHTML = '<div class="ai-loading"><div class="spinner"></div>Gemini is interpreting your chart...</div>';
  container.style.display = 'block';

  const chartType = document.getElementById('chart-type').value;
  const xCol = document.getElementById('chart-x').value;
  const yCol = document.getElementById('chart-y').value;
  const aggFn = document.getElementById('chart-agg').value;

  try {
    const result = await API.aiExplainChart(chartType, xCol, yCol, aggFn, App.working, App.headers);
    container.innerHTML = `<div class="ai-card"><div class="card-title" style="margin-bottom:8px">✨ Chart Interpretation</div><div style="font-size:13px;color:var(--text2);line-height:1.9">${formatMarkdown(result.explanation)}</div>${result.gemini_powered ? '<div class="chat-badge" style="margin-top:8px">✨ Powered by Gemini</div>' : ''}</div>`;
  } catch (e) {
    container.innerHTML = `<div style="color:var(--red);font-size:12px">Chart interpretation failed: ${e.message}</div>`;
  }
  if (btn) btn.disabled = false;
}

// ─── BUSINESS INSIGHTS ──────────────────────────────
async function loadBusinessInsights() {
  if (!App.working.length) { notify('Load data first', 'err'); return; }
  const role = document.getElementById('insights-role')?.value || 'data analyst';
  const c = document.getElementById('ai-insights-content');
  c.innerHTML = '<div class="ai-loading"><div class="spinner"></div>Gemini is generating business insights...</div>';

  try {
    const result = await API.aiInsights(App.working, App.headers, role);
    c.innerHTML = `<div style="font-size:13px;color:var(--text2);line-height:1.9">${formatMarkdown(result.insights)}</div>${result.gemini_powered ? '<div class="chat-badge" style="margin-top:8px">✨ Powered by Gemini</div>' : ''}`;
  } catch (e) {
    c.innerHTML = `<div style="color:var(--red)">Insights failed: ${e.message}</div>`;
  }
}

// ─── NL2SQL ─────────────────────────────────────────
async function handleNL2SQL() {
  const q = document.getElementById('nl-sql-input').value.trim();
  if (!q) { notify('Enter a question', 'err'); return; }
  const o = document.getElementById('nl-sql-output');
  o.innerHTML = '<div class="ai-loading"><div class="spinner"></div>Converting to SQL...</div>';
  if (backendAvailable) {
    try {
      const r = await API.aiNL2SQL(q, App.headers, 'data');
      o.innerHTML = `<div style="font-family:var(--mono);font-size:13px;padding:12px;background:var(--bg);border:1px solid var(--border);border-radius:var(--r)"><div style="color:var(--text3);font-size:10px;margin-bottom:6px">SQL <span class="badge ${r.confidence === 'high' ? 'green' : 'amber'}">${r.confidence}</span></div><div style="color:var(--teal)">${r.recommended_sql}</div><button class="btn xs primary" style="margin-top:8px" onclick="document.getElementById('sql-input').value='${r.recommended_sql.replace(/'/g, "\\'")}';switchPanel('sql');runSQL()">Run →</button></div>`;
    } catch { o.innerHTML = '<div style="color:var(--red)">Failed</div>'; }
  } else { o.innerHTML = '<div style="color:var(--text3);font-size:12px">Requires backend</div>'; }
}

// ─── CLEAR CHAT ─────────────────────────────────────
function clearChat() {
  chatHistory = [];
  const container = document.getElementById('ai-chat-messages');
  container.innerHTML = '';
  addChatMessage('ai', "👋 Hi! I'm **DataForge AI** powered by Google Gemini.\n\nI can help you understand your data. Try asking me:\n→ *\"What's wrong with my data?\"*\n→ *\"What should I clean first?\"*\n→ *\"Show me chart ideas\"*\n→ *\"Explain this data for my manager\"*\n\nJust type your question below! 👇", false, true);
}
