from __future__ import annotations

from app.models import ToolResult
from app.tools.base import Tool


class MarketingContentTool(Tool):
    name = "marketing_content"
    description = "Generate promotional marketing copy from business insights"

    def run(self, **kwargs) -> ToolResult:
        top_products = kwargs.get("best_selling_products", [])
        focus = top_products[0]["product"] if top_products else "produk favorit"

        caption = (
            f"Promo Spesial Minggu Ini! 🔥\n"
            f"Produk {focus} lagi jadi favorit pelanggan."
            " Nikmati diskon terbatas + bonus untuk pembelian kedua."
            " Yuk pesan sekarang sebelum kehabisan!"
        )

        whatsapp = (
            f"Halo Kak 👋, kami punya promo khusus untuk {focus} minggu ini."
            " Ada diskon dan bonus menarik untuk pelanggan setia."
            " Balas chat ini untuk klaim promo ya!"
        )

        return ToolResult(
            success=True,
            data={"instagram_caption": caption, "whatsapp_broadcast": whatsapp},
            message="Marketing drafts generated",
        )
