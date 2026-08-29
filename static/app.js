let uploadedFileId = null;
let currentSessionId = null;
let chartInstance = null;

const chat = document.getElementById("chat");
const uploadStatus = document.getElementById("upload-status");

function appendChat(text) {
  chat.textContent += `${text}\n\n`;
  chat.scrollTop = chat.scrollHeight;
}

async function uploadFile() {
  const fileInput = document.getElementById("file");
  if (!fileInput.files.length) return;

  const formData = new FormData();
  formData.append("file", fileInput.files[0]);

  const res = await fetch("/api/upload", { method: "POST", body: formData });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Upload failed");

  uploadedFileId = data.file_id;
  uploadStatus.textContent = `Uploaded: ${data.file_name}`;
}

function renderWorkflow(stageStatus) {
  const list = document.querySelectorAll("#workflow li");
  list.forEach((li) => {
    const status = stageStatus[li.textContent];
    li.classList.remove("completed", "running", "failed");
    if (status === "completed") li.classList.add("completed");
    if (status === "running" || status === "waiting_confirmation") li.classList.add("running");
    if (status === "failed") li.classList.add("failed");
  });
}

function renderMetrics(metrics) {
  const container = document.getElementById("metrics");
  container.innerHTML = Object.entries(metrics)
    .map(([k, v]) => `<div><b>${k}</b>: ${v}</div>`)
    .join("");
}

function renderTools(tools) {
  const el = document.getElementById("tool-history");
  el.innerHTML = tools
    .map((t) => `<li>${t.name} - ${t.status} (attempts: ${t.attempts})</li>`)
    .join("");
}

function renderRecommendations(recommendations) {
  document.getElementById("recommendations").innerHTML = recommendations
    .map((r) => `<div><b>P${r.priority}</b> ${r.action} <small>(${r.impact}/${r.effort})</small></div>`)
    .join("");
}

function renderReport(report) {
  document.getElementById("report").textContent = JSON.stringify(report, null, 2);
}

function renderChart(charts) {
  const rows = charts.daily_revenue || [];
  const labels = rows.map((r) => r.day);
  const data = rows.map((r) => r.revenue);

  if (chartInstance) chartInstance.destroy();
  chartInstance = new Chart(document.getElementById("revenue-chart"), {
    type: "line",
    data: {
      labels,
      datasets: [{ label: "Revenue Harian", data, borderColor: "#0f62fe", fill: false }],
    },
  });
}

async function runAgent(confirmExecute = false) {
  const message = document.getElementById("message").value;
  const payload = {
    session_id: currentSessionId,
    message,
    file_id: uploadedFileId,
    confirm_execute: confirmExecute,
  };

  const res = await fetch("/api/agent/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error("Agent failed");

  currentSessionId = data.session_id;
  appendChat(data.messages.join("\n"));
  renderWorkflow(data.stage_status);
  renderTools(data.tool_history);
  renderMetrics(data.metrics);
  renderRecommendations(data.recommendations);
  renderReport(data.report);
  renderChart(data.charts);

  if (data.requires_confirmation) {
    const ok = confirm("Agent meminta konfirmasi untuk eksekusi otomatis. Lanjutkan?");
    if (ok) await runAgent(true);
  }
}

async function runDemo() {
  const res = await fetch("/api/agent/demo");
  const data = await res.json();
  uploadedFileId = data.demo_file_id;
  currentSessionId = data.session_id;
  appendChat("Demo scenario dijalankan otomatis.");
  appendChat(data.messages.join("\n"));
  renderWorkflow(data.stage_status);
  renderTools(data.tool_history);
  renderMetrics(data.metrics);
  renderRecommendations(data.recommendations);
  renderReport(data.report);
  renderChart(data.charts);
}

document.getElementById("upload-btn").addEventListener("click", () => uploadFile().catch((e) => appendChat(e.message)));
document.getElementById("run-btn").addEventListener("click", () => runAgent().catch((e) => appendChat(e.message)));
document.getElementById("demo-btn").addEventListener("click", () => runDemo().catch((e) => appendChat(e.message)));
