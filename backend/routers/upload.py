"""
DataForge Pro — Upload Router
Handles CSV and Excel file uploads + CSV text parsing.
"""

import io
import pandas as pd
from fastapi import APIRouter, UploadFile, File, HTTPException
from pydantic import BaseModel
from engine.profiler import profile_dataframe

router = APIRouter()


class CSVTextInput(BaseModel):
    csv_text: str
    dataset_name: str = "custom"


@router.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    """Upload a CSV or Excel file and return parsed data + profile."""
    if not file.filename:
        raise HTTPException(400, "No file provided")

    ext = file.filename.rsplit('.', 1)[-1].lower()
    contents = await file.read()

    try:
        if ext == 'csv':
            df = pd.read_csv(io.BytesIO(contents), dtype=str, keep_default_na=False)
        elif ext in ('xlsx', 'xls'):
            df = pd.read_excel(io.BytesIO(contents), dtype=str, keep_default_na=False)
        else:
            raise HTTPException(400, f"Unsupported file type: .{ext}. Use CSV or Excel.")
    except Exception as e:
        raise HTTPException(400, f"Failed to parse file: {str(e)}")

    # Replace NaN with empty string for consistency
    df = df.fillna('')

    profile = profile_dataframe(df)

    return {
        "success": True,
        "dataset_name": file.filename.rsplit('.', 1)[0],
        "data": df.to_dict(orient="records"),
        "headers": list(df.columns),
        "profile": profile,
        "rows": len(df),
        "cols": len(df.columns),
    }


@router.post("/parse-csv")
async def parse_csv_text(input: CSVTextInput):
    """Parse CSV text directly and return parsed data + profile."""
    try:
        df = pd.read_csv(io.StringIO(input.csv_text), dtype=str, keep_default_na=False)
        df = df.fillna('')
    except Exception as e:
        raise HTTPException(400, f"Failed to parse CSV: {str(e)}")

    profile = profile_dataframe(df)

    return {
        "success": True,
        "dataset_name": input.dataset_name,
        "data": df.to_dict(orient="records"),
        "headers": list(df.columns),
        "profile": profile,
        "rows": len(df),
        "cols": len(df.columns),
    }
