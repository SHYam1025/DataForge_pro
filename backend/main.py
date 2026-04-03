"""
═══════════════════════════════════════════════════════════════
 DataForge Pro — FastAPI Backend
 Production-grade data processing platform
═══════════════════════════════════════════════════════════════
"""

import os
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

# Load environment
load_dotenv()

# ─── App Configuration ────────────────────────────────────────
app = FastAPI(
    title="DataForge Pro API",
    description="Intelligent Data Processing & Analytics Platform",
    version="2.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

# ─── CORS (allow frontend) ────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Ensure upload directory ──────────────────────────────────
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "uploads"))
UPLOAD_DIR.mkdir(exist_ok=True)

# ─── Register Routers ─────────────────────────────────────────
from routers.upload import router as upload_router
from routers.process import router as process_router
from routers.query import router as query_router
from routers.export import router as export_router
from routers.ai import router as ai_router

app.include_router(upload_router, prefix="/api", tags=["Upload"])
app.include_router(process_router, prefix="/api", tags=["Processing"])
app.include_router(query_router, prefix="/api", tags=["SQL Query"])
app.include_router(export_router, prefix="/api", tags=["Export"])
app.include_router(ai_router, prefix="/api", tags=["AI Assistant"])

# ─── Serve Frontend Static Files ──────────────────────────────
FRONTEND_DIR = Path(__file__).parent.parent / "frontend"
if FRONTEND_DIR.exists():
    app.mount("/css", StaticFiles(directory=str(FRONTEND_DIR / "css")), name="css")
    app.mount("/js", StaticFiles(directory=str(FRONTEND_DIR / "js")), name="js")

    @app.get("/")
    async def serve_frontend():
        return FileResponse(str(FRONTEND_DIR / "index.html"))


# ─── Health Check ──────────────────────────────────────────────
@app.get("/api/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "DataForge Pro",
        "version": "2.0.0",
        "llm_configured": bool(os.getenv("GROQ_API_KEY") or os.getenv("OPENAI_API_KEY")),
    }


# ─── Run Server ───────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn

    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", 8000))
    debug = os.getenv("DEBUG", "true").lower() == "true"
    print(f"\n{'═' * 56}")
    print(f"  DataForge Pro — Backend Server")
    print(f"  http://{host}:{port}")
    print(f"  API Docs: http://{host}:{port}/api/docs")
    print(f"  Frontend: http://{host}:{port}/")
    print(f"{'═' * 56}\n")
    uvicorn.run("main:app", host=host, port=port, reload=debug)
