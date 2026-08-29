const chatLog = document.getElementById('chatLog');
const workflowList = document.getElementById('workflow');
const statusBox = document.getElementById('statusBox');
const metricsCards = document.getElementById('metricsCards');
const recommendations = document.getElementById('recommendations');
const toolHistory = document.getElementById('toolHistory');
const report = document.getElementById('report');
const followup = document.getElementById('followup');
const uploadedFiles = document.getElementById('uploadedFiles');
const chartCanvas = document.getElementById('trendChart');

let sessionId = null;

function addMessage(role, text) {
  const line = document.createElement('p');
  const roleLabel = document.createElement('strong');
  roleLabel.textContent = `${role}: `;
  line.appendChild(roleLabel);
  line.append(document.createTextNode(text));
  chatLog.prepend(line);
}

function renderWorkflow(workflow, current) {
  workflowList.innerHTML = '';
  workflow.forEach((step) => {
    const item = document.createElement('li');
    item.textContent = step;
    if (step === current) {
      item.classList.add('active');
    }
    workflowList.appendChild(item);
  });
}

function renderMetrics(metrics) {
  metricsCards.innerHTML = '';
  if (!metrics) return;

  const format = (value) => (typeof value === 'number' ? value.toLocaleString('id-ID') : value);
  const items = [
    ['Total Revenue', `Rp${format(metrics.totalRevenue)}`],
    ['Total Orders', format(metrics.totalOrders)],
    ['Average Order Value', `Rp${format(metrics.averageOrderValue)}`],
    ['Repeat Customer Rate', `${Math.round(metrics.repeatCustomerRate * 100)}%`],
  ];

  items.forEach(([label, value]) => {
    const card = document.createElement('div');
    card.className = 'metric-card';
    card.innerHTML = `<small>${label}</small><div><strong>${value}</strong></div>`;
    metricsCards.appendChild(card);
  });
}

function drawTrendChart(trend) {
  const ctx = chartCanvas.getContext('2d');
  ctx.clearRect(0, 0, chartCanvas.width, chartCanvas.height);
  if (!trend || !trend.length) return;

  const maxRevenue = Math.max(...trend.map((point) => point.revenue));
  const stepX = (chartCanvas.width - 80) / Math.max(trend.length - 1, 1);
  const scaleY = (chartCanvas.height - 60) / Math.max(maxRevenue, 1);

  ctx.strokeStyle = '#0067ff';
  ctx.lineWidth = 2;
  ctx.beginPath();

  trend.forEach((point, index) => {
    const x = 40 + index * stepX;
    const y = chartCanvas.height - 30 - point.revenue * scaleY;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);

    ctx.fillStyle = '#0067ff';
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    if (index % 5 === 0 || index === trend.length - 1) {
      ctx.fillStyle = '#42526e';
      ctx.fillText(point.date.slice(8), x - 6, chartCanvas.height - 10);
    }
  });
  ctx.stroke();
}

function renderResult(result, fileName = null) {
  sessionId = result.sessionId;
  statusBox.textContent = `Status: ${result.status}`;
  renderWorkflow(result.workflow, result.currentStep);

  toolHistory.innerHTML = '';
  result.toolHistory.forEach((entry) => {
    const item = document.createElement('li');
    item.textContent = `${entry.tool} • ${entry.status} • attempt ${entry.attempt} • ${entry.durationMs}ms`;
    toolHistory.appendChild(item);
  });

  const analysis = result.outputs?.analyze;
  renderMetrics(analysis?.metrics);
  drawTrendChart(analysis?.trend || []);

  recommendations.innerHTML = '';
  (result.outputs?.plan?.actions || []).forEach((action) => {
    const item = document.createElement('li');
    item.textContent = `[${action.expectedImpact}/${action.effort}] ${action.action}`;
    recommendations.appendChild(item);
  });

  followup.innerHTML = '';
  (result.outputs?.execute?.followUp?.followUps || []).slice(0, 5).forEach((customer) => {
    const item = document.createElement('li');
    item.textContent = `${customer.customerId} (score ${customer.priorityScore}) - ${customer.suggestedAction}`;
    followup.appendChild(item);
  });

  report.textContent = JSON.stringify(result.outputs?.report || result.outputs?.understand, null, 2);

  if (fileName) {
    const item = document.createElement('li');
    item.textContent = `${fileName} • ${new Date().toLocaleString('id-ID')}`;
    uploadedFiles.prepend(item);
  }

  if (result.outputs?.report?.summary) {
    addMessage('Agent', result.outputs.report.summary);
  } else if (result.outputs?.understand?.question) {
    addMessage('Agent', result.outputs.understand.question);
  }
}

async function runAgent() {
  const goal = document.getElementById('goal').value;
  const fileInput = document.getElementById('salesFile');
  const confirmExecution = document.getElementById('confirmExecution').checked;
  const data = new FormData();
  data.append('goal', goal);
  if (sessionId) data.append('sessionId', sessionId);
  data.append('confirmExecution', String(confirmExecution));
  if (fileInput.files[0]) data.append('salesFile', fileInput.files[0]);

  addMessage('User', goal);

  const response = await fetch('/api/agent/run', {
    method: 'POST',
    body: data,
  });

  const result = await response.json();
  if (!response.ok) {
    addMessage('Agent', `Error: ${result.error}`);
    return;
  }

  renderResult(result, fileInput.files[0]?.name || null);
}

async function runDemo() {
  const response = await fetch('/api/agent/demo', { method: 'POST' });
  const result = await response.json();
  if (!response.ok) {
    addMessage('Agent', `Error: ${result.error}`);
    return;
  }

  addMessage('User', 'Jalankan skenario demo UMKM.');
  renderResult(result, 'demo-sales-january.csv');
}

document.getElementById('runAgent').addEventListener('click', runAgent);
document.getElementById('runDemo').addEventListener('click', runDemo);

renderWorkflow(['UNDERSTAND', 'ANALYZE', 'REASON', 'PLAN', 'EXECUTE', 'VERIFY', 'REPORT'], 'UNDERSTAND');
