from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field


class StageName(str, Enum):
    UNDERSTAND = "UNDERSTAND"
    ANALYZE = "ANALYZE"
    REASON = "REASON"
    PLAN = "PLAN"
    EXECUTE = "EXECUTE"
    VERIFY = "VERIFY"
    REPORT = "REPORT"


class StageStatus(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    WAITING_CONFIRMATION = "waiting_confirmation"


class ToolCallRecord(BaseModel):
    name: str
    status: str
    started_at: datetime
    finished_at: datetime | None = None
    output_preview: str | None = None
    error: str | None = None
    attempts: int = 1


class AgentMemoryEntry(BaseModel):
    role: str
    content: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)


class UploadedFile(BaseModel):
    file_id: str
    file_name: str
    file_path: str
    uploaded_at: datetime = Field(default_factory=datetime.utcnow)


class AgentRunRequest(BaseModel):
    session_id: str | None = None
    message: str
    file_id: str | None = None
    confirm_execute: bool = False


class AgentResponse(BaseModel):
    session_id: str
    current_step: StageName
    stage_status: dict[StageName, StageStatus]
    tool_history: list[ToolCallRecord]
    messages: list[str]
    metrics: dict[str, Any] = Field(default_factory=dict)
    charts: dict[str, Any] = Field(default_factory=dict)
    recommendations: list[dict[str, Any]] = Field(default_factory=list)
    report: dict[str, Any] = Field(default_factory=dict)
    requires_confirmation: bool = False
    confirmation_prompt: str | None = None
    facts: list[str] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)


class ToolResult(BaseModel):
    success: bool
    data: dict[str, Any] = Field(default_factory=dict)
    message: str = ""
