class CustomerFollowUpTool {
  constructor() {
    this.name = 'customer-follow-up';
    this.description = 'Generate prioritized customer follow-up list';
  }

  async execute({ analysis }) {
    const lastDate = analysis.trend[analysis.trend.length - 1]?.date;
    const followUps = analysis.customerPatterns
      .map((customer) => {
        const inactivityDays = Math.max(
          0,
          Math.round((new Date(lastDate).getTime() - new Date(customer.lastOrderDate).getTime()) / 86400000),
        );

        const score = Math.round(customer.revenue / 10000 + inactivityDays * 2 + customer.orders * 3);

        return {
          customerId: customer.customerId,
          revenue: Number(customer.revenue.toFixed(2)),
          orders: customer.orders,
          inactivityDays,
          priorityScore: score,
          suggestedAction:
            inactivityDays >= 7
              ? 'Kirim promo personal + follow-up WhatsApp'
              : 'Kirimi rekomendasi produk terkait pembelian terakhir',
        };
      })
      .sort((a, b) => b.priorityScore - a.priorityScore)
      .slice(0, 10);

    return {
      generatedAt: new Date().toISOString(),
      followUps,
    };
  }
}

module.exports = CustomerFollowUpTool;
