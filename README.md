# UMKM Autopilot

UMKM Autopilot adalah AI Agent untuk AI HackFest 2026 (IDwebhost) dengan kategori **Business Automation**.

Agen ini bukan chatbot biasa. Ia menjalankan workflow otonom:

`UNDERSTAND → ANALYZE → REASON → PLAN → EXECUTE → VERIFY → REPORT`

## Fitur Utama

- Analisis file **CSV/XLSX** penjualan UMKM
- Metrik bisnis: omzet, tren harian, produk terlaris, produk menurun, pola pelanggan, anomali
- Reasoning berbasis data (membedakan **fakta vs asumsi**)
- Rencana aksi terprioritas (impact vs effort)
- Tool calling multi-step dengan **tool registry** reusable
- Task state, execution status, tool history, in-memory conversation memory
- Human confirmation sebelum aksi follow-up/marketing
- Structured report dengan metrik sebelum/sesudah (proyeksi)
- Dashboard modern untuk demo 5–10 menit
- Demo data siap pakai

## Arsitektur

```text
Frontend Dashboard (public/*)
  ├─ Chat + Upload + Workflow UI
  ├─ Task State + Tool History + Charts
  └─ Recommendations + Report Viewer

Backend API (src/app.js)
  ├─ /api/agent/run   (upload + goal)
  ├─ /api/agent/demo  (skenario otomatis)
  └─ /api/health

Agent Orchestration (src/agent/orchestrator.js)
  ├─ Understand
  ├─ Analyze
  ├─ Reason
  ├─ Plan
  ├─ Execute (with human confirmation)
  ├─ Verify
  └─ Report

Tool Registry (src/tools/registry.js)
  ├─ data-analysis
  ├─ business-planning
  ├─ marketing-content
  ├─ customer-follow-up
  └─ report-generator
```

## Struktur Direktori

```text
public/                # UI dashboard
src/
  agent/               # Orchestrator + state flow
  tools/               # Reusable tools
  data/                # Demo data source
  utils/               # Logger
  app.js               # Express app factory
  server.js            # Entrypoint
data/                  # Demo data publik
tests/                 # Node tests
```

## Setup

### 1) Install

```bash
npm install
```

### 2) Environment Variables

Buat file `.env` (opsional saat ini):

```env
PORT=3000
OPENAI_API_KEY=your_key_here
```

> API key disimpan di backend via environment variables dan **tidak** diekspos ke frontend.

### 3) Jalankan Aplikasi

```bash
npm start
```

Buka: `http://localhost:3000`

## Demo Flow (Hackathon 5–10 Menit)

1. Jelaskan masalah UMKM: data ada, aksi tidak jelas.
2. Upload file `data/demo-sales-january.csv`.
3. Masukkan tujuan:
   - `Penjualan saya turun. Tolong cari tahu penyebabnya dan buatkan rencana tindakan.`
4. Jalankan agent.
5. Tunjukkan workflow step-by-step dan tool calling history.
6. Tunjukkan metrik, chart tren, anomali, produk menurun.
7. Tunjukkan rencana aksi prioritas + draft marketing + follow-up customer list.
8. Tunjukkan laporan akhir dan proyeksi dampak.

Atau klik tombol **Jalankan Demo Otomatis**.

## Testing

```bash
npm test
```

## Deploy ke VPS (Ringkas)

1. Install Node.js 20+ di VPS.
2. Clone repo.
3. `npm install`
4. Set `.env` (PORT + API key jika dipakai).
5. Jalankan dengan process manager (mis. PM2):
   - `pm2 start src/server.js --name umkm-autopilot`
6. Letakkan reverse proxy (Nginx) ke port aplikasi.

## Reliability & Error Handling

- Validasi format dan kolom data upload
- Retry tool execution pada kegagalan sementara
- Structured error response API
- Verifikasi konsistensi hasil sebelum report final

