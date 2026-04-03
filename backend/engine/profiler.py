"""
═══════════════════════════════════════════════════════════════
 DataForge Pro — Data Profiling Engine
 Column-aware type detection, stats, and quality scoring
═══════════════════════════════════════════════════════════════
"""

import re
import numpy as np
import pandas as pd
from typing import Any


# ─── Column Type Detection ─────────────────────────────────────
EMAIL_RE = re.compile(r'^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$')
PHONE_RE = re.compile(r'^[\+]?[\d\s\-\(\)]{7,15}$')
DATE_PATTERNS = [
    r'\d{4}-\d{2}-\d{2}',
    r'\d{2}/\d{2}/\d{4}',
    r'\d{2}-\d{2}-\d{4}',
    r'\d{4}/\d{2}/\d{2}',
]


def detect_semantic_type(series: pd.Series) -> str:
    """Detect the semantic type of a column beyond just dtype."""
    non_null = series.dropna().astype(str).str.strip()
    non_null = non_null[non_null != '']
    if len(non_null) == 0:
        return "unknown"

    sample = non_null.head(100)
    total = len(sample)

    # Check email
    email_count = sample.apply(lambda v: bool(EMAIL_RE.match(str(v)))).sum()
    if email_count / total > 0.7:
        return "email"

    # Check phone
    phone_count = sample.apply(lambda v: bool(PHONE_RE.match(str(v)))).sum()
    if phone_count / total > 0.7:
        return "phone"

    # Check numeric
    numeric_count = pd.to_numeric(sample, errors='coerce').notna().sum()
    if numeric_count / total > 0.8:
        return "numeric"

    # Check date
    date_count = 0
    for pat in DATE_PATTERNS:
        date_count += sample.apply(lambda v: bool(re.match(pat, str(v)))).sum()
    if date_count / total > 0.6:
        return "date"

    # Check boolean
    bool_vals = {'true', 'false', 'yes', 'no', '1', '0', 't', 'f', 'y', 'n'}
    bool_count = sample.str.lower().isin(bool_vals).sum()
    if bool_count / total > 0.8:
        return "boolean"

    # Check categorical (low cardinality)
    unique_ratio = non_null.nunique() / len(non_null)
    if unique_ratio < 0.3 and len(non_null) > 10:
        return "categorical"

    # Check if it looks like a name
    name_like = sample.apply(
        lambda v: bool(re.match(r'^[A-Za-z\s\.\-\']+$', str(v))) and len(str(v).split()) >= 2
    ).sum()
    if name_like / total > 0.6:
        return "name"

    return "text"


def profile_dataframe(df: pd.DataFrame) -> dict:
    """Generate comprehensive profile of a DataFrame."""
    total_rows = len(df)
    total_cols = len(df.columns)
    total_cells = total_rows * total_cols

    # Null analysis
    null_counts = df.isnull().sum() + (df == '').sum()
    total_nulls = int(null_counts.sum())

    # Duplicate analysis
    dup_count = int(df.duplicated().sum())

    # Column profiles
    columns = []
    for col in df.columns:
        series = df[col]
        non_null = series.dropna()
        non_null = non_null[non_null.astype(str).str.strip() != '']

        null_count = total_rows - len(non_null)
        null_pct = round(null_count / total_rows * 100, 1) if total_rows > 0 else 0
        unique_count = non_null.nunique()

        # Detect type
        semantic_type = detect_semantic_type(series)

        # Stats for numerics
        stats = {}
        if semantic_type == "numeric":
            numeric_vals = pd.to_numeric(non_null, errors='coerce').dropna()
            if len(numeric_vals) > 0:
                stats = {
                    "mean": round(float(numeric_vals.mean()), 2),
                    "median": round(float(numeric_vals.median()), 2),
                    "std": round(float(numeric_vals.std()), 2),
                    "min": round(float(numeric_vals.min()), 2),
                    "max": round(float(numeric_vals.max()), 2),
                    "q1": round(float(numeric_vals.quantile(0.25)), 2),
                    "q3": round(float(numeric_vals.quantile(0.75)), 2),
                }
                # Outlier detection (IQR)
                iqr_val = stats["q3"] - stats["q1"]
                lo = stats["q1"] - 1.5 * iqr_val
                hi = stats["q3"] + 1.5 * iqr_val
                outliers = int(((numeric_vals < lo) | (numeric_vals > hi)).sum())
                stats["outliers"] = outliers

        # Top values
        top_values = []
        if len(non_null) > 0:
            vc = non_null.astype(str).value_counts().head(5)
            top_values = [{"value": str(k), "count": int(v)} for k, v in vc.items()]

        # Samples
        samples = non_null.astype(str).unique()[:5].tolist()

        columns.append({
            "name": col,
            "semantic_type": semantic_type,
            "dtype": str(series.dtype),
            "null_count": int(null_count),
            "null_pct": null_pct,
            "unique_count": int(unique_count),
            "fill_pct": round((1 - null_count / total_rows) * 100, 1) if total_rows > 0 else 0,
            "stats": stats,
            "top_values": top_values,
            "samples": samples,
        })

    # Correlation matrix for numeric columns
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    correlations = {}
    if len(numeric_cols) >= 2:
        corr_matrix = df[numeric_cols].corr()
        for col in numeric_cols:
            correlations[col] = {
                c: round(float(corr_matrix.loc[col, c]), 3)
                for c in numeric_cols
            }

    # Data quality score
    completeness = (1 - total_nulls / total_cells) * 100 if total_cells > 0 else 100
    uniqueness = (1 - dup_count / total_rows) * 100 if total_rows > 0 else 100
    quality_score = max(0, min(100, round(completeness * 0.6 + uniqueness * 0.4)))

    return {
        "summary": {
            "total_rows": total_rows,
            "total_cols": total_cols,
            "total_nulls": total_nulls,
            "duplicate_rows": dup_count,
            "quality_score": quality_score,
            "completeness": round(completeness, 1),
            "uniqueness": round(uniqueness, 1),
        },
        "columns": columns,
        "correlations": correlations,
    }


def detect_issues(df: pd.DataFrame, profile: dict) -> list:
    """Detect data quality issues for AI suggestions."""
    issues = []

    for col_info in profile["columns"]:
        col = col_info["name"]
        stype = col_info["semantic_type"]

        # High null percentage
        if col_info["null_pct"] > 10:
            issues.append({
                "column": col,
                "type": "high_nulls",
                "severity": "warning" if col_info["null_pct"] < 30 else "critical",
                "message": f"Column '{col}' has {col_info['null_pct']}% null values ({col_info['null_count']} rows)",
                "suggestion": f"Fill nulls with {'mean/median' if stype == 'numeric' else 'mode'} or drop rows"
            })

        # Outliers
        if stype == "numeric" and col_info["stats"].get("outliers", 0) > 0:
            issues.append({
                "column": col,
                "type": "outliers",
                "severity": "warning",
                "message": f"Column '{col}' has {col_info['stats']['outliers']} outlier(s) detected via IQR",
                "suggestion": "Remove outliers using IQR method or cap values"
            })

        # Invalid emails
        if stype == "email":
            series = df[col].dropna().astype(str)
            invalid = series[~series.apply(lambda v: bool(EMAIL_RE.match(v)))].count()
            if invalid > 0:
                issues.append({
                    "column": col,
                    "type": "invalid_email",
                    "severity": "warning",
                    "message": f"Column '{col}' has {invalid} invalid email address(es)",
                    "suggestion": "Validate and fix email formats"
                })

        # Case inconsistency
        if stype in ("text", "name", "categorical"):
            vals = df[col].dropna().astype(str)
            has_upper = vals.str.isupper().any()
            has_lower = vals.str.islower().any()
            has_title = vals.str.istitle().any()
            mixed = sum([has_upper, has_lower, has_title]) > 1
            if mixed:
                issues.append({
                    "column": col,
                    "type": "case_inconsistency",
                    "severity": "info",
                    "message": f"Column '{col}' has mixed casing (UPPER, lower, Title)",
                    "suggestion": "Standardize to Title Case for names, lowercase for categories"
                })

    # Duplicate rows
    if profile["summary"]["duplicate_rows"] > 0:
        issues.append({
            "column": "_all",
            "type": "duplicates",
            "severity": "warning",
            "message": f"Dataset has {profile['summary']['duplicate_rows']} duplicate row(s)",
            "suggestion": "Remove exact duplicate rows"
        })

    return issues
