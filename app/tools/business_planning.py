from __future__ import annotations

from app.models import ToolResult
from app.tools.base import Tool


class BusinessPlanningTool(Tool):
    name = "business_planning"
    description = "Generate prioritized action plan based on analysis and reasoning"

    def run(self, **kwargs) -> ToolResult:
        metrics = kwargs.get("metrics", {})
        declining_products = kwargs.get("declining_products", [])
        anomalies = kwargs.get("anomalies", [])

        actions: list[dict] = []

        if metrics.get("trend") == "downward":
            actions.append(
                {
                    "action": "Launch short promotional campaign on top-selling products",
                    "impact": "high",
                    "effort": "medium",
                    "priority": 1,
                    "rationale": "Overall revenue trend is declining and needs immediate demand stimulation.",
                }
            )

        if declining_products:
            first_decliner = declining_products[0]["product"]
            actions.append(
                {
                    "action": f"Review pricing and stock for declining product '{first_decliner}'",
                    "impact": "high",
                    "effort": "low",
                    "priority": 2,
                    "rationale": "Product-level decline indicates potential pricing, quality, or inventory issues.",
                }
            )

        if anomalies:
            actions.append(
                {
                    "action": "Audit anomalous sales days and record root causes",
                    "impact": "medium",
                    "effort": "low",
                    "priority": 3,
                    "rationale": "Anomalies can reveal operational failures or one-off opportunities.",
                }
            )

        actions.append(
            {
                "action": "Set weekly KPI dashboard review with revenue and repeat-customer targets",
                "impact": "medium",
                "effort": "low",
                "priority": 4,
                "rationale": "Consistent monitoring prevents delayed response to future declines.",
            }
        )

        actions = sorted(actions, key=lambda x: x["priority"])
        return ToolResult(success=True, data={"actions": actions}, message="Action plan generated")
