from __future__ import annotations

from app.models import ToolResult
from app.tools.base import Tool


class CustomerFollowUpTool(Tool):
    name = "customer_follow_up"
    description = "Generate prioritized customer follow-up list"

    def run(self, **kwargs) -> ToolResult:
        top_customers = kwargs.get("top_customers", [])
        follow_up = []

        for idx, customer in enumerate(top_customers[:10], start=1):
            follow_up.append(
                {
                    "priority": idx,
                    "customer": customer["customer"],
                    "estimated_value": customer["revenue"],
                    "recommended_action": "Send loyalty offer and request repeat order",
                }
            )

        return ToolResult(success=True, data={"follow_up_list": follow_up}, message="Follow-up list created")
