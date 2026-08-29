from __future__ import annotations

from datetime import datetime

from app.models import ToolResult
from app.tools.base import Tool


class ReportGeneratorTool(Tool):
    name = "report_generator"
    description = "Generate structured UMKM business report"

    def run(self, **kwargs) -> ToolResult:
        metrics = kwargs.get("metrics", {})
        reasoning = kwargs.get("reasoning", {})
        actions = kwargs.get("actions", [])

        report = {
            "title": "UMKM Autopilot Business Report",
            "generated_at": datetime.utcnow().isoformat(),
            "executive_summary": "Penjualan dianalisis dan rencana aksi otomatis telah disiapkan.",
            "key_metrics": metrics,
            "facts": reasoning.get("facts", []),
            "assumptions": reasoning.get("assumptions", []),
            "priority_actions": actions,
            "next_steps": [
                "Jalankan aksi prioritas 1-2 dalam 7 hari.",
                "Pantau metrik revenue harian dan repeat order.",
                "Evaluasi hasil campaign lalu optimasi strategi produk.",
            ],
        }

        return ToolResult(success=True, data={"report": report}, message="Report generated")
