from __future__ import annotations

import logging
import uuid
from datetime import datetime
from typing import Any

from app.agent.memory import ConversationMemory
from app.models import AgentResponse, StageName, StageStatus, ToolCallRecord
from app.tools.registry import ToolRegistry

logger = logging.getLogger(__name__)


class UMKMAutopilotOrchestrator:
    def __init__(self, registry: ToolRegistry, memory: ConversationMemory, max_retries: int = 2) -> None:
        self.registry = registry
        self.memory = memory
        self.max_retries = max_retries

    def run(self, message: str, file_path: str | None, session_id: str | None = None, confirm_execute: bool = False) -> AgentResponse:
        session_id = session_id or str(uuid.uuid4())
        stage_status = {stage: StageStatus.PENDING for stage in StageName}
        tool_history: list[ToolCallRecord] = []
        messages: list[str] = []
        context: dict[str, Any] = {}

        self.memory.add(session_id, "user", message)

        def set_stage(stage: StageName, status: StageStatus) -> None:
            stage_status[stage] = status

        try:
            set_stage(StageName.UNDERSTAND, StageStatus.RUNNING)
            understand = self._understand(message=message, file_path=file_path)
            context.update(understand)
            messages.append(understand["message"])
            set_stage(StageName.UNDERSTAND, StageStatus.COMPLETED)

            if understand.get("needs_more_info"):
                return AgentResponse(
                    session_id=session_id,
                    current_step=StageName.UNDERSTAND,
                    stage_status=stage_status,
                    tool_history=tool_history,
                    messages=messages,
                    requires_confirmation=False,
                )

            set_stage(StageName.ANALYZE, StageStatus.RUNNING)
            analysis = self._run_tool_with_retry(
                "data_analysis", tool_history, file_path=file_path
            )
            context.update(analysis)
            set_stage(StageName.ANALYZE, StageStatus.COMPLETED)

            set_stage(StageName.REASON, StageStatus.RUNNING)
            reasoning = self._reason(context)
            context["reasoning"] = reasoning
            set_stage(StageName.REASON, StageStatus.COMPLETED)

            set_stage(StageName.PLAN, StageStatus.RUNNING)
            plan_result = self._run_tool_with_retry(
                "business_planning",
                tool_history,
                metrics=context.get("metrics", {}),
                declining_products=context.get("declining_products", []),
                anomalies=context.get("anomalies", []),
            )
            context["actions"] = plan_result.get("actions", [])
            set_stage(StageName.PLAN, StageStatus.COMPLETED)

            set_stage(StageName.EXECUTE, StageStatus.RUNNING)
            if not confirm_execute:
                set_stage(StageName.EXECUTE, StageStatus.WAITING_CONFIRMATION)
                confirmation_prompt = (
                    "Saya siap mengeksekusi pembuatan konten promosi, follow-up customer, dan laporan final."
                    " Konfirmasi untuk melanjutkan eksekusi."
                )
                self.memory.add(session_id, "assistant", confirmation_prompt)
                return self._response(
                    session_id=session_id,
                    current_step=StageName.EXECUTE,
                    stage_status=stage_status,
                    tool_history=tool_history,
                    context=context,
                    messages=messages + [confirmation_prompt],
                    requires_confirmation=True,
                    confirmation_prompt=confirmation_prompt,
                )

            marketing = self._run_tool_with_retry(
                "marketing_content",
                tool_history,
                best_selling_products=context.get("best_selling_products", []),
            )
            follow_up = self._run_tool_with_retry(
                "customer_follow_up",
                tool_history,
                top_customers=context.get("customer_patterns", {}).get("top_customers", []),
            )
            context.update(marketing)
            context.update(follow_up)
            set_stage(StageName.EXECUTE, StageStatus.COMPLETED)

            set_stage(StageName.VERIFY, StageStatus.RUNNING)
            self._verify(context)
            set_stage(StageName.VERIFY, StageStatus.COMPLETED)

            set_stage(StageName.REPORT, StageStatus.RUNNING)
            report = self._run_tool_with_retry(
                "report_generator",
                tool_history,
                metrics=context.get("metrics", {}),
                reasoning=context.get("reasoning", {}),
                actions=context.get("actions", []),
            )
            context.update(report)
            set_stage(StageName.REPORT, StageStatus.COMPLETED)

            summary = self._summary(context)
            messages.append(summary)
            self.memory.add(session_id, "assistant", summary)

            return self._response(
                session_id=session_id,
                current_step=StageName.REPORT,
                stage_status=stage_status,
                tool_history=tool_history,
                context=context,
                messages=messages,
                requires_confirmation=False,
                confirmation_prompt=None,
            )

        except Exception as exc:  # noqa: BLE001
            logger.exception("Agent workflow failed")
            failed_stage = next((s for s, st in stage_status.items() if st == StageStatus.RUNNING), StageName.UNDERSTAND)
            stage_status[failed_stage] = StageStatus.FAILED
            fail_message = f"Workflow failed at {failed_stage.value}: {exc}"
            self.memory.add(session_id, "assistant", fail_message)
            return AgentResponse(
                session_id=session_id,
                current_step=failed_stage,
                stage_status=stage_status,
                tool_history=tool_history,
                messages=messages + [fail_message],
                requires_confirmation=False,
            )

    def _run_tool_with_retry(self, tool_name: str, tool_history: list[ToolCallRecord], **kwargs: Any) -> dict[str, Any]:
        attempts = 0
        last_error = ""
        started = datetime.utcnow()
        record = ToolCallRecord(name=tool_name, status="running", started_at=started)

        while attempts <= self.max_retries:
            attempts += 1
            result = self.registry.run(tool_name, **kwargs)
            if result.success:
                record.status = "success"
                record.finished_at = datetime.utcnow()
                record.attempts = attempts
                record.output_preview = result.message
                tool_history.append(record)
                return result.data
            last_error = result.message

        record.status = "failed"
        record.finished_at = datetime.utcnow()
        record.attempts = attempts
        record.error = last_error
        tool_history.append(record)
        raise RuntimeError(f"Tool '{tool_name}' failed after retries: {last_error}")

    def _understand(self, message: str, file_path: str | None) -> dict[str, Any]:
        if not file_path:
            return {
                "needs_more_info": True,
                "message": "Silakan upload data penjualan CSV/Excel agar saya bisa analisis penyebab penurunan penjualan.",
            }
        return {
            "needs_more_info": False,
            "goal": message,
            "message": "Tujuan dipahami. Saya akan menganalisis data untuk mencari penyebab dan menyusun rencana tindakan.",
        }

    def _reason(self, context: dict[str, Any]) -> dict[str, list[str]]:
        metrics = context.get("metrics", {})
        best = context.get("best_selling_products", [])
        declining = context.get("declining_products", [])

        facts = [
            f"Tren revenue terdeteksi: {metrics.get('trend', 'unknown')}",
            f"Rata-rata revenue awal periode: {metrics.get('start_period_avg_revenue', 0)}",
            f"Rata-rata revenue akhir periode: {metrics.get('end_period_avg_revenue', 0)}",
        ]

        if best:
            facts.append(f"Produk terlaris berdasarkan revenue: {best[0]['product']}")
        if declining:
            facts.append(f"Produk dengan penurunan tertinggi: {declining[0]['product']} ({declining[0]['drop_percent']}%)")

        assumptions = []
        if metrics.get("trend") == "downward":
            assumptions.append("Kemungkinan efektivitas promosi menurun atau harga tidak kompetitif.")
        if declining:
            assumptions.append("Ada potensi masalah stok, kualitas, atau positioning produk pada item menurun.")
        if not assumptions:
            assumptions.append("Perlu data tambahan channel marketing untuk validasi penyebab non-transaksional.")

        return {"facts": facts, "assumptions": assumptions}

    def _verify(self, context: dict[str, Any]) -> None:
        metrics = context.get("metrics", {})
        if metrics.get("total_revenue", 0) < 0:
            raise ValueError("Invalid metric: total_revenue cannot be negative")
        if not context.get("actions"):
            raise ValueError("Verification failed: no actions generated")

    def _summary(self, context: dict[str, Any]) -> str:
        metrics = context.get("metrics", {})
        before = metrics.get("start_period_avg_revenue", 0)
        after = metrics.get("end_period_avg_revenue", 0)
        change = round(((after - before) / max(before, 1)) * 100, 2)
        return (
            "Analisis selesai. "
            f"Revenue rata-rata berubah {change}% dari awal ke akhir periode. "
            "Rencana aksi prioritas, konten marketing, follow-up pelanggan, dan laporan telah dibuat."
        )

    def _response(
        self,
        session_id: str,
        current_step: StageName,
        stage_status: dict[StageName, StageStatus],
        tool_history: list[ToolCallRecord],
        context: dict[str, Any],
        messages: list[str],
        requires_confirmation: bool,
        confirmation_prompt: str | None,
    ) -> AgentResponse:
        return AgentResponse(
            session_id=session_id,
            current_step=current_step,
            stage_status=stage_status,
            tool_history=tool_history,
            messages=messages,
            metrics=context.get("metrics", {}),
            charts={"daily_revenue": context.get("daily_revenue", [])},
            recommendations=context.get("actions", []),
            report=context.get("report", {}),
            requires_confirmation=requires_confirmation,
            confirmation_prompt=confirmation_prompt,
            facts=context.get("reasoning", {}).get("facts", []),
            assumptions=context.get("reasoning", {}).get("assumptions", []),
        )
