class ReportGeneratorTool {
  constructor() {
    this.name = 'report-generator';
    this.description = 'Generate structured business report from workflow results';
  }

  async execute({ goal, analysis, reasoning, plan, execution, verification }) {
    const topAction = plan.actions[0];
    const projectedRevenueLift = Math.round((analysis.metrics.totalRevenue * 0.08) / 1000) * 1000;

    const report = {
      summary: `Agent menemukan ${analysis.decliningProducts.length || 0} produk menurun dan ${analysis.anomalies.length || 0} anomali penjualan terkait target: "${goal}".`,
      findings: {
        facts: reasoning.facts,
        assumptions: reasoning.assumptions,
      },
      actionsTaken: [
        'Analisis data penjualan selesai',
        execution.marketing ? 'Draft konten marketing dibuat' : 'Draft konten marketing menunggu konfirmasi',
        execution.followUp ? 'Daftar follow-up pelanggan diprioritaskan' : 'Daftar follow-up menunggu konfirmasi',
      ],
      metrics: {
        before: {
          totalRevenue: analysis.metrics.totalRevenue,
          repeatCustomerRate: analysis.metrics.repeatCustomerRate,
        },
        projectedAfter: {
          totalRevenue: analysis.metrics.totalRevenue + projectedRevenueLift,
          repeatCustomerRate: Number((analysis.metrics.repeatCustomerRate + 0.1).toFixed(2)),
        },
      },
      nextSteps: plan.actions.slice(0, 3).map((item) => item.action),
      priority: topAction,
      verification,
    };

    return report;
  }
}

module.exports = ReportGeneratorTool;
