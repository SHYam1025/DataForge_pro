/**
 * DataForge Pro — Pipeline & Code Generation
 */
function updatePipeline() {
  const steps = [{ num: 1, op: 'load()', detail: `pd.read_csv('${App.datasetName}.csv')`, effect: `${App.raw.length} rows loaded` }];
  App.ops.forEach((op, i) => steps.push({ num: i + 2, op: op.id + '()', detail: op.name, effect: `@ ${op.timestamp}` }));
  steps.push({ num: steps.length + 1, op: 'export()', detail: 'to_excel / to_csv', effect: `${App.working.length} rows ready` });
  const el = document.getElementById('pipeline-steps');
  el.innerHTML = steps.map((s, i) => `${i > 0 ? '<div class="pipe-connector"></div>' : ''}<div class="pipe-step"><div class="step-num">${s.num}</div><span class="step-op">${s.op}</span><span class="step-detail">${s.detail}</span><span class="step-effect">${s.effect}</span></div>`).join('');
  document.getElementById('pipe-count').textContent = `${steps.length} steps`;
  document.getElementById('badge-pipeline').textContent = `${steps.length} steps`;
}

function buildQualityScore() {
  const data = App.working, h = App.headers, total = data.length * h.length;
  const nulls = h.reduce((s, c) => s + data.filter(r => r[c] === '' || r[c] == null).length, 0);
  const dups = data.filter((r, i, a) => a.findIndex(x => JSON.stringify(x) === JSON.stringify(r)) !== i).length;
  const nullPct = nulls / total * 100, dupPct = dups / data.length * 100;
  const score = Math.max(0, Math.min(100, Math.round(100 - nullPct - dupPct * 2)));
  const color = score >= 80 ? 'var(--green)' : score >= 60 ? 'var(--amber)' : 'var(--red)';
  document.getElementById('quality-score').innerHTML = `
    <div style="font-size:48px;font-weight:700;font-family:var(--mono);color:${color};text-align:center;padding:10px 0">${score}<span style="font-size:24px">%</span></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <div class="metric"><div class="metric-lbl">Completeness</div><div class="metric-val ${nullPct < 5 ? 'green' : 'amber'}">${(100 - nullPct).toFixed(1)}%</div></div>
      <div class="metric"><div class="metric-lbl">Uniqueness</div><div class="metric-val ${dupPct < 2 ? 'green' : 'red'}">${(100 - dupPct).toFixed(1)}%</div></div>
      <div class="metric"><div class="metric-lbl">Rows</div><div class="metric-val teal">${data.length}</div></div>
      <div class="metric"><div class="metric-lbl">Ops Applied</div><div class="metric-val">${App.ops.length}</div></div>
    </div>`;
}

function generateAllCode() { generatePythonCode(); generateSQLCode(); generateVBACode(); }

function generatePythonCode() {
  const ops = App.ops.map(op => {
    switch (op.id) {
      case 'remove_duplicates': return 'df.drop_duplicates(inplace=True)';
      case 'drop_null_rows': return 'df.dropna(inplace=True)';
      case 'fill_mean': return 'df.fillna(df.mean(numeric_only=True), inplace=True)';
      case 'fill_median': return 'df.fillna(df.median(numeric_only=True), inplace=True)';
      case 'title_case': return "df = df.apply(lambda c: c.str.title() if c.dtype=='object' else c)";
      case 'trim_whitespace': return "df = df.apply(lambda c: c.str.strip() if c.dtype=='object' else c)";
      case 'remove_outliers_iqr': return "for c in df.select_dtypes('number').columns:\n    Q1,Q3=df[c].quantile([.25,.75])\n    df=df[(df[c]>=Q1-1.5*(Q3-Q1))&(df[c]<=Q3+1.5*(Q3-Q1))]";
      default: return `# ${op.name || op.id}`;
    }
  });
  document.getElementById('python-code').innerHTML = `<span class="kw">import</span> pandas <span class="kw">as</span> pd\n<span class="kw">import</span> numpy <span class="kw">as</span> np\n\ndf = pd.<span class="fn">read_csv</span>(<span class="str">'${App.datasetName}.csv'</span>)\n<span class="fn">print</span>(<span class="str">f"Loaded: {len(df)} rows"</span>)\n\n${ops.length ? ops.join('\n') : '# No ops applied'}\n\ndf.<span class="fn">to_excel</span>(<span class="str">'cleaned_${App.datasetName}.xlsx'</span>, index=False)\n<span class="fn">print</span>(<span class="str">"Export complete."</span>)`;
}

function generateSQLCode() {
  document.getElementById('sql-code').innerHTML = `<span class="cmt">-- DataForge Pro SQL Cleaning Script</span>\n<span class="kw">SELECT</span> <span class="fn">COUNT</span>(*) <span class="kw">AS</span> total_rows <span class="kw">FROM</span> ${App.datasetName};\n\n<span class="cmt">-- Find duplicates</span>\n<span class="kw">SELECT</span> *, <span class="fn">COUNT</span>(*) <span class="kw">AS</span> cnt\n<span class="kw">FROM</span> ${App.datasetName}\n<span class="kw">GROUP BY</span> ${App.headers.slice(0, 3).join(', ')}\n<span class="kw">HAVING</span> <span class="fn">COUNT</span>(*) > 1;\n\n<span class="cmt">-- Remove duplicates (CTE)</span>\n<span class="kw">WITH</span> ranked <span class="kw">AS</span> (\n  <span class="kw">SELECT</span> *, ROW_NUMBER() OVER (PARTITION BY ${App.headers[0]} ORDER BY ${App.headers[0]}) AS rn\n  <span class="kw">FROM</span> ${App.datasetName}\n)\n<span class="kw">DELETE FROM</span> ranked <span class="kw">WHERE</span> rn > 1;`;
}

function generateVBACode() {
  document.getElementById('vba-code').innerHTML = `<span class="kw">Sub</span> <span class="fn">DataForge_Clean</span>()\n    <span class="kw">Dim</span> ws <span class="kw">As</span> Worksheet\n    <span class="kw">Set</span> ws = ActiveSheet\n    ws.UsedRange.RemoveDuplicates Columns:=Array(1,2,3), Header:=xlYes\n    <span class="kw">Dim</span> c <span class="kw">As</span> Range\n    <span class="kw">For Each</span> c <span class="kw">In</span> ws.UsedRange\n        <span class="kw">If</span> VarType(c.Value)=vbString <span class="kw">Then</span> c.Value=Trim(c.Value)\n    <span class="kw">Next</span>\n    ws.Columns.AutoFit\n    MsgBox <span class="str">"Cleaning complete!"</span>\n<span class="kw">End Sub</span>`;
}
