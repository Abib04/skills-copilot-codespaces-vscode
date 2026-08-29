class MarketingContentTool {
  constructor() {
    this.name = 'marketing-content';
    this.description = 'Generate Indonesian marketing content based on sales insights';
  }

  async execute({ analysis, plan }) {
    const heroProduct = analysis.topProducts[0]?.product || 'produk unggulan';
    const weakProduct = analysis.decliningProducts[0]?.product;

    return {
      campaignTitle: `Promo UMKM Minggu Ini: ${heroProduct}`,
      socialCaption: `Penjualan ${weakProduct || 'beberapa produk'} mulai turun. Saatnya gebrakan baru! Dapatkan promo spesial ${heroProduct} minggu ini. Stok terbatas, pesan sekarang! #UMKMNaikKelas`,
      whatsappBlast: `Halo pelanggan setia 👋\nKami punya promo terbaru untuk ${heroProduct}. Ada diskon terbatas + bonus pembelian paket. Balas pesan ini untuk klaim promo ya!`,
      focusActions: plan.actions.slice(0, 3).map((item) => item.title),
    };
  }
}

module.exports = MarketingContentTool;
