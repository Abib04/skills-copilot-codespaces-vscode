class BusinessPlanningTool {
  constructor() {
    this.name = 'business-planning';
    this.description = 'Convert insights into prioritized high-impact actions';
  }

  async execute({ analysis, reasoning }) {
    const actions = [];

    if (analysis.decliningProducts.length) {
      analysis.decliningProducts.slice(0, 3).forEach((item) => {
        actions.push({
          title: `Pulihkan penjualan ${item.product}`,
          action: `Jalankan promosi bundling dan diskon terbatas untuk ${item.product}.`,
          expectedImpact: 'High',
          effort: 'Medium',
          priorityScore: 90,
          reason: `Penurunan ${Math.abs(item.changePercent)}% terdeteksi pada produk ini.`,
        });
      });
    }

    if (analysis.anomalies.length) {
      actions.push({
        title: 'Investigasi hari dengan anomali penjualan',
        action: 'Cek stok, kampanye aktif, dan channel penjualan untuk tanggal anomali.',
        expectedImpact: 'Medium',
        effort: 'Low',
        priorityScore: 75,
        reason: `${analysis.anomalies.length} anomali perubahan ekstrem terdeteksi.`,
      });
    }

    actions.push({
      title: 'Aktifkan follow-up pelanggan prioritas',
      action: 'Hubungi pelanggan bernilai tinggi yang tidak belanja ulang 7+ hari.',
      expectedImpact: 'High',
      effort: 'Low',
      priorityScore: 85,
      reason: `Repeat customer rate saat ini ${Math.round(analysis.metrics.repeatCustomerRate * 100)}%.`,
    });

    actions.push({
      title: 'Dorong produk terlaris sebagai penopang omzet',
      action: `Perluas promosi untuk ${analysis.topProducts[0]?.product || 'produk utama'} melalui konten mingguan.`,
      expectedImpact: 'Medium',
      effort: 'Low',
      priorityScore: 70,
      reason: reasoning.facts[0] || 'Produk terlaris terbukti menjadi pendorong pendapatan utama.',
    });

    return {
      objective: 'Memulihkan tren penjualan dan meningkatkan retensi pelanggan',
      actions: actions.sort((a, b) => b.priorityScore - a.priorityScore),
    };
  }
}

module.exports = BusinessPlanningTool;
