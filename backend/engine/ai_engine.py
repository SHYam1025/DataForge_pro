"""
═══════════════════════════════════════════════════════════════
 DataForge Pro — AI Engine (Gemini-Powered)
 Google Gemini for intelligent data understanding,
 chat with data, chart interpretation, and business insights.
═══════════════════════════════════════════════════════════════
"""

import os
import json
import traceback
from typing import Optional
import pandas as pd
from dotenv import load_dotenv
from engine.profiler import profile_dataframe, detect_issues

load_dotenv()


class AIEngine:
    """
    Intelligent data analysis engine powered by Google Gemini.
    Provides: chat with data, explain charts, suggest cleaning,
    business insights, and NL-to-SQL conversion.
    """

    def __init__(self):
        self.gemini_model = None
        self.gemini_model_name = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")
        self.llm_client = None
        self.llm_model = os.getenv("LLM_MODEL", "llama-3.3-70b-versatile")
        self.llm_provider = os.getenv("LLM_PROVIDER", "groq")
        self._init_gemini()
        self._init_llm()

    def _init_gemini(self):
        """Initialize Google Gemini — using REST API (faster, no gRPC DNS issues)."""
        self.gemini_api_key = os.getenv("GEMINI_API_KEY")
        self.gemini_model_name = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
        if self.gemini_api_key:
            self.gemini_model = True  # Flag: Gemini is available
            print(f"✅ Gemini AI initialized: {self.gemini_model_name} (REST API)")
        else:
            self.gemini_model = None
            print("⚠️ No GEMINI_API_KEY found — AI features limited to rule-based")

    def _init_llm(self):
        """Initialize fallback LLM client (GROQ/OpenAI)."""
        try:
            if self.llm_provider == "groq" and os.getenv("GROQ_API_KEY"):
                from groq import Groq
                self.llm_client = Groq(api_key=os.getenv("GROQ_API_KEY"))
            elif self.llm_provider == "openai" and os.getenv("OPENAI_API_KEY"):
                import openai
                self.llm_client = openai.OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
        except Exception:
            self.llm_client = None

    @property
    def is_gemini_available(self) -> bool:
        return self.gemini_model is not None

    @property
    def is_llm_available(self) -> bool:
        return self.gemini_model is not None or self.llm_client is not None

    def _call_gemini(self, prompt: str) -> Optional[str]:
        """Call Gemini via REST API (no gRPC, faster)."""
        if not self.gemini_api_key:
            return None
        try:
            import requests
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.gemini_model_name}:generateContent?key={self.gemini_api_key}"
            payload = {
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {
                    "temperature": 0.3,
                    "maxOutputTokens": 800,
                }
            }
            r = requests.post(url, json=payload, timeout=12)
            if r.status_code == 200:
                data = r.json()
                return data["candidates"][0]["content"]["parts"][0]["text"]
            else:
                print(f"⚠️ Gemini API {r.status_code}: {r.text[:200]}")
                return None
        except requests.exceptions.Timeout:
            print("⚠️ Gemini timeout (12s) — falling back to rule-based")
            return None
        except Exception as e:
            print(f"Gemini error: {e}")
            return None

    def _call_llm(self, system_prompt: str, user_prompt: str) -> Optional[str]:
        """Call LLM — tries Gemini first, falls back to GROQ/OpenAI."""
        # Try Gemini first
        if self.gemini_model:
            result = self._call_gemini(f"{system_prompt}\n\n{user_prompt}")
            if result:
                return result

        # Fallback to GROQ/OpenAI
        if not self.llm_client:
            return None
        try:
            response = self.llm_client.chat.completions.create(
                model=self.llm_model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.3,
                max_tokens=2000,
            )
            return response.choices[0].message.content
        except Exception:
            return None

    # ─────────────────────────────────────────────────
    #  CHAT WITH DATA — Ask anything in plain English
    # ─────────────────────────────────────────────────
    def chat_with_data(self, question: str, df: pd.DataFrame, context: str = "") -> dict:
        """
        Have a conversation about your data in plain English.
        Gemini analyzes the actual data and answers intelligibly.
        """
        profile = profile_dataframe(df)
        issues = detect_issues(df, profile)

        # Build data context for Gemini
        col_info = "\n".join([
            f"  - {c['name']} ({c['semantic_type']}): "
            f"{c['null_pct']}% nulls, {c['unique_count']} unique values, "
            f"samples: {', '.join(str(s) for s in c['samples'][:3])}"
            for c in profile["columns"]
        ])

        # Get sample rows (first 10 as a small table)
        sample_df = df.head(10)
        sample_csv = sample_df.to_csv(index=False)

        # Build statistics context
        stats_info = []
        for c in profile['columns']:
            if c['stats'].get('mean'):
                stats_info.append(
                    f"  - {c['name']}: mean={c['stats']['mean']:.1f}, "
                    f"median={c['stats']['median']:.1f}, "
                    f"min={c['stats']['min']}, max={c['stats']['max']}"
                )

        stats_str = "\n".join(stats_info) if stats_info else "  No numeric statistics available"

        issues_str = "\n".join([
            f"  - {i['type']}: {i['message']}"
            for i in issues[:5]
        ]) if issues else "  No issues detected"

        # Compact prompt for speed
        sample_csv = df.head(5).to_csv(index=False)
        prompt = f"""You are DataForge AI. Answer in simple English with emojis and bullets. Be concise (under 200 words).

Dataset: {profile['summary']['total_rows']} rows, {profile['summary']['total_cols']} cols. Quality: {profile['summary']['quality_score']}%. Duplicates: {profile['summary']['duplicate_rows']}. Nulls: {profile['summary']['total_nulls']}.
Columns: {col_info}
Stats: {stats_str}
Issues: {issues_str}
Sample (5 rows):
{sample_csv}
User asks: {question}

Rules: Use **bold**, emojis, bullets. Mention DataForge Pro buttons when suggesting actions (Clean panel, Auto Clean, Visualize, SQL Query). Give specific numbers."""

        response = self._call_gemini(prompt)

        if not response:
            # Fallback: rule-based response
            response = self._rule_based_chat(question, df, profile, issues)

        return {
            "answer": response,
            "gemini_powered": self.is_gemini_available and response is not None,
            "quality_score": profile["summary"]["quality_score"],
            "data_summary": {
                "rows": profile["summary"]["total_rows"],
                "cols": profile["summary"]["total_cols"],
                "nulls": profile["summary"]["total_nulls"],
                "duplicates": profile["summary"]["duplicate_rows"],
            }
        }

    # ─────────────────────────────────────────────────
    #  EXPLAIN CHART — What does this visualization mean?
    # ─────────────────────────────────────────────────
    def explain_chart(self, chart_type: str, x_col: str, y_col: str,
                      agg_fn: str, df: pd.DataFrame, chart_data: dict = None) -> dict:
        """
        Explain what a chart/visualization means in business terms.
        """
        profile = profile_dataframe(df)

        # Build chart summary
        groups = {}
        for _, row in df.iterrows():
            key = str(row.get(x_col, ''))
            val = pd.to_numeric(row.get(y_col, 0), errors='coerce')
            if key not in groups:
                groups[key] = []
            if pd.notna(val):
                groups[key].append(val)

        chart_summary_parts = []
        for key, vals in sorted(groups.items(), key=lambda x: -sum(x[1]) if x[1] else 0)[:10]:
            if agg_fn == 'sum':
                agg_val = sum(vals)
            elif agg_fn == 'avg':
                agg_val = sum(vals) / len(vals) if vals else 0
            elif agg_fn == 'count':
                agg_val = len(vals)
            elif agg_fn == 'max':
                agg_val = max(vals) if vals else 0
            elif agg_fn == 'min':
                agg_val = min(vals) if vals else 0
            else:
                agg_val = sum(vals)
            chart_summary_parts.append(f"  {key}: {agg_val:,.1f}")

        chart_summary = "\n".join(chart_summary_parts)

        prompt = f"""DataForge AI: Explain this chart in simple business language. Under 200 words, use emojis+bullets+bold.

{chart_type} chart, X={x_col}, Y={y_col}, Agg={agg_fn.upper()}, {profile['summary']['total_rows']} rows.
Top data:
{chart_summary}

Cover: 1) 📊 What it shows 2) 🔍 Top 2 patterns with numbers 3) ⚠️ Anything unusual 4) 💡 What to do with this info 5) 🔜 Next analysis"""
        response = self._call_gemini(prompt)

        if not response:
            response = (
                f"📊 **Chart Summary**: This {chart_type} chart shows {agg_fn.upper()}({y_col}) "
                f"grouped by {x_col}.\n\n"
                f"**Top values:**\n{chart_summary}\n\n"
                f"💡 *Start the Gemini AI for deeper interpretation.*"
            )

        return {
            "explanation": response,
            "gemini_powered": self.is_gemini_available,
            "chart_type": chart_type,
        }

    # ─────────────────────────────────────────────────
    #  EXPLAIN WHAT I DID — Interpret cleaning actions
    # ─────────────────────────────────────────────────
    def explain_actions(self, operations: list, before_stats: dict,
                        after_stats: dict, df: pd.DataFrame) -> dict:
        """
        Explain what cleaning operations did and their business impact.
        """
        ops_str = "\n".join([f"  - {op}" for op in operations])
        prompt = f"""You are DataForge AI. The user just cleaned their dataset. Explain what happened and why it matters.

## Operations Applied:
{ops_str}

## Before Cleaning:
- Rows: {before_stats.get('rows', '?')}
- Null Values: {before_stats.get('nulls', '?')}

## After Cleaning:
- Rows: {after_stats.get('rows', '?')}
- Null Values: {after_stats.get('nulls', '?')}
- Rows Removed: {before_stats.get('rows', 0) - after_stats.get('rows', 0)}

## Explain in simple English:
1. 🧹 **What was done?** (explain each operation in plain language)
2. ✅ **Why is the data better now?** (quality improvement)
3. ⚠️ **Anything to watch out for?** (data loss risks, bias)
4. 📋 **How would you report this?** (write a one-line summary for a data quality report)
5. 🔜 **What should they do next?**

Be friendly, use emojis and bullet points. Around 200 words.
"""
        response = self._call_gemini(prompt)

        if not response:
            response = (
                f"🧹 **Cleaning Summary**\n"
                f"Applied {len(operations)} operation(s).\n"
                f"Before: {before_stats.get('rows', '?')} rows → "
                f"After: {after_stats.get('rows', '?')} rows\n\n"
                f"Operations: {', '.join(operations)}\n\n"
                f"💡 *Enable Gemini for detailed interpretation.*"
            )

        return {
            "explanation": response,
            "gemini_powered": self.is_gemini_available,
        }

    # ─────────────────────────────────────────────────
    #  BUSINESS INSIGHTS — What can I do with this data?
    # ─────────────────────────────────────────────────
    def business_insights(self, df: pd.DataFrame, role: str = "data analyst") -> dict:
        """
        Generate role-specific business insights and action items.
        """
        profile = profile_dataframe(df)
        sample_csv = df.head(8).to_csv(index=False)

        col_info = "\n".join([
            f"  - {c['name']} ({c['semantic_type']}): {c['unique_count']} unique"
            for c in profile["columns"]
        ])

        prompt = f"""DataForge AI: Give business insights for a **{role}**. Under 250 words, use emojis+bullets+bold.

Dataset: {profile['summary']['total_rows']} rows, {profile['summary']['total_cols']} cols. Quality: {profile['summary']['quality_score']}%.
Columns: {col_info}
Sample (5 rows):
{sample_csv}

Cover: 1) 📊 What is this data about? 2) 🎯 Key metrics for a {role} 3) 💡 Top 3 insights 4) 🔧 Actions in DataForge Pro (which cleaning ops, charts to create, SQL queries) 5) 📝 2-sentence email summary for manager"""
        response = self._call_gemini(prompt)

        if not response:
            response = self._rule_based_insights(df, profile, role)

        return {
            "insights": response,
            "gemini_powered": self.is_gemini_available,
            "role": role,
            "quality_score": profile["summary"]["quality_score"],
        }

    # ─────────────────────────────────────────────────
    #  EXISTING: Suggest Cleaning
    # ─────────────────────────────────────────────────
    def suggest_cleaning(self, df: pd.DataFrame) -> dict:
        profile = profile_dataframe(df)
        issues = detect_issues(df, profile)
        suggestions = []
        priority_ops = []

        for issue in issues:
            if issue["type"] == "duplicates":
                suggestions.append({
                    "priority": 1, "category": "Deduplication",
                    "title": "Remove Duplicate Rows",
                    "description": issue["message"],
                    "action": "remove_duplicates",
                    "impact": f"Will remove {profile['summary']['duplicate_rows']} rows",
                    "icon": "🗑"
                })
                priority_ops.append("remove_duplicates")
            elif issue["type"] == "high_nulls":
                col_info = next((c for c in profile["columns"] if c["name"] == issue["column"]), None)
                if col_info:
                    is_num = col_info["semantic_type"] == "numeric"
                    suggestions.append({
                        "priority": 2, "category": "Null Handling",
                        "title": f"Fill nulls in '{issue['column']}' with {'median' if is_num else 'mode'}",
                        "description": f"{issue['column']} has {col_info['null_pct']}% missing.",
                        "action": "fill_median" if is_num else "fill_mode",
                        "impact": f"Will fill {col_info['null_count']} null values",
                        "icon": "📊" if is_num else "🔁"
                    })
                    priority_ops.append("fill_median" if is_num else "fill_mode")
            elif issue["type"] == "case_inconsistency":
                suggestions.append({
                    "priority": 3, "category": "Standardization",
                    "title": f"Standardize casing in '{issue['column']}'",
                    "description": issue["message"],
                    "action": "title_case", "impact": "Normalize text to Title Case", "icon": "Aa"
                })
                priority_ops.append("title_case")
            elif issue["type"] == "outliers":
                suggestions.append({
                    "priority": 4, "category": "Outlier Detection",
                    "title": f"Review outliers in '{issue['column']}'",
                    "description": issue["message"],
                    "action": "remove_outliers_iqr",
                    "impact": f"Will remove {issue.get('count', 'some')} extreme values", "icon": "📉"
                })
                priority_ops.append("remove_outliers_iqr")

        suggestions.append({
            "priority": 0, "category": "Basic Hygiene",
            "title": "Trim whitespace from all text columns",
            "description": "Remove leading/trailing spaces.",
            "action": "trim_whitespace", "impact": "Cleans invisible whitespace", "icon": "↔"
        })
        priority_ops.insert(0, "trim_whitespace")
        suggestions.sort(key=lambda x: x["priority"])

        # Gemini enhancement
        llm_insight = None
        if self.is_gemini_available:
            col_summary = "\n".join([
                f"- {c['name']} ({c['semantic_type']}): {c['null_pct']}% null, {c['unique_count']} unique"
                for c in profile["columns"]
            ])
            llm_insight = self._call_gemini(
                f"You are a data quality expert. Analyze this dataset and give 2-3 additional "
                f"insights or suggestions. Be specific, actionable, and friendly. Under 200 words.\n\n"
                f"Dataset: {profile['summary']['total_rows']} rows, {profile['summary']['total_cols']} cols\n"
                f"Quality: {profile['summary']['quality_score']}%\n"
                f"Duplicates: {profile['summary']['duplicate_rows']}\n"
                f"Nulls: {profile['summary']['total_nulls']}\n\nColumns:\n{col_summary}"
            )

        return {
            "suggestions": suggestions,
            "priority_operations": list(dict.fromkeys(priority_ops)),
            "issues_count": len(issues),
            "quality_score": profile["summary"]["quality_score"],
            "llm_insight": llm_insight,
            "llm_available": self.is_gemini_available,
        }

    # ─────────────────────────────────────────────────
    #  EXISTING: Explain Dataset
    # ─────────────────────────────────────────────────
    def explain_dataset(self, df: pd.DataFrame) -> dict:
        profile = profile_dataframe(df)
        issues = detect_issues(df, profile)
        explanations = [
            f"📋 **Dataset Overview**: {profile['summary']['total_rows']} rows × {profile['summary']['total_cols']} columns",
            f"📊 **Data Quality Score**: {profile['summary']['quality_score']}%",
            f"✅ **Completeness**: {profile['summary']['completeness']}% of cells have values",
            f"🔄 **Uniqueness**: {profile['summary']['uniqueness']}% of rows are unique",
        ]
        if profile['summary']['duplicate_rows'] > 0:
            explanations.append(f"⚠️ **Duplicates**: {profile['summary']['duplicate_rows']} duplicate rows found")
        if profile['summary']['total_nulls'] > 0:
            null_cols = [c for c in profile['columns'] if c['null_count'] > 0]
            explanations.append(f"❌ **Missing Values**: {profile['summary']['total_nulls']} nulls in: " +
                                ", ".join([f"{c['name']} ({c['null_pct']}%)" for c in null_cols[:5]]))

        # Gemini deep explanation
        llm_explanation = None
        if self.is_gemini_available:
            sample_csv = df.head(5).to_csv(index=False)
            col_details = json.dumps([{
                "name": c["name"], "type": c["semantic_type"],
                "nulls": c["null_pct"], "unique": c["unique_count"],
                "samples": c["samples"][:3]
            } for c in profile["columns"]], indent=2)

            llm_explanation = self._call_gemini(
                f"You are DataForge AI. Explain this dataset in simple English like you're "
                f"talking to a colleague who just joined the team. What is this data about? "
                f"What problems does it have? What should they fix first? Use bullet points "
                f"and emojis. Under 250 words.\n\n"
                f"Columns:\n{col_details}\n\n"
                f"Sample:\n{sample_csv}\n\n"
                f"Issues: {len(issues)}, Quality: {profile['summary']['quality_score']}%"
            )

        return {
            "explanations": explanations, "issues": issues,
            "profile_summary": profile["summary"],
            "llm_explanation": llm_explanation,
            "llm_available": self.is_gemini_available,
        }

    # ─────────────────────────────────────────────────
    #  EXISTING: NL to SQL
    # ─────────────────────────────────────────────────
    def natural_language_to_sql(self, question: str, columns: list, table_name: str = "data") -> dict:
        question_lower = question.lower().strip()
        sql = None

        if any(w in question_lower for w in ["show all", "display all", "select all", "get all"]):
            sql = f"SELECT * FROM {table_name} LIMIT 100"
        elif "how many" in question_lower or "count" in question_lower:
            col = self._find_column(question_lower, columns)
            if "distinct" in question_lower and col:
                sql = f"SELECT COUNT(DISTINCT {col}) AS unique_count FROM {table_name}"
            elif "group" in question_lower and col:
                sql = f"SELECT {col}, COUNT(*) AS count FROM {table_name} GROUP BY {col} ORDER BY count DESC"
            else:
                sql = f"SELECT COUNT(*) AS total_count FROM {table_name}"
        elif any(w in question_lower for w in ["average", "mean", "avg"]):
            col = self._find_column(question_lower, columns)
            gc = self._find_group_column(question_lower, columns)
            if col:
                sql = f"SELECT {gc + ', ' if gc else ''}AVG({col}) AS avg_{col} FROM {table_name}{' GROUP BY ' + gc + ' ORDER BY avg_' + col + ' DESC' if gc else ''}"
        elif any(w in question_lower for w in ["highest", "maximum", "max", "top"]):
            col = self._find_column(question_lower, columns)
            if col: sql = f"SELECT * FROM {table_name} ORDER BY {col} DESC LIMIT 5"
        elif any(w in question_lower for w in ["lowest", "minimum", "min", "bottom"]):
            col = self._find_column(question_lower, columns)
            if col: sql = f"SELECT * FROM {table_name} ORDER BY {col} ASC LIMIT 5"
        elif any(w in question_lower for w in ["sum", "total"]):
            col = self._find_column(question_lower, columns)
            gc = self._find_group_column(question_lower, columns)
            if col:
                sql = f"SELECT {gc + ', ' if gc else ''}SUM({col}) AS total_{col} FROM {table_name}{' GROUP BY ' + gc + ' ORDER BY total_' + col + ' DESC' if gc else ''}"
        elif any(w in question_lower for w in ["null", "missing", "empty"]):
            col = self._find_column(question_lower, columns)
            if col:
                sql = f"SELECT * FROM {table_name} WHERE {col} IS NULL OR {col} = ''"
        elif any(w in question_lower for w in ["distinct", "unique"]):
            col = self._find_column(question_lower, columns)
            if col: sql = f"SELECT DISTINCT {col} FROM {table_name} ORDER BY {col}"

        # Gemini SQL generation
        llm_sql = None
        if self.is_gemini_available:
            col_list = ", ".join(columns)
            llm_response = self._call_gemini(
                f"Convert this question to SQL. Table: '{table_name}', columns: {col_list}. "
                f"Return ONLY the SQL query, nothing else.\n\nQuestion: {question}"
            )
            if llm_response:
                llm_sql = llm_response.strip()
                if llm_sql.startswith("```"):
                    llm_sql = llm_sql.split("\n", 1)[-1].rsplit("```", 1)[0].strip()

        return {
            "rule_based_sql": sql, "llm_sql": llm_sql,
            "recommended_sql": llm_sql if llm_sql and not sql else (sql or f"SELECT * FROM {table_name} LIMIT 20"),
            "confidence": "high" if sql else ("medium" if llm_sql else "low"),
            "llm_available": self.is_gemini_available,
        }

    # ─────────────────────────────────────────────────
    #  FALLBACK: Rule-based chat
    # ─────────────────────────────────────────────────
    def _rule_based_chat(self, question: str, df: pd.DataFrame, profile: dict, issues: list) -> str:
        q = question.lower()
        lines = []

        if any(w in q for w in ['what', 'about', 'overview', 'summary', 'describe']):
            lines.append(f"📋 **Your dataset has {profile['summary']['total_rows']} rows and {profile['summary']['total_cols']} columns.**")
            lines.append(f"📊 Quality score: **{profile['summary']['quality_score']}%**")
            if profile['summary']['duplicate_rows'] > 0:
                lines.append(f"⚠️ Found **{profile['summary']['duplicate_rows']} duplicate rows** — go to **Clean → Remove Duplicates** to fix this")
            if profile['summary']['total_nulls'] > 0:
                lines.append(f"❌ **{profile['summary']['total_nulls']} missing values** detected — use **Auto Clean** to fix them automatically")
            lines.append(f"\n💡 **Tip**: Click **Visualize** in the sidebar to create charts from your data!")

        elif any(w in q for w in ['clean', 'fix', 'help', 'what should', 'how to']):
            lines.append("🧹 **Here's what I recommend to clean your data:**\n")
            if profile['summary']['duplicate_rows'] > 0:
                lines.append(f"1. Go to **Clean** panel → check **Remove Duplicates** → click **Apply**")
            lines.append("2. Check **Trim Whitespace** to remove hidden spaces")
            lines.append("3. Check **Title Case** to fix inconsistent naming (e.g., 'ALICE' → 'Alice')")
            if profile['summary']['total_nulls'] > 0:
                lines.append("4. Check **Fill Nulls → Median** for numbers, **Fill Nulls → Mode** for text")
            lines.append("\n⚡ **Or just click the purple 'Auto Clean' button** at the top — it does everything automatically!")

        elif any(w in q for w in ['outlier', 'unusual', 'extreme', 'weird']):
            outlier_cols = [c for c in profile['columns'] if c['stats'].get('outliers', 0) > 0]
            if outlier_cols:
                for c in outlier_cols:
                    lines.append(f"📉 **{c['name']}**: {c['stats']['outliers']} outlier(s) detected "
                                 f"(range: {c['stats']['min']} - {c['stats']['max']})")
                lines.append("\n💡 Go to **Clean** panel → check **Remove Outliers (IQR)** → click **Apply**")
            else:
                lines.append("✅ No significant outliers detected in your numeric columns!")

        elif any(w in q for w in ['chart', 'visual', 'graph', 'plot']):
            num_cols = [c['name'] for c in profile['columns'] if c['semantic_type'] == 'numeric']
            cat_cols = [c['name'] for c in profile['columns'] if c['semantic_type'] in ('text', 'categorical')]
            lines.append("📊 **Chart suggestions for your data:**\n")
            if cat_cols and num_cols:
                lines.append(f"• **Bar chart**: X = `{cat_cols[0]}`, Y = `{num_cols[0]}`, Agg = SUM")
                lines.append(f"• **Pie chart**: X = `{cat_cols[0]}`, Y = `{num_cols[0]}` for distribution")
            if len(num_cols) >= 2:
                lines.append(f"• **Line chart**: X = `{num_cols[0]}`, Y = `{num_cols[1]}`")
            lines.append("\n👉 Go to **Visualize** in the sidebar and try these!")

        else:
            lines.append(f"🤔 I'm not sure about that specific question without Gemini AI.")
            lines.append(f"\nHere's what I know about your data:")
            lines.append(f"• **{profile['summary']['total_rows']} rows**, **{profile['summary']['total_cols']} columns**")
            lines.append(f"• Quality: **{profile['summary']['quality_score']}%**")
            lines.append(f"• Issues: {len(issues)} found")
            lines.append(f"\n💡 **Tip**: Try asking: 'What should I clean?' or 'Show me chart ideas'")

        return "\n".join(lines)

    def _rule_based_insights(self, df: pd.DataFrame, profile: dict, role: str) -> str:
        lines = []
        lines.append(f"📊 **Data Overview for {role.title()}**\n")
        lines.append(f"Your dataset has **{profile['summary']['total_rows']} rows** and **{profile['summary']['total_cols']} columns**.")
        lines.append(f"Quality score: **{profile['summary']['quality_score']}%**\n")
        lines.append("🔧 **Recommended Actions:**")
        lines.append("1. Go to **Clean** → Apply Auto Clean")
        lines.append("2. Go to **Visualize** → Create charts")
        lines.append("3. Go to **SQL** → Query your data")
        lines.append("4. Go to **Pipeline** → Export Python script")
        lines.append(f"\n💡 *Enable Gemini AI in .env for role-specific insights*")
        return "\n".join(lines)

    def _find_column(self, text: str, columns: list) -> Optional[str]:
        for col in columns:
            if col.lower() in text or col.lower().replace('_', ' ') in text:
                return col
        return None

    def _find_group_column(self, text: str, columns: list) -> Optional[str]:
        for word in ["by", "per", "for each", "grouped by"]:
            if word in text:
                after = text.split(word)[-1].strip()
                for col in columns:
                    if col.lower() in after or col.lower().replace('_', ' ') in after:
                        return col
        return None


# Singleton
ai_engine = AIEngine()
