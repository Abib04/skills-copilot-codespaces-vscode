# UMKM Autopilot

UMKM Autopilot is a production-ready AI workflow agent for AI HackFest 2026 (IDwebhost, "Build Agent, Deliver Impact").

It helps Indonesian small businesses (UMKM) convert raw sales data into actionable business workflows through a visible autonomous pipeline:

**UNDERSTAND → ANALYZE → REASON → PLAN → EXECUTE → VERIFY → REPORT**

## Features

- Autonomous multi-step agent orchestration (not a simple chatbot)
- CSV/Excel sales data analysis (revenue, trends, top/declining products, customer patterns, anomalies)
- Fact vs assumption reasoning output
- Prioritized business action planning (impact/effort)
- Tool registry + tool execution history
- Marketing copy draft generation
- Customer follow-up prioritization
- Structured business report generation
- Human confirmation gate before execute actions
- Conversation memory by session
- Dashboard with workflow status, metrics, chart, recommendations, and reports
- Built-in demo scenario + sample data

## Tech Stack

- Backend: FastAPI + Pandas
- Frontend: HTML/CSS/Vanilla JS + Chart.js
- Data: CSV/Excel processing with pandas/openpyxl

## Project Structure

- `/app/main.py` - API and app bootstrap
- `/app/agent` - orchestration and memory
- `/app/tools` - tool interfaces, registry, and implementations
- `/app/services` - upload/file services
- `/static` - dashboard UI
- `/data/demo_sales.csv` - demo dataset
- `/docs/architecture.md` - architecture overview

## Setup

1. Create a virtual environment and install dependencies:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

2. Configure environment:

```bash
cp .env.example .env
```

3. Run the application:

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

4. Open browser:

```text
http://localhost:8000
```

## Demo Flow (5-10 minutes)

1. Explain UMKM problem (data exists, action does not).
2. Open dashboard and click **Jalankan Demo Otomatis**.
3. Show uploaded sample data usage and business goal.
4. Show stage-by-stage status progression.
5. Show tool execution history (multiple tools called).
6. Show metrics and revenue chart.
7. Show reasoned facts vs assumptions.
8. Show prioritized recommendations and generated report.
9. Explain measurable impact from start vs end period revenue trend and next steps.

## Example User Prompt

> "Penjualan saya turun. Tolong cari tahu penyebabnya dan buatkan rencana tindakan."

## VPS Deployment Notes

- Run with `uvicorn` behind Nginx/Caddy.
- Use systemd service for auto-restart.
- Keep API keys in environment variables only.
- Do not expose secrets in frontend.
