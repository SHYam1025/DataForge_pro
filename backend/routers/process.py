"""
DataForge Pro — Processing Router
Handles data cleaning, profiling, and auto-clean operations.
"""

import pandas as pd
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
from engine.cleaning import apply_cleaning, auto_clean
from engine.profiler import profile_dataframe

router = APIRouter()


class CleanRequest(BaseModel):
    data: list[dict]
    headers: list[str]
    operations: list[str]
    config: Optional[dict] = None


class ProfileRequest(BaseModel):
    data: list[dict]
    headers: list[str]


class AutoCleanRequest(BaseModel):
    data: list[dict]
    headers: list[str]


class CrudEditRequest(BaseModel):
    data: list[dict]
    headers: list[str]
    row_index: int
    updated_row: dict


class CrudDeleteRequest(BaseModel):
    data: list[dict]
    headers: list[str]
    row_indices: list[int]


@router.post("/clean")
async def clean_data(req: CleanRequest):
    """Apply selected cleaning operations to the dataset."""
    try:
        df = pd.DataFrame(req.data, columns=req.headers)
        result = apply_cleaning(df, req.operations, req.config or {})
        return {"success": True, **result}
    except Exception as e:
        raise HTTPException(500, f"Cleaning failed: {str(e)}")


@router.post("/auto-clean")
async def auto_clean_data(req: AutoCleanRequest):
    """Intelligent one-click auto-clean."""
    try:
        df = pd.DataFrame(req.data, columns=req.headers)
        result = auto_clean(df)
        return {"success": True, **result}
    except Exception as e:
        raise HTTPException(500, f"Auto-clean failed: {str(e)}")


@router.post("/profile")
async def profile_data(req: ProfileRequest):
    """Generate comprehensive data profile."""
    try:
        df = pd.DataFrame(req.data, columns=req.headers)
        profile = profile_dataframe(df)
        return {"success": True, "profile": profile}
    except Exception as e:
        raise HTTPException(500, f"Profiling failed: {str(e)}")


@router.post("/crud/edit")
async def edit_row(req: CrudEditRequest):
    """Edit a single row in the dataset."""
    try:
        data = req.data.copy()
        if req.row_index < 0 or req.row_index >= len(data):
            raise HTTPException(400, "Invalid row index")
        data[req.row_index] = req.updated_row
        return {"success": True, "data": data, "message": f"Row {req.row_index} updated"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, str(e))


@router.post("/crud/delete")
async def delete_rows(req: CrudDeleteRequest):
    """Delete rows by their indices."""
    try:
        data = [row for i, row in enumerate(req.data) if i not in req.row_indices]
        return {
            "success": True,
            "data": data,
            "headers": req.headers,
            "deleted_count": len(req.row_indices),
            "remaining_rows": len(data),
        }
    except Exception as e:
        raise HTTPException(500, str(e))
