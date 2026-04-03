"""
DataForge Pro — Export Router
Export data as CSV, Excel, or JSON.
"""

import io
import pandas as pd
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

router = APIRouter()


class ExportRequest(BaseModel):
    data: list[dict]
    headers: list[str]
    filename: str = "dataforge_export"


@router.post("/export/csv")
async def export_csv(req: ExportRequest):
    """Export dataset as CSV file."""
    try:
        df = pd.DataFrame(req.data, columns=req.headers)
        buffer = io.StringIO()
        df.to_csv(buffer, index=False)
        buffer.seek(0)
        return StreamingResponse(
            io.BytesIO(buffer.getvalue().encode()),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename={req.filename}.csv"}
        )
    except Exception as e:
        raise HTTPException(500, str(e))


@router.post("/export/excel")
async def export_excel(req: ExportRequest):
    """Export dataset as Excel (.xlsx) file."""
    try:
        df = pd.DataFrame(req.data, columns=req.headers)
        buffer = io.BytesIO()
        with pd.ExcelWriter(buffer, engine='openpyxl') as writer:
            df.to_excel(writer, index=False, sheet_name='DataForge Export')
        buffer.seek(0)
        return StreamingResponse(
            buffer,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename={req.filename}.xlsx"}
        )
    except Exception as e:
        raise HTTPException(500, str(e))


@router.post("/export/json")
async def export_json(req: ExportRequest):
    """Export dataset as JSON file."""
    try:
        df = pd.DataFrame(req.data, columns=req.headers)
        buffer = io.StringIO()
        df.to_json(buffer, orient="records", indent=2)
        buffer.seek(0)
        return StreamingResponse(
            io.BytesIO(buffer.getvalue().encode()),
            media_type="application/json",
            headers={"Content-Disposition": f"attachment; filename={req.filename}.json"}
        )
    except Exception as e:
        raise HTTPException(500, str(e))
