const express = require('express');
const multer = require('multer');
const fs = require('node:fs');
const path = require('node:path');

const logger = require('./utils/logger');
const ToolRegistry = require('./tools/registry');
const DataAnalysisTool = require('./tools/dataAnalysisTool');
const BusinessPlanningTool = require('./tools/businessPlanningTool');
const MarketingContentTool = require('./tools/marketingContentTool');
const CustomerFollowUpTool = require('./tools/customerFollowUpTool');
const ReportGeneratorTool = require('./tools/reportGeneratorTool');
const UmkmAutopilotAgent = require('./agent/orchestrator');

function createApp() {
  const app = express();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
  });

  const registry = new ToolRegistry();
  registry.register(new DataAnalysisTool());
  registry.register(new BusinessPlanningTool());
  registry.register(new MarketingContentTool());
  registry.register(new CustomerFollowUpTool());
  registry.register(new ReportGeneratorTool());

  const agent = new UmkmAutopilotAgent({ registry, logger });

  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'UMKM Autopilot',
      tools: registry.listTools(),
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/agent/run', upload.single('salesFile'), async (req, res, next) => {
    try {
      const goal = req.body.goal;
      const sessionId = req.body.sessionId;
      const confirmExecution = req.body.confirmExecution === 'true';
      const result = await agent.run({
        goal,
        file: req.file,
        confirmExecution,
        sessionId,
      });

      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/agent/demo', async (_req, res, next) => {
    try {
      const demoPath = path.join(__dirname, 'data', 'demo-sales-january.csv');
      const buffer = fs.readFileSync(demoPath);
      const result = await agent.run({
        goal: 'Penjualan saya turun. Tolong cari tahu penyebabnya dan buatkan rencana tindakan.',
        file: {
          originalname: 'demo-sales-january.csv',
          buffer,
        },
        confirmExecution: true,
      });
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  app.use((error, _req, res, _next) => {
    logger.error('Request failed', { error: error.message });
    res.status(400).json({
      error: error.message,
    });
  });

  return app;
}

module.exports = createApp;
