# UMKM Autopilot Architecture

## High-level modules

- **Frontend (`/static`)**: Dashboard for chat, workflow steps, tool history, metrics, chart, recommendations, and report.
- **Backend API (`app/main.py`)**: FastAPI app serving UI, uploads, agent execution, and demo endpoint.
- **Agent Orchestration (`app/agent/orchestrator.py`)**: Runs deterministic 7-stage workflow: UNDERSTAND → ANALYZE → REASON → PLAN → EXECUTE → VERIFY → REPORT.
- **Tool Registry (`app/tools/registry.py`)**: Reusable registry for discoverable tools and standardized execution.
- **Business Tools (`app/tools/*`)**:
  - `data_analysis`: CSV/Excel parsing, KPI/trend/anomaly/product/customer analysis.
  - `business_planning`: Impact-effort prioritized action plan.
  - `marketing_content`: Promo copy drafts.
  - `customer_follow_up`: Prioritized follow-up targets.
  - `report_generator`: Structured final report.
- **State and Memory**:
  - Stage/task state: carried in `AgentResponse.stage_status`.
  - Conversation memory: `ConversationMemory` by session id.
- **File Processing**:
  - Upload service persists files to `/uploads`.
  - Demo data in `/data/demo_sales.csv`.

## Runtime flow

1. User uploads CSV/Excel.
2. User sends business goal in chat.
3. Orchestrator executes each stage and logs tool calls.
4. EXECUTE stage requires explicit user confirmation before creating outbound actions.
5. VERIFY checks consistency before REPORT.
6. Dashboard visualizes all outputs.

## Deployment shape

- Single service FastAPI app, suitable for systemd + reverse proxy (Nginx/Caddy) on VPS.
- Environment-driven configuration via `.env` and `app/config.py`.
