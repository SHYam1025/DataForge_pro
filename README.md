<p align="center">
  <img src="https://img.shields.io/badge/Python-3.10+-3776AB?logo=python&logoColor=white" alt="Python">
  <img src="https://img.shields.io/badge/FastAPI-0.100+-009688?logo=fastapi&logoColor=white" alt="FastAPI">
  <img src="https://img.shields.io/badge/Google_Gemini-AI_Powered-8E75B2?logo=google&logoColor=white" alt="Gemini">
  <img src="https://img.shields.io/badge/DuckDB-SQL_Engine-FFC107?logo=duckdb&logoColor=black" alt="DuckDB">
  <img src="https://img.shields.io/badge/Chart.js-Visualization-FF6384?logo=chartdotjs&logoColor=white" alt="Chart.js">
  <img src="https://img.shields.io/badge/License-MIT-green" alt="License">
</p>

# ⚡ DataForge Pro — AI-Powered Data Processing Platform

<p align="center">
  <strong>Clean → Transform → Query → Visualize → Understand</strong><br>
  <em>Production-grade data platform with Google Gemini AI for intelligent insights</em>
</p>

<p align="center">
  <img src="assets/dashboard.png" alt="DataForge Pro Dashboard" width="800">
</p>


> 🤖 **Chat with your data in plain English** — Gemini AI explains what your data means, what's wrong with it, and exactly what to do next.

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| 💬 **Chat with Data** | Ask questions in plain English — Gemini AI explains your data |
| 📥 **Multi-format Upload** | CSV, Excel (.xlsx) with drag & drop |
| 🧹 **20+ Cleaning Ops** | Dedup, null handling, case fix, outlier detection (IQR + Z-score) |
| ⚡ **One-Click Auto Clean** | AI-powered intelligent cleaning pipeline |
| 🤖 **AI Assistant** | Cleaning suggestions, dataset explanation, business insights |
| 📊 **Chart Interpretation** | Gemini explains what your charts mean for business |
| 💼 **Business Insights** | Role-specific insights (Data Analyst, HR, Sales, etc.) |
| 💾 **DuckDB SQL Engine** | Real SQL queries + natural language → SQL conversion |
| 📊 **Dynamic Charts** | Bar, line, pie, scatter, doughnut with Chart.js |
| ✏️ **CRUD Operations** | Inline cell editing, row deletion |
| 🔄 **Transform Pipeline** | Sort, filter, group-by/pivot, column select |
| 📈 **Data Profiling** | Semantic type detection, null analysis, quality scoring |
| 📝 **Code Generation** | Auto-generate Python (Pandas), SQL, Excel VBA scripts |
| ⬇ **Multi-format Export** | CSV, Excel, JSON |

<p align="center">
  <img src="assets/cleaning.png" alt="DataForge Pro Cleaning Engine" width="800">
</p>


---

## 🤖 AI-Powered Intelligence (Gemini)

| Feature | Without API Key | With Gemini Key |
|---------|:--------------:|:---------------:|
| 💬 Chat with data | ✅ Rule-based | ✅ **Gemini AI** |
| 🧹 Cleaning suggestions | ✅ | ✅ + LLM insights |
| 📋 Dataset explanation | ✅ | ✅ + deep analysis |
| 📊 Chart interpretation | ❌ | ✅ **Business language** |
| 💼 Business insights | ❌ | ✅ **Role-specific** |
| 🔧 NL → SQL | ✅ Pattern matching | ✅ **Gemini SQL** |

> **No API key?** No problem — full rule-based intelligence works out of the box.

---

## 🏗️ Architecture

```
DataForge_pro/
├── backend/
│   ├── main.py                 # FastAPI entry point
│   ├── requirements.txt
│   ├── .env.example            # Environment template
│   ├── routers/
│   │   ├── upload.py           # File upload & CSV parsing
│   │   ├── process.py          # Cleaning & CRUD operations
│   │   ├── query.py            # DuckDB SQL engine
│   │   ├── export.py           # CSV/Excel/JSON export
│   │   └── ai.py               # AI endpoints (Chat, Insights, Charts)
│   └── engine/
│       ├── profiler.py         # Column-aware data profiling
│       ├── cleaning.py         # Pandas cleaning engine (20+ ops)
│       └── ai_engine.py        # Gemini AI + rule-based engine
├── frontend/
│   ├── index.html              # Main application
│   ├── css/main.css            # Dark glassmorphism design system
│   └── js/
│       ├── api.js              # Backend API layer
│       ├── app.js              # Core state management
│       ├── cleaning.js         # Cleaning UI
│       ├── transform.js        # Transform operations
│       ├── sql.js              # SQL panel (DuckDB)
│       ├── visualize.js        # Charts & statistics
│       ├── ai.js               # AI chat + suggestions + insights
│       ├── crud.js             # Row editing/deletion
│       ├── pipeline.js         # Pipeline & code gen
│       └── export.js           # Export functions
├── .gitignore
└── README.md
```

---

## 🚀 Quick Start

### 1. Clone & Setup
```bash
git clone https://github.com/SHYam1025/DataForge_pro.git
cd DataForge_pro
```

### 2. Backend Setup
```bash
cd backend
python -m venv venv
source venv/bin/activate        # macOS/Linux
# venv\Scripts\activate          # Windows
pip install -r requirements.txt
```

### 3. Configure Gemini AI (Optional)
```bash
cp .env.example .env
# Edit .env and add your Gemini API key
# Get key from: https://aistudio.google.com/app/apikey
```

### 4. Run
```bash
python main.py
```

### 5. Open Browser
```
http://localhost:8000
```

> **Note:** The frontend also works standalone! Just open `frontend/index.html` in your browser. Backend features (Gemini AI, DuckDB SQL, Excel export) require the server.

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | Python 3.10+, FastAPI, Uvicorn |
| **Data Engine** | Pandas, NumPy, SciPy |
| **SQL Engine** | DuckDB (in-memory analytical DB) |
| **AI/LLM** | Google Gemini 2.0 Flash (REST API) |
| **AI Fallback** | GROQ / OpenAI (optional) |
| **Frontend** | Vanilla HTML/CSS/JS (no framework) |
| **Charts** | Chart.js 4.x |
| **Design** | Dark glassmorphism + micro-animations |
| **Fonts** | Inter, JetBrains Mono |

---

## 📋 Resume Bullet Points

> Use these for your **Data Analyst / Data Engineer / AI Engineer** resume:

- **Built DataForge Pro**, a production-grade AI-powered data processing platform using FastAPI, Pandas, DuckDB, and Gemini AI — enabling non-technical users to clean, analyze, and understand data through natural language conversation
- **Integrated Google Gemini 2.0 Flash** for real-time data interpretation — users can chat with their data in plain English and receive actionable business insights with role-specific recommendations
- **Designed a column-aware AI engine** that detects 7+ semantic types (name, email, phone, date, numeric, categorical, boolean) and auto-suggests cleaning operations
- **Built DuckDB-powered SQL engine** with natural language to SQL conversion — users type questions in English, Gemini generates and executes SQL queries
- **Implemented 20+ automated data cleaning operations** including IQR/Z-score outlier detection, smart null handling, case standardization, and email/phone validation
- **Created AI chart interpretation** — Gemini analyzes visualizations and explains patterns, outliers, and business implications in simple language

---

## 📦 Deployment

### Docker
```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY backend/ ./backend/
COPY frontend/ ./frontend/
RUN pip install -r backend/requirements.txt
EXPOSE 8000
CMD ["python", "backend/main.py"]
```

### Cloud (Railway / Render)
1. Push to GitHub
2. Connect repo to Railway/Render
3. Set build command: `pip install -r backend/requirements.txt`
4. Set start command: `cd backend && python main.py`
5. Add `GEMINI_API_KEY` as environment variable

---

## 📄 License

MIT License — Free for personal and commercial use.

---

<p align="center">
  <strong>DataForge Pro v2.0</strong> — AI-Powered Data Intelligence<br>
  <em>Built by <a href="https://github.com/SHYam1025">Shyam Pathak</a></em>
</p>
 