"""
DataForge Pro — AI Assistant Router (Gemini-Powered)
Chat with data, explain charts, business insights, and more.
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
import pandas as pd
from engine.ai_engine import ai_engine

router = APIRouter()


class AISuggestRequest(BaseModel):
    data: list[dict]
    headers: list[str]


class AIExplainRequest(BaseModel):
    data: list[dict]
    headers: list[str]


class NL2SQLRequest(BaseModel):
    question: str
    headers: list[str]
    table_name: str = "data"


class ChatRequest(BaseModel):
    question: str
    data: list[dict]
    headers: list[str]
    context: str = ""


class ChartExplainRequest(BaseModel):
    chart_type: str
    x_col: str
    y_col: str
    agg_fn: str
    data: list[dict]
    headers: list[str]


class ActionExplainRequest(BaseModel):
    operations: list[str]
    before_stats: dict
    after_stats: dict
    data: list[dict]
    headers: list[str]


class InsightsRequest(BaseModel):
    data: list[dict]
    headers: list[str]
    role: str = "data analyst"


@router.post("/ai/chat")
async def ai_chat(req: ChatRequest):
    """Chat with your data in plain English — powered by Gemini."""
    try:
        df = pd.DataFrame(req.data, columns=req.headers)
        result = ai_engine.chat_with_data(req.question, df, req.context)
        return {"success": True, **result}
    except Exception as e:
        raise HTTPException(500, f"Chat failed: {str(e)}")


@router.post("/ai/explain-chart")
async def ai_explain_chart(req: ChartExplainRequest):
    """Explain what a chart/visualization means in business terms."""
    try:
        df = pd.DataFrame(req.data, columns=req.headers)
        result = ai_engine.explain_chart(
            req.chart_type, req.x_col, req.y_col, req.agg_fn, df
        )
        return {"success": True, **result}
    except Exception as e:
        raise HTTPException(500, f"Chart explanation failed: {str(e)}")


@router.post("/ai/explain-actions")
async def ai_explain_actions(req: ActionExplainRequest):
    """Explain what cleaning operations did and their business impact."""
    try:
        df = pd.DataFrame(req.data, columns=req.headers)
        result = ai_engine.explain_actions(
            req.operations, req.before_stats, req.after_stats, df
        )
        return {"success": True, **result}
    except Exception as e:
        raise HTTPException(500, f"Action explanation failed: {str(e)}")


@router.post("/ai/insights")
async def ai_insights(req: InsightsRequest):
    """Generate role-specific business insights."""
    try:
        df = pd.DataFrame(req.data, columns=req.headers)
        result = ai_engine.business_insights(df, req.role)
        return {"success": True, **result}
    except Exception as e:
        raise HTTPException(500, f"Insights failed: {str(e)}")


@router.post("/ai/suggest")
async def ai_suggest(req: AISuggestRequest):
    """Get AI-powered cleaning suggestions."""
    try:
        df = pd.DataFrame(req.data, columns=req.headers)
        result = ai_engine.suggest_cleaning(df)
        return {"success": True, **result}
    except Exception as e:
        raise HTTPException(500, f"AI suggestion failed: {str(e)}")


@router.post("/ai/explain")
async def ai_explain(req: AIExplainRequest):
    """Get AI explanation of dataset issues."""
    try:
        df = pd.DataFrame(req.data, columns=req.headers)
        result = ai_engine.explain_dataset(df)
        return {"success": True, **result}
    except Exception as e:
        raise HTTPException(500, f"AI explanation failed: {str(e)}")


@router.post("/ai/nl2sql")
async def nl_to_sql(req: NL2SQLRequest):
    """Convert natural language question to SQL query."""
    try:
        result = ai_engine.natural_language_to_sql(
            req.question, req.headers, req.table_name
        )
        return {"success": True, **result}
    except Exception as e:
        raise HTTPException(500, f"NL2SQL failed: {str(e)}")


@router.get("/ai/status")
async def ai_status():
    """Check AI engine status."""
    return {
        "gemini_available": ai_engine.is_gemini_available,
        "gemini_model": ai_engine.gemini_model_name,
        "llm_available": ai_engine.is_llm_available,
        "llm_provider": ai_engine.llm_provider,
        "llm_model": ai_engine.llm_model,
        "rule_engine": True,
    }
