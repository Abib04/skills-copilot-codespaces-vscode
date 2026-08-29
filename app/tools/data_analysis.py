from __future__ import annotations

import logging
from pathlib import Path

import pandas as pd

from app.models import ToolResult
from app.tools.base import Tool

logger = logging.getLogger(__name__)


class DataAnalysisTool(Tool):
    name = "data_analysis"
    description = "Analyze sales data from CSV/Excel and produce metrics, trends, and anomalies"

    REQUIRED_FIELDS = {
        "date": ["date", "tanggal"],
        "product": ["product", "produk", "product_name", "nama_produk"],
        "customer": ["customer", "pelanggan", "customer_name", "nama_pelanggan"],
        "quantity": ["quantity", "qty", "jumlah"],
        "unit_price": ["unit_price", "harga", "price", "harga_satuan"],
    }

    def run(self, **kwargs) -> ToolResult:
        file_path = kwargs.get("file_path")
        if not file_path:
            return ToolResult(success=False, message="File path is required")

        try:
            df = self._read_file(Path(file_path))
            mapped = self._map_columns(df)
            clean_df = self._prepare_dataframe(df, mapped)
            analysis = self._analyze(clean_df)
            return ToolResult(success=True, data=analysis, message="Data analysis completed")
        except Exception as exc:  # noqa: BLE001
            logger.exception("Data analysis failed")
            return ToolResult(success=False, message=f"Data analysis failed: {exc}")

    def _read_file(self, file_path: Path) -> pd.DataFrame:
        if file_path.suffix.lower() == ".csv":
            return pd.read_csv(file_path)
        if file_path.suffix.lower() in {".xlsx", ".xls"}:
            return pd.read_excel(file_path)
        raise ValueError("Unsupported file format. Upload CSV or Excel files.")

    def _map_columns(self, df: pd.DataFrame) -> dict[str, str]:
        lower_map = {col.lower().strip(): col for col in df.columns}
        mapped: dict[str, str] = {}

        for canonical, aliases in self.REQUIRED_FIELDS.items():
            match = next((lower_map[a] for a in aliases if a in lower_map), None)
            if not match:
                raise ValueError(f"Missing required column for '{canonical}'. Expected one of: {aliases}")
            mapped[canonical] = match

        return mapped

    def _prepare_dataframe(self, df: pd.DataFrame, mapped: dict[str, str]) -> pd.DataFrame:
        work = df.rename(columns={v: k for k, v in mapped.items()})
        work["date"] = pd.to_datetime(work["date"], errors="coerce")
        work["quantity"] = pd.to_numeric(work["quantity"], errors="coerce").fillna(0)
        work["unit_price"] = pd.to_numeric(work["unit_price"], errors="coerce").fillna(0)
        work["revenue"] = work["quantity"] * work["unit_price"]
        work = work.dropna(subset=["date"])
        if work.empty:
            raise ValueError("No valid rows after parsing input data")
        return work

    def _analyze(self, df: pd.DataFrame) -> dict:
        daily = (
            df.groupby(df["date"].dt.date)["revenue"]
            .sum()
            .reset_index()
            .rename(columns={"date": "day"})
        )
        daily["day"] = daily["day"].astype(str)

        total_revenue = float(df["revenue"].sum())
        total_orders = int(len(df))
        avg_order_value = float(total_revenue / total_orders) if total_orders else 0.0

        product_sales = df.groupby("product")["revenue"].sum().sort_values(ascending=False)
        qty_by_product = df.groupby("product")["quantity"].sum().sort_values(ascending=False)

        best_selling = [
            {"product": k, "revenue": round(float(v), 2)} for k, v in product_sales.head(5).items()
        ]
        declining = self._detect_declining_products(df)

        customer_rev = df.groupby("customer")["revenue"].sum().sort_values(ascending=False)
        top_customers = [
            {"customer": k, "revenue": round(float(v), 2)} for k, v in customer_rev.head(5).items()
        ]

        trend_summary = self._trend_summary(daily["revenue"])
        anomalies = self._detect_anomalies(daily)

        start_rev = float(daily["revenue"].head(max(1, len(daily) // 4)).mean())
        end_rev = float(daily["revenue"].tail(max(1, len(daily) // 4)).mean())

        return {
            "metrics": {
                "total_revenue": round(total_revenue, 2),
                "total_orders": total_orders,
                "avg_order_value": round(avg_order_value, 2),
                "top_product_by_quantity": qty_by_product.index[0] if not qty_by_product.empty else None,
                "trend": trend_summary,
                "start_period_avg_revenue": round(start_rev, 2),
                "end_period_avg_revenue": round(end_rev, 2),
            },
            "best_selling_products": best_selling,
            "declining_products": declining,
            "customer_patterns": {"top_customers": top_customers},
            "anomalies": anomalies,
            "daily_revenue": daily.to_dict(orient="records"),
        }

    def _trend_summary(self, revenue_series: pd.Series) -> str:
        if len(revenue_series) < 2:
            return "insufficient_data"
        change = (revenue_series.iloc[-1] - revenue_series.iloc[0]) / max(revenue_series.iloc[0], 1)
        if change > 0.1:
            return "upward"
        if change < -0.1:
            return "downward"
        return "stable"

    def _detect_anomalies(self, daily: pd.DataFrame) -> list[dict]:
        if daily.empty:
            return []
        mean = daily["revenue"].mean()
        std = daily["revenue"].std() or 0
        if std == 0:
            return []
        zscores = (daily["revenue"] - mean) / std
        anomalies = daily[zscores.abs() >= 2]
        return [
            {"date": str(row["day"]), "revenue": round(float(row["revenue"]), 2), "zscore": round(float(zscores.loc[idx]), 2)}
            for idx, row in anomalies.iterrows()
        ]

    def _detect_declining_products(self, df: pd.DataFrame) -> list[dict]:
        df = df.copy()
        df["week"] = df["date"].dt.isocalendar().week
        grouped = df.groupby(["product", "week"])["revenue"].sum().reset_index()
        declining: list[dict] = []

        for product, rows in grouped.groupby("product"):
            rows = rows.sort_values("week")
            if len(rows) < 2:
                continue
            first = float(rows.iloc[0]["revenue"])
            last = float(rows.iloc[-1]["revenue"])
            if first > 0:
                drop = (first - last) / first
                if drop >= 0.2:
                    declining.append({"product": product, "drop_percent": round(drop * 100, 2)})

        return sorted(declining, key=lambda x: x["drop_percent"], reverse=True)[:5]
