const { query } = require("../config/database");

async function getSalesOrderSummary({
  startDate,
  endDate,
  productType,
  gender,
  status,
  sortBy,
}) {
  const result = await query(
    `SELECT public.get_sale_order_summary(
      $1::date,
      $2::date,
      $3::text,
      $4::text,
      $5::text,
      $6::text
    ) AS summary`,
    [startDate, endDate, productType, gender, status, sortBy]
  );

  return result.rows[0].summary;
}

module.exports = { getSalesOrderSummary };