const SUMMARY_API = "/api/product/admin/dashboard/salesOrderSummary";

const FILTERS = {
  startDate: "startDate",
  endDate: "endDate",
  productCategory: "productType",
  sortBy: "sortBy",
  genderFilter: "gender",
  statusFilter: "status",
};

const STAT_IDS = [
  "statTotalOrders",
  "statTotalRevenue",
  "statTotalCustomers",
  "statAvgOrder",
];

const CSV_HEADERS = [
  "Order ID",
  "Order Date",
  "Customer Name",
  "Gender",
  "Product Name",
  "Category",
  "Qty",
  "Unit Price",
  "Total Amount",
  "Status",
];

const STATUS_CLASSES = new Map([
  ["COMPLETED", "status-completed"],
  ["PACKING", "status-packing"],
  ["CANCELLED", "status-cancelled"],
]);

const currency = new Intl.NumberFormat("en-SG", {
  style: "currency",
  currency: "SGD",
  currencyDisplay: "narrowSymbol",
});

const number = new Intl.NumberFormat("en-SG");
const byId = (id) => document.getElementById(id);

let activeRequest = null;
let salesRowsForCsv = [];

document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");

  // This redirect is for the UI; the API still checks admin access.
  if (!token || Number(role) !== 1) {
    window.location.replace("/auth/login");
    return;
  }

  byId("navUsername").textContent =
    localStorage.getItem("username") || "Admin";

  resetFilters();
});

function readNumber(value) {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    (typeof value === "string" && value.trim() === "")
  ) {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatMoney(value) {
  const parsed = readNumber(value);
  return parsed === null ? "–" : currency.format(parsed);
}

function formatCount(value) {
  const parsed = readNumber(value);
  return parsed === null ? "–" : number.format(parsed);
}

function formatOrderDate(value) {
  if (typeof value !== "string" || !value) return "–";

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "–"
    : date.toLocaleDateString("en-SG", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}

function showMessage(message, type = "error") {
  const node = byId("message");
  node.textContent = message;
  node.className = message ? `message ${type}` : "message hidden";
}

function showTableMessage(countLabel, text) {
  salesRowsForCsv = [];

  const row = document.createElement("tr");
  const cell = document.createElement("td");

  cell.colSpan = CSV_HEADERS.length;
  cell.className = "table-placeholder";
  cell.textContent = text;

  row.append(cell);
  byId("summaryTableBody").replaceChildren(row);
  byId("resultCount").textContent = countLabel;
}

function updateStatCards(stats = null) {
  byId(STAT_IDS[0]).textContent = formatCount(
    stats?.totalOrders ?? stats?.total_orders
  );
  byId(STAT_IDS[1]).textContent = formatMoney(
    stats?.totalRevenue ?? stats?.total_revenue
  );
  byId(STAT_IDS[2]).textContent = formatCount(
    stats?.totalCustomers ?? stats?.total_customers
  );
  byId(STAT_IDS[3]).textContent = formatMoney(
    stats?.avgOrderValue ?? stats?.avg_order_value
  );
}

function resetFilters() {
  activeRequest?.abort();
  activeRequest = null;

  for (const id of Object.keys(FILTERS)) {
    byId(id).value = "";
  }
  byId("sortBy").value = "order_date";

  showMessage("");
  updateStatCards();
  showTableMessage("No data loaded", "Choose your filters and click Search.");
}

async function loadSummary() {
  activeRequest?.abort();
  activeRequest = null;

  const start = byId("startDate").value;
  const end = byId("endDate").value;

  updateStatCards();

  if (start && end && start > end) {
    showTableMessage("Invalid date range", "Adjust the dates and search again.");
    showMessage("Start date cannot be after end date.");
    return;
  }

  const params = new URLSearchParams();

  for (const [id, key] of Object.entries(FILTERS)) {
    const value = byId(id).value;
    if (value) params.set(key, value);
  }

  const request = new AbortController();
  activeRequest = request;

  showMessage("");
  showTableMessage("Loading…", "Loading sales order summary…");

  try {
    const response = await fetch(`${SUMMARY_API}?${params}`, {
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      signal: request.signal,
    });

    const data = await response.json().catch(() => null);
    if (activeRequest !== request) return;

    if (!response.ok || data?.success === false) {
      if (response.status === 404) {
        throw new Error(
          `Dashboard API not found (404): ${SUMMARY_API}. Check the Express route mount.`
        );
      }

      throw new Error(
        data?.error ||
          data?.message ||
          `Dashboard request failed (${response.status}).`
      );
    }

    const rows = data?.rows ?? data?.data;
    if (!Array.isArray(rows)) {
      throw new Error("The dashboard API did not return a rows or data array.");
    }

    renderTable(rows);
    updateStatCards(data.stats);

    if (!data.stats) {
      showMessage(
        "Order rows loaded, but the API did not return summary totals for the four cards."
      );
    }
  } catch (error) {
    if (activeRequest !== request || error.name === "AbortError") return;

    showTableMessage("Could not load data", "Check the message above and try again.");
    showMessage(error.message);
  } finally {
    if (activeRequest === request) activeRequest = null;
  }
}

function normalizeSalesRow(row) {
  return {
    id: row.orderId ?? row.order_id ?? row.id,
    date: row.orderDatetime ?? row.order_datetime ?? row.orderDate ?? row.order_date,
    customer: row.customerName ?? row.customer_name ?? row.username,
    gender: row.gender === "M" ? "Male" : row.gender === "F" ? "Female" : row.gender,
    product: row.productName ?? row.product_name ?? row.name,
    category: row.category ?? row.productType ?? row.product_type,
    quantity: readNumber(row.quantity),
    unitPrice: readNumber(row.unitPrice ?? row.unit_price),
    totalAmount: readNumber(row.totalAmount ?? row.total_amount),
    status: row.status,
  };
}

function renderTable(rows) {
  if (rows.length === 0) {
    showTableMessage("0 records found", "No records match your filters.");
    return;
  }

  const normalizedRows = rows.map(normalizeSalesRow);
  const fragment = document.createDocumentFragment();

  for (const row of normalizedRows) {
    const tr = document.createElement("tr");

    const values = [
      row.id == null ? "–" : `#${row.id}`,
      formatOrderDate(row.date),
      row.customer ?? "–",
      row.gender ?? "–",
      row.product ?? "–",
      row.category ?? "–",
      formatCount(row.quantity),
      formatMoney(row.unitPrice),
      formatMoney(row.totalAmount),
      row.status ?? "–",
    ];

    values.forEach((value, index) => {
      const td = document.createElement("td");

      if (index === 9) {
        const badge = document.createElement("span");
        const statusClass = STATUS_CLASSES.get(row.status);

        badge.classList.add("status-badge");
        if (statusClass) badge.classList.add(statusClass);

        badge.textContent = value;
        td.append(badge);
      } else {
        td.textContent = value;
      }

      tr.append(td);
    });

    fragment.append(tr);
  }

  byId("summaryTableBody").replaceChildren(fragment);
  byId("resultCount").textContent =
    `${rows.length} record${rows.length === 1 ? "" : "s"} found`;

  salesRowsForCsv = normalizedRows;
}

function csvCell(value) {
  let text = String(value ?? "");

  // Reduce the risk of spreadsheet apps interpreting text as formulas.
  if (
    typeof value === "string" &&
    /^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/.test(text)
  ) {
    text = "'" + text;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

function exportCSV() {
  if (salesRowsForCsv.length === 0) {
    showMessage("No results to export. Run a search with matching orders first.");
    return;
  }

  const lines = [
    CSV_HEADERS.map(csvCell).join(","),
    ...salesRowsForCsv.map((row) =>
      [
        row.id,
        typeof row.date === "string" ? row.date.slice(0, 10) : "",
        row.customer,
        row.gender,
        row.product,
        row.category,
        row.quantity,
        row.unitPrice,
        row.totalAmount,
        row.status,
      ].map(csvCell).join(",")
    ),
  ];

  const file = new Blob(["\uFEFF", lines.join("\r\n"), "\r\n"], {
    type: "text/csv;charset=utf-8",
  });

  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "sales-order-summary.csv";

  document.body.append(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showMessage("");
}

function logout() {
  localStorage.clear();
  window.location.replace("/auth/login");
}