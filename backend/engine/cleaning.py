"""
═══════════════════════════════════════════════════════════════
 DataForge Pro — Data Cleaning Engine
 Pandas-based cleaning with 20+ operations
═══════════════════════════════════════════════════════════════
"""

import re
import numpy as np
import pandas as pd
from typing import Optional
from scipy import stats as scipy_stats


def apply_cleaning(df: pd.DataFrame, operations: list, config: dict = None) -> dict:
    """
    Apply a list of cleaning operations to a DataFrame.
    Returns cleaned df, log entries, and before/after stats.
    """
    config = config or {}
    original_len = len(df)
    original_nulls = int(df.isnull().sum().sum() + (df == '').sum().sum())
    log = []
    result = df.copy()

    for op in operations:
        before_len = len(result)
        try:
            result, msg = _apply_single_op(result, op, config)
            log.append({"type": "ok", "op": op, "message": msg})
        except Exception as e:
            log.append({"type": "error", "op": op, "message": str(e)})

    final_nulls = int(result.isnull().sum().sum() + (result == '').sum().sum())

    return {
        "data": result.to_dict(orient="records"),
        "headers": list(result.columns),
        "log": log,
        "stats": {
            "before_rows": original_len,
            "after_rows": len(result),
            "removed_rows": original_len - len(result),
            "before_nulls": original_nulls,
            "after_nulls": final_nulls,
            "operations_applied": len(operations),
        }
    }


def auto_clean(df: pd.DataFrame) -> dict:
    """
    Intelligent one-click auto-clean.
    Analyzes the dataset and applies appropriate cleaning.
    """
    ops = []
    log = []
    original_len = len(df)
    result = df.copy()

    # 1. Trim whitespace on all string columns
    str_cols = result.select_dtypes(include=['object']).columns
    trimmed = 0
    for col in str_cols:
        before = result[col].copy()
        result[col] = result[col].astype(str).str.strip()
        result[col] = result[col].replace('nan', '')
        trimmed += (before != result[col]).sum()
    if trimmed > 0:
        log.append({"type": "ok", "op": "trim_whitespace", "message": f"Trimmed whitespace in {trimmed} cells"})

    # 2. Remove exact duplicates
    dup_count = result.duplicated().sum()
    if dup_count > 0:
        result = result.drop_duplicates()
        log.append({"type": "ok", "op": "remove_duplicates", "message": f"Removed {dup_count} duplicate rows"})

    # 3. Standardize text casing
    case_fixed = 0
    for col in str_cols:
        vals = result[col].dropna()
        if len(vals) == 0:
            continue
        # Check if looks like name column
        has_spaces = vals.str.contains(' ').mean() > 0.5
        is_short = vals.str.len().mean() < 40
        if has_spaces and is_short:
            before = result[col].copy()
            result[col] = result[col].apply(
                lambda x: ' '.join(w.capitalize() for w in str(x).split()) if pd.notna(x) and x != '' else x
            )
            case_fixed += (before != result[col]).sum()
    if case_fixed > 0:
        log.append({"type": "ok", "op": "standardize_case", "message": f"Fixed casing in {case_fixed} cells (Title Case)"})

    # 4. Fill numeric nulls with median
    null_filled = 0
    for col in result.columns:
        numeric_vals = pd.to_numeric(result[col], errors='coerce')
        if numeric_vals.notna().sum() / len(result) > 0.5:
            null_mask = result[col].isin(['', 'nan', 'None']) | result[col].isna()
            if null_mask.sum() > 0:
                med = numeric_vals.median()
                result.loc[null_mask, col] = str(round(med, 2))
                null_filled += null_mask.sum()
    if null_filled > 0:
        log.append({"type": "ok", "op": "fill_numeric_nulls", "message": f"Filled {null_filled} numeric nulls with median"})

    # 5. Fill categorical nulls with mode
    cat_filled = 0
    for col in str_cols:
        null_mask = result[col].isin(['', 'nan', 'None', 'NaN']) | result[col].isna()
        if null_mask.sum() > 0:
            non_null = result.loc[~null_mask, col]
            if len(non_null) > 0:
                mode_val = non_null.mode()
                if len(mode_val) > 0:
                    result.loc[null_mask, col] = mode_val.iloc[0]
                    cat_filled += null_mask.sum()
    if cat_filled > 0:
        log.append({"type": "ok", "op": "fill_categorical_nulls", "message": f"Filled {cat_filled} categorical nulls with mode"})

    # 6. Standardize dates
    date_fixed = 0
    for col in result.columns:
        vals = result[col].dropna().astype(str)
        date_like = vals.str.match(r'\d{4}[-/]\d{2}[-/]\d{2}|\d{2}[-/]\d{2}[-/]\d{4}').mean()
        if date_like > 0.5:
            try:
                parsed = pd.to_datetime(result[col], errors='coerce')
                valid = parsed.notna()
                before = result[col].copy()
                result.loc[valid, col] = parsed[valid].dt.strftime('%Y-%m-%d')
                date_fixed += (before != result[col]).sum()
            except Exception:
                pass
    if date_fixed > 0:
        log.append({"type": "ok", "op": "standardize_dates", "message": f"Standardized {date_fixed} dates to YYYY-MM-DD"})

    # 7. Standardize booleans
    bool_fixed = 0
    for col in result.columns:
        vals = result[col].dropna().astype(str).str.lower()
        bool_vals = {'true', 'false', 'yes', 'no', '1', '0', 'TRUE', 'FALSE'}
        if vals.isin(bool_vals).mean() > 0.8:
            before = result[col].copy()
            result[col] = result[col].apply(
                lambda x: 'true' if str(x).lower() in ('true', 'yes', '1') else (
                    'false' if str(x).lower() in ('false', 'no', '0') else x
                )
            )
            bool_fixed += (before != result[col]).sum()
    if bool_fixed > 0:
        log.append({"type": "ok", "op": "standardize_booleans", "message": f"Standardized {bool_fixed} boolean values"})

    final_nulls = int((result.isin(['', 'nan', 'None', 'NaN']) | result.isna()).sum().sum())

    return {
        "data": result.to_dict(orient="records"),
        "headers": list(result.columns),
        "log": log,
        "stats": {
            "before_rows": original_len,
            "after_rows": len(result),
            "removed_rows": original_len - len(result),
            "before_nulls": int(df.isnull().sum().sum() + (df == '').sum().sum()),
            "after_nulls": final_nulls,
            "operations_applied": len(log),
        }
    }


def _apply_single_op(df: pd.DataFrame, op: str, config: dict) -> tuple:
    """Apply a single cleaning operation."""
    if op == "remove_duplicates":
        before = len(df)
        df = df.drop_duplicates()
        return df, f"Removed {before - len(df)} duplicate rows"

    elif op == "dedup_by_column":
        col = config.get("dedup_column", df.columns[0])
        before = len(df)
        df = df.drop_duplicates(subset=[col], keep='first')
        return df, f"Deduped by '{col}': removed {before - len(df)} rows"

    elif op == "drop_null_rows":
        before = len(df)
        df = df.replace('', np.nan).dropna()
        return df, f"Dropped {before - len(df)} rows with null values"

    elif op == "fill_mean":
        cnt = 0
        for col in df.select_dtypes(include=[np.number]).columns:
            mask = df[col].isna()
            if mask.sum() > 0:
                df.loc[mask, col] = df[col].mean()
                cnt += mask.sum()
        # Also handle string-represented numbers
        for col in df.columns:
            numeric_col = pd.to_numeric(df[col], errors='coerce')
            str_null = (df[col] == '') | (df[col] == 'nan')
            if str_null.sum() > 0 and numeric_col.notna().mean() > 0.5:
                mean_val = numeric_col.mean()
                df.loc[str_null, col] = str(round(mean_val, 2))
                cnt += str_null.sum()
        return df, f"Filled {cnt} nulls with column mean"

    elif op == "fill_median":
        cnt = 0
        for col in df.columns:
            numeric_col = pd.to_numeric(df[col], errors='coerce')
            null_mask = (df[col] == '') | df[col].isna() | (df[col] == 'nan')
            if null_mask.sum() > 0 and numeric_col.notna().mean() > 0.5:
                med = numeric_col.median()
                df.loc[null_mask, col] = str(round(med, 2))
                cnt += null_mask.sum()
        return df, f"Filled {cnt} nulls with column median"

    elif op == "fill_mode":
        cnt = 0
        for col in df.columns:
            null_mask = (df[col] == '') | df[col].isna() | (df[col].astype(str) == 'nan')
            if null_mask.sum() > 0:
                non_null = df.loc[~null_mask, col]
                if len(non_null) > 0:
                    mode_val = non_null.mode()
                    if len(mode_val) > 0:
                        df.loc[null_mask, col] = mode_val.iloc[0]
                        cnt += null_mask.sum()
        return df, f"Filled {cnt} nulls with column mode"

    elif op == "fill_custom":
        fill_value = config.get("fill_value", "N/A")
        cnt = 0
        for col in df.columns:
            null_mask = (df[col] == '') | df[col].isna() | (df[col].astype(str) == 'nan')
            cnt += null_mask.sum()
            df.loc[null_mask, col] = fill_value
        return df, f"Filled {cnt} nulls with '{fill_value}'"

    elif op == "title_case":
        cnt = 0
        for col in df.select_dtypes(include=['object']).columns:
            before = df[col].copy()
            df[col] = df[col].apply(
                lambda x: ' '.join(w.capitalize() for w in str(x).split()) if pd.notna(x) else x
            )
            cnt += (before != df[col]).sum()
        return df, f"Applied Title Case to {cnt} cells"

    elif op == "lower_case":
        cnt = 0
        for col in df.select_dtypes(include=['object']).columns:
            before = df[col].copy()
            df[col] = df[col].str.lower()
            cnt += (before != df[col]).sum()
        return df, f"Applied lowercase to {cnt} cells"

    elif op == "upper_case":
        cnt = 0
        for col in df.select_dtypes(include=['object']).columns:
            before = df[col].copy()
            df[col] = df[col].str.upper()
            cnt += (before != df[col]).sum()
        return df, f"Applied UPPERCASE to {cnt} cells"

    elif op == "trim_whitespace":
        cnt = 0
        for col in df.select_dtypes(include=['object']).columns:
            before = df[col].copy()
            df[col] = df[col].str.strip()
            cnt += (before != df[col]).sum()
        return df, f"Trimmed whitespace in {cnt} cells"

    elif op == "remove_special_chars":
        cnt = 0
        for col in df.select_dtypes(include=['object']).columns:
            before = df[col].copy()
            df[col] = df[col].apply(lambda x: re.sub(r'[^\w\s@.,-]', '', str(x)) if pd.notna(x) else x)
            cnt += (before != df[col]).sum()
        return df, f"Removed special characters from {cnt} cells"

    elif op == "standardize_dates":
        cnt = 0
        for col in df.columns:
            vals = df[col].dropna().astype(str)
            date_like = vals.str.match(r'\d{4}[-/]\d{2}[-/]\d{2}|\d{2}[-/]\d{2}[-/]\d{4}').mean()
            if date_like > 0.5:
                try:
                    parsed = pd.to_datetime(df[col], errors='coerce')
                    valid = parsed.notna()
                    before = df[col].copy()
                    df.loc[valid, col] = parsed[valid].dt.strftime('%Y-%m-%d')
                    cnt += (before != df[col]).sum()
                except Exception:
                    pass
        return df, f"Standardized {cnt} dates to YYYY-MM-DD"

    elif op == "remove_outliers_iqr":
        total_removed = 0
        for col in df.columns:
            numeric_col = pd.to_numeric(df[col], errors='coerce')
            if numeric_col.notna().sum() < 4:
                continue
            q1 = numeric_col.quantile(0.25)
            q3 = numeric_col.quantile(0.75)
            iqr = q3 - q1
            lo, hi = q1 - 1.5 * iqr, q3 + 1.5 * iqr
            before = len(df)
            mask = numeric_col.isna() | ((numeric_col >= lo) & (numeric_col <= hi))
            df = df[mask]
            total_removed += before - len(df)
        return df, f"Removed {total_removed} outlier rows via IQR method"

    elif op == "remove_outliers_zscore":
        total_removed = 0
        for col in df.columns:
            numeric_col = pd.to_numeric(df[col], errors='coerce')
            if numeric_col.notna().sum() < 4:
                continue
            z_scores = np.abs(scipy_stats.zscore(numeric_col.dropna()))
            before = len(df)
            valid_idx = numeric_col.dropna().index
            outlier_idx = valid_idx[z_scores > 3]
            df = df.drop(outlier_idx)
            total_removed += before - len(df)
        return df, f"Removed {total_removed} outlier rows via Z-score method"

    elif op == "standardize_booleans":
        cnt = 0
        for col in df.columns:
            vals = df[col].dropna().astype(str).str.lower()
            bool_vals = {'true', 'false', 'yes', 'no', '1', '0'}
            if vals.isin(bool_vals).mean() > 0.8:
                before = df[col].copy()
                df[col] = df[col].apply(
                    lambda x: 'true' if str(x).lower() in ('true', 'yes', '1') else (
                        'false' if str(x).lower() in ('false', 'no', '0') else x
                    )
                )
                cnt += (before != df[col]).sum()
        return df, f"Standardized {cnt} boolean values"

    elif op == "drop_empty_columns":
        threshold = config.get("threshold", 0.8)
        before_cols = len(df.columns)
        null_pcts = (df.isnull().sum() + (df == '').sum()) / len(df)
        cols_to_keep = null_pcts[null_pcts < threshold].index.tolist()
        dropped = [c for c in df.columns if c not in cols_to_keep]
        df = df[cols_to_keep]
        return df, f"Dropped {before_cols - len(df.columns)} columns with >{threshold*100}% nulls: {', '.join(dropped)}"

    elif op == "validate_emails":
        email_re = re.compile(r'^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$')
        cnt = 0
        for col in df.columns:
            vals = df[col].dropna().astype(str)
            if vals.apply(lambda v: '@' in v).mean() > 0.5:
                invalid = vals[~vals.apply(lambda v: bool(email_re.match(v)))]
                cnt += len(invalid)
        return df, f"Found {cnt} invalid email(s) across email columns"

    elif op == "validate_phones":
        phone_re = re.compile(r'^[\+]?[\d\s\-\(\)]{7,15}$')
        cnt = 0
        for col in df.columns:
            vals = df[col].dropna().astype(str)
            if vals.str.match(r'[\d\+\-\(\)\s]{7,}').mean() > 0.5:
                invalid = vals[~vals.apply(lambda v: bool(phone_re.match(v)))]
                cnt += len(invalid)
        return df, f"Found {cnt} invalid phone number(s)"

    else:
        return df, f"Unknown operation: {op}"
