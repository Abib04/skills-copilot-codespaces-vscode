const readXlsxFile = require('read-excel-file/node');

const REQUIRED_COLUMNS = ['date', 'product', 'customer_id', 'quantity', 'price'];

function parseCsv(text) {
  const rows = [];
  const lines = text.split(/\r?\n/).filter(Boolean);
  if (!lines.length) {
    return rows;
  }

  const parseLine = (line) => {
    const cells = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i += 1) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    cells.push(current.trim());
    return cells;
  };

  const headers = parseLine(lines[0]).map((header) => header.toLowerCase());
  for (let i = 1; i < lines.length; i += 1) {
    const values = parseLine(lines[i]);
    const row = {};
    headers.forEach((header, index) => {
      row[header] = values[index] ?? '';
    });
    rows.push(row);
  }

  return rows;
}

async function parseExcel(buffer) {
  const worksheetRows = await readXlsxFile(buffer);
  if (!worksheetRows.length) {
    return [];
  }

  const headers = worksheetRows[0].map((value) => String(value || '').toLowerCase());
  return worksheetRows.slice(1).map((values) => {
    const row = {};
    headers.forEach((header, index) => {
      row[header] = values[index] ?? '';
    });
    return row;
  });
}

function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeRows(rows) {
  return rows.map((row) => {
    const quantity = toNumber(row.quantity);
    const price = toNumber(row.price);
    return {
      date: String(row.date),
      product: String(row.product || 'Unknown Product'),
      category: String(row.category || 'Unknown Category'),
      customerId: String(row.customer_id || row.customerid || 'unknown-customer'),
      quantity,
      price,
      revenue: quantity * price,
    };
  });
}

function detectAnomalies(dailyTrend) {
  if (dailyTrend.length < 4) {
    return [];
  }

  const anomalies = [];
  for (let i = 3; i < dailyTrend.length; i += 1) {
    const previousAverage =
      (dailyTrend[i - 1].revenue + dailyTrend[i - 2].revenue + dailyTrend[i - 3].revenue) / 3;
    if (!previousAverage) {
      continue;
    }
    const change = (dailyTrend[i].revenue - previousAverage) / previousAverage;
    if (Math.abs(change) >= 0.35) {
      anomalies.push({
        date: dailyTrend[i].date,
        revenue: dailyTrend[i].revenue,
        changePercent: Number((change * 100).toFixed(2)),
      });
    }
  }

  return anomalies;
}

function summarizeCustomers(normalizedRows) {
  const customerMap = new Map();

  normalizedRows.forEach((row) => {
    const current = customerMap.get(row.customerId) || {
      customerId: row.customerId,
      revenue: 0,
      orders: 0,
      lastOrderDate: row.date,
      totalQuantity: 0,
    };
    current.revenue += row.revenue;
    current.orders += 1;
    current.totalQuantity += row.quantity;
    current.lastOrderDate = row.date > current.lastOrderDate ? row.date : current.lastOrderDate;
    customerMap.set(row.customerId, current);
  });

  const customers = Array.from(customerMap.values()).sort((a, b) => b.revenue - a.revenue);
  const repeatCustomers = customers.filter((customer) => customer.orders >= 2).length;
  return {
    customers,
    repeatCustomerRate: customers.length ? Number((repeatCustomers / customers.length).toFixed(2)) : 0,
  };
}

function analyzeProducts(normalizedRows) {
  const midpoint = Math.floor(normalizedRows.length / 2);
  const firstHalf = normalizedRows.slice(0, midpoint || normalizedRows.length);
  const secondHalf = normalizedRows.slice(midpoint || normalizedRows.length);

  const firstHalfMap = new Map();
  const secondHalfMap = new Map();
  const totalProductMap = new Map();

  const aggregate = (map, row) => {
    map.set(row.product, (map.get(row.product) || 0) + row.revenue);
  };

  firstHalf.forEach((row) => aggregate(firstHalfMap, row));
  secondHalf.forEach((row) => aggregate(secondHalfMap, row));
  normalizedRows.forEach((row) => aggregate(totalProductMap, row));

  const topProducts = Array.from(totalProductMap.entries())
    .map(([product, revenue]) => ({ product, revenue: Number(revenue.toFixed(2)) }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const decliningProducts = Array.from(totalProductMap.keys())
    .map((product) => {
      const before = firstHalfMap.get(product) || 0;
      const after = secondHalfMap.get(product) || 0;
      const change = before === 0 ? 0 : ((after - before) / before) * 100;
      return {
        product,
        before: Number(before.toFixed(2)),
        after: Number(after.toFixed(2)),
        changePercent: Number(change.toFixed(2)),
      };
    })
    .filter((item) => item.changePercent <= -15)
    .sort((a, b) => a.changePercent - b.changePercent)
    .slice(0, 5);

  return {
    topProducts,
    decliningProducts,
  };
}

function buildDailyTrend(normalizedRows) {
  const map = new Map();
  normalizedRows.forEach((row) => {
    map.set(row.date, (map.get(row.date) || 0) + row.revenue);
  });

  return Array.from(map.entries())
    .map(([date, revenue]) => ({ date, revenue: Number(revenue.toFixed(2)) }))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

class DataAnalysisTool {
  constructor() {
    this.name = 'data-analysis';
    this.description = 'Analyze CSV/XLSX sales data into business metrics, trends, and anomalies';
  }

  async execute({ file }) {
    if (!file || !file.buffer || !file.originalname) {
      throw new Error('No valid file provided');
    }

    const extension = file.originalname.toLowerCase().split('.').pop();
    let rawRows;

    if (extension === 'csv') {
      rawRows = parseCsv(file.buffer.toString('utf-8'));
    } else if (extension === 'xlsx') {
      rawRows = await parseExcel(file.buffer);
    } else {
      throw new Error('Unsupported file format. Please upload CSV or XLSX');
    }

    if (!rawRows.length) {
      throw new Error('Uploaded file is empty');
    }

    const headers = Object.keys(rawRows[0]).map((header) => header.toLowerCase());
    const missingColumns = REQUIRED_COLUMNS.filter((column) => !headers.includes(column));
    if (missingColumns.length) {
      throw new Error(`Missing required columns: ${missingColumns.join(', ')}`);
    }

    const normalizedRows = normalizeRows(rawRows).filter((row) => row.quantity > 0 && row.price > 0);
    const totalRevenue = normalizedRows.reduce((sum, row) => sum + row.revenue, 0);
    const totalOrders = normalizedRows.length;
    const averageOrderValue = totalOrders ? totalRevenue / totalOrders : 0;
    const dailyTrend = buildDailyTrend(normalizedRows);
    const anomalies = detectAnomalies(dailyTrend);
    const customerSummary = summarizeCustomers(normalizedRows);
    const productSummary = analyzeProducts(normalizedRows);

    return {
      metrics: {
        totalRevenue: Number(totalRevenue.toFixed(2)),
        totalOrders,
        averageOrderValue: Number(averageOrderValue.toFixed(2)),
        repeatCustomerRate: customerSummary.repeatCustomerRate,
      },
      trend: dailyTrend,
      anomalies,
      topProducts: productSummary.topProducts,
      decliningProducts: productSummary.decliningProducts,
      customerPatterns: customerSummary.customers.slice(0, 10),
      sourceRows: normalizedRows,
    };
  }
}

module.exports = DataAnalysisTool;
