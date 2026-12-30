const salesOrderSummaryModel = require("../models/salesOrderSummaryModel");

function optionalText(value) {
  return typeof value === "string" ? value.trim() || null : null;
}

async function getSalesOrderSummary(req, res) {
  try {
    const summary = await salesOrderSummaryModel.getSalesOrderSummary({
      startDate: optionalText(req.query.startDate),
      endDate: optionalText(req.query.endDate),
      productType: optionalText(req.query.productType),
      gender: optionalText(req.query.gender),
      status: optionalText(req.query.status),
      sortBy: optionalText(req.query.sortBy) ?? "date_desc",
    });

    return res.json({ success: true, ...summary });
  } catch (error) {
    if (error.code === "22007" || error.code === "22008") {
      return res.status(400).json({
        success: false,
        error: "Enter valid start and end dates.",
      });
    }

    console.error("Could not load sales order summary:", error);
    return res.status(500).json({
      success: false,
      error: "Could not load the sales order summary.",
    });
  }
}

module.exports = { getSalesOrderSummary };