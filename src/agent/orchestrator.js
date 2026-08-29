const crypto = require('node:crypto');

class UmkmAutopilotAgent {
  constructor({ registry, logger }) {
    this.registry = registry;
    this.logger = logger;
    this.memory = new Map();
    this.workflow = ['UNDERSTAND', 'ANALYZE', 'REASON', 'PLAN', 'EXECUTE', 'VERIFY', 'REPORT'];
  }

  getSession(sessionId) {
    if (!this.memory.has(sessionId)) {
      this.memory.set(sessionId, {
        messages: [],
        previousFindings: [],
        reports: [],
      });
    }
    return this.memory.get(sessionId);
  }

  async run({ goal, file, confirmExecution, sessionId }) {
    const activeSessionId = sessionId || crypto.randomUUID();
    const sessionMemory = this.getSession(activeSessionId);
    const state = {
      sessionId: activeSessionId,
      status: 'running',
      currentStep: this.workflow[0],
      workflow: this.workflow,
      toolHistory: [],
      outputs: {},
      pendingConfirmation: false,
    };

    sessionMemory.messages.push({ role: 'user', content: goal, at: new Date().toISOString() });

    state.outputs.understand = this.understand(goal, file, sessionMemory);
    if (!state.outputs.understand.readyForAnalysis) {
      state.status = 'needs_input';
      state.pendingConfirmation = state.outputs.understand.needsFile;
      return state;
    }

    state.currentStep = 'ANALYZE';
    const analysis = await this.registry.execute('data-analysis', { file }, state, { maxRetries: 2 });
    state.outputs.analyze = analysis;

    state.currentStep = 'REASON';
    const reasoning = this.reason(goal, analysis);
    state.outputs.reason = reasoning;

    state.currentStep = 'PLAN';
    const plan = await this.registry.execute('business-planning', { analysis, reasoning }, state, {
      maxRetries: 1,
    });
    state.outputs.plan = plan;

    state.currentStep = 'EXECUTE';
    const execution = await this.executeActions({ analysis, plan, confirmExecution, state });
    state.outputs.execute = execution;

    state.currentStep = 'VERIFY';
    const verification = this.verify({ analysis, plan, execution });
    state.outputs.verify = verification;

    state.currentStep = 'REPORT';
    const report = await this.registry.execute(
      'report-generator',
      {
        goal,
        analysis,
        reasoning,
        plan,
        execution,
        verification,
      },
      state,
      { maxRetries: 1 },
    );

    state.outputs.report = report;
    state.status = execution.confirmed ? 'completed' : 'awaiting_confirmation';
    state.pendingConfirmation = !execution.confirmed;

    sessionMemory.previousFindings = reasoning.facts;
    sessionMemory.reports.push(report);
    sessionMemory.messages.push({ role: 'agent', content: report.summary, at: new Date().toISOString() });

    this.logger.info('Workflow completed', {
      sessionId: activeSessionId,
      status: state.status,
      toolCalls: state.toolHistory.length,
    });

    return state;
  }

  understand(goal, file, sessionMemory) {
    const cleanedGoal = (goal || '').trim();

    if (!cleanedGoal) {
      return {
        readyForAnalysis: false,
        needsGoal: true,
        needsFile: false,
        question: 'Mohon jelaskan tujuan bisnis Anda terlebih dahulu.',
      };
    }

    if (!file) {
      return {
        readyForAnalysis: false,
        needsGoal: false,
        needsFile: true,
        question: 'Mohon upload file CSV/XLSX penjualan agar saya bisa menganalisis penyebabnya.',
      };
    }

    return {
      readyForAnalysis: true,
      needsGoal: false,
      needsFile: false,
      interpretedGoal: cleanedGoal,
      memoryContext: sessionMemory.previousFindings.slice(0, 3),
    };
  }

  reason(goal, analysis) {
    const facts = [];
    const assumptions = [];

    if (analysis.decliningProducts.length) {
      const topDeclining = analysis.decliningProducts[0];
      facts.push(
        `Produk ${topDeclining.product} turun ${Math.abs(topDeclining.changePercent)}% antara paruh awal dan akhir periode data.`,
      );
    }

    if (analysis.anomalies.length) {
      facts.push(`${analysis.anomalies.length} hari menunjukkan anomali penjualan yang signifikan.`);
    }

    facts.push(
      `Total omzet periode ini Rp${analysis.metrics.totalRevenue.toLocaleString('id-ID')} dari ${analysis.metrics.totalOrders} transaksi.`,
    );

    assumptions.push('Penurunan dipengaruhi berkurangnya promosi atau perubahan perilaku pelanggan.');
    assumptions.push('Follow-up pelanggan bernilai tinggi berpotensi memulihkan penjualan lebih cepat.');

    return {
      goal,
      facts,
      assumptions,
      distinction: 'facts_versus_assumptions',
    };
  }

  async executeActions({ analysis, plan, confirmExecution, state }) {
    if (!confirmExecution) {
      return {
        confirmed: false,
        confirmationMessage:
          'Aksi yang menghubungi pelanggan atau mengirim konten marketing membutuhkan konfirmasi manusia.',
        marketing: null,
        followUp: null,
      };
    }

    const marketing = await this.registry.execute('marketing-content', { analysis, plan }, state, {
      maxRetries: 1,
    });
    const followUp = await this.registry.execute('customer-follow-up', { analysis }, state, {
      maxRetries: 1,
    });

    return {
      confirmed: true,
      marketing,
      followUp,
    };
  }

  verify({ analysis, plan, execution }) {
    const checks = [];
    const recomputedRevenue = analysis.sourceRows.reduce((sum, row) => sum + row.revenue, 0);

    checks.push({
      check: 'Total revenue consistency',
      passed: Number(recomputedRevenue.toFixed(2)) === analysis.metrics.totalRevenue,
      detail: `Recomputed: ${recomputedRevenue.toFixed(2)}, Reported: ${analysis.metrics.totalRevenue.toFixed(2)}`,
    });

    checks.push({
      check: 'Plan availability',
      passed: Array.isArray(plan.actions) && plan.actions.length > 0,
      detail: `Total planned actions: ${plan.actions.length}`,
    });

    checks.push({
      check: 'Execution safety confirmation',
      passed: execution.confirmed || Boolean(execution.confirmationMessage),
      detail: execution.confirmed
        ? 'Execution confirmed by human'
        : 'Execution blocked until human confirmation',
    });

    return {
      passed: checks.every((check) => check.passed),
      checks,
    };
  }
}

module.exports = UmkmAutopilotAgent;
