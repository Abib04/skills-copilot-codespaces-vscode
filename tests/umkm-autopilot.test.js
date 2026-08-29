const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const request = require('supertest');

const DataAnalysisTool = require('../src/tools/dataAnalysisTool');
const createApp = require('../src/app');

const demoPath = path.join(__dirname, '..', 'src', 'data', 'demo-sales-january.csv');

test('data analysis tool calculates essential metrics from demo CSV', async () => {
  const tool = new DataAnalysisTool();
  const buffer = fs.readFileSync(demoPath);

  const result = await tool.execute({
    file: {
      originalname: 'demo-sales-january.csv',
      buffer,
    },
  });

  assert.ok(result.metrics.totalRevenue > 0);
  assert.ok(result.metrics.totalOrders > 20);
  assert.ok(result.topProducts.length > 0);
  assert.ok(Array.isArray(result.anomalies));
});

test('agent demo endpoint runs full workflow and returns report', async () => {
  const app = createApp();
  const response = await request(app).post('/api/agent/demo').send({});

  assert.equal(response.status, 200);
  assert.equal(response.body.status, 'completed');
  assert.ok(response.body.outputs.report.summary);
  assert.ok(response.body.toolHistory.length >= 5);
  assert.equal(response.body.outputs.verify.passed, true);
});
