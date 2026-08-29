from __future__ import annotations

import uuid
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.agent.memory import ConversationMemory
from app.agent.orchestrator import UMKMAutopilotOrchestrator
from app.config import BASE_DIR, settings
from app.logging_config import setup_logging
from app.models import AgentRunRequest, UploadedFile
from app.services.file_service import FileService
from app.tools.business_planning import BusinessPlanningTool
from app.tools.customer_follow_up import CustomerFollowUpTool
from app.tools.data_analysis import DataAnalysisTool
from app.tools.marketing_content import MarketingContentTool
from app.tools.registry import ToolRegistry
from app.tools.report_generator import ReportGeneratorTool

setup_logging(settings.log_level)

app = FastAPI(title="UMKM Autopilot", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")

registry = ToolRegistry()
registry.register(DataAnalysisTool())
registry.register(BusinessPlanningTool())
registry.register(MarketingContentTool())
registry.register(CustomerFollowUpTool())
registry.register(ReportGeneratorTool())

memory = ConversationMemory()
orchestrator = UMKMAutopilotOrchestrator(registry, memory)
file_service = FileService(settings.upload_dir)
file_index: dict[str, UploadedFile] = {}


@app.get("/")
def index() -> FileResponse:
    return FileResponse(BASE_DIR / "static" / "index.html")


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "tools": registry.list_tools()}


@app.post("/api/upload")
async def upload(file: UploadFile = File(...)) -> dict:
    if not file.filename:
        raise HTTPException(status_code=400, detail="Missing filename")
    if Path(file.filename).suffix.lower() not in {".csv", ".xlsx", ".xls"}:
        raise HTTPException(status_code=400, detail="Only CSV and Excel files are supported")

    uploaded = await file_service.save_upload(file)
    file_index[uploaded.file_id] = uploaded
    return uploaded.model_dump()


@app.post("/api/agent/run")
def run_agent(request: AgentRunRequest) -> dict:
    file_path = file_index.get(request.file_id).file_path if request.file_id and request.file_id in file_index else None
    response = orchestrator.run(
        message=request.message,
        file_path=file_path,
        session_id=request.session_id,
        confirm_execute=request.confirm_execute,
    )
    return response.model_dump(mode="json")


@app.get("/api/agent/demo")
def run_demo() -> dict:
    demo_path = settings.data_dir / "demo_sales.csv"
    file_id = str(uuid.uuid4())
    file_index[file_id] = UploadedFile(file_id=file_id, file_name="demo_sales.csv", file_path=str(demo_path))

    response = orchestrator.run(
        message="Penjualan saya turun. Tolong cari tahu penyebabnya dan buatkan rencana tindakan.",
        file_path=str(demo_path),
        confirm_execute=True,
    )

    payload = response.model_dump(mode="json")
    payload["demo_file_id"] = file_id
    return payload
