"""
DataForge Pro — SQL Query Router
Real SQL engine using DuckDB.
"""

import duckdb
import pandas as pd
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional

router = APIRouter()


class SQLRequest(BaseModel):
    data: list[dict]
    headers: list[str]
    query: str
    table_name: str = "data"


class SQLPresetsRequest(BaseModel):
    headers: list[str]
    table_name: str = "data"


@router.post("/sql")
async def execute_sql(req: SQLRequest):
    """Execute real SQL query using DuckDB."""
    if not req.query.strip():
        raise HTTPException(400, "Empty query")

    # Security: only allow SELECT queries
    query_upper = req.query.strip().upper()
    if not query_upper.startswith("SELECT"):
        raise HTTPException(400, "Only SELECT queries are supported for safety")

    try:
        # Create DuckDB in-memory connection
        con = duckdb.connect()

        # Create DataFrame and register as table
        df = pd.DataFrame(req.data, columns=req.headers)

        # Aggressively convert numeric columns to prevent AVG(VARCHAR) errors
        for col in df.columns:
            try:
                # Try numeric conversion
                numeric_col = pd.to_numeric(df[col], errors='coerce')
                non_null = df[col].notna() & (df[col] != '')
                if non_null.sum() > 0:
                    valid_ratio = numeric_col.notna().sum() / max(non_null.sum(), 1)
                    if valid_ratio > 0.3:  # If 30%+ values are numeric, cast the column
                        df[col] = numeric_col
                        continue
                # Try date conversion
                if df[col].astype(str).str.match(r'\d{4}-\d{2}-\d{2}').mean() > 0.5:
                    df[col] = pd.to_datetime(df[col], errors='coerce')
            except Exception:
                pass

        con.register("data", df)

        # Also register with custom table name if different
        if req.table_name and req.table_name != "data":
            con.register(req.table_name, df)

        # Execute query
        result = con.execute(req.query).fetchdf()
        con.close()

        return {
            "success": True,
            "columns": list(result.columns),
            "data": result.fillna('').to_dict(orient="records"),
            "row_count": len(result),
            "col_count": len(result.columns),
        }

    except Exception as e:
        raise HTTPException(400, f"SQL Error: {str(e)}")


@router.post("/sql/presets")
async def get_sql_presets(req: SQLPresetsRequest):
    """Generate context-aware SQL preset queries."""
    t = req.table_name or "data"
    h = req.headers

    # Find likely columns by type
    presets = [
        {"label": "SELECT *", "query": f"SELECT * FROM {t} LIMIT 20"},
        {"label": "Row Count", "query": f"SELECT COUNT(*) AS total_rows FROM {t}"},
    ]

    if len(h) >= 2:
        presets.append({
            "label": f"GROUP BY {h[0]}",
            "query": f"SELECT {h[0]}, COUNT(*) AS count FROM {t} GROUP BY {h[0]} ORDER BY count DESC"
        })

    presets.append({
        "label": "Find Nulls",
        "query": f"SELECT * FROM {t} WHERE {h[0]} IS NULL OR {h[0]} = ''"
    })

    if len(h) >= 3:
        presets.append({
            "label": "Distinct Values",
            "query": f"SELECT DISTINCT {h[1]} FROM {t} ORDER BY {h[1]}"
        })

    presets.append({
        "label": f"ORDER BY {h[-1]}",
        "query": f"SELECT * FROM {t} ORDER BY {h[-1]} DESC LIMIT 10"
    })

    if len(h) >= 4:
        presets.append({
            "label": "Summary Stats",
            "query": f"SELECT COUNT(*) AS rows, COUNT(DISTINCT {h[0]}) AS unique_{h[0]} FROM {t}"
        })

    return {"presets": presets}
