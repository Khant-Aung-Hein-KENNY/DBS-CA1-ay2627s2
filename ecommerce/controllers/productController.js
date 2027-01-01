const productModel = require("../models/productModel");

const getAllProducts = async (req, res) => {
  const memberId = Number(req.user?.id);

  if (!Number.isSafeInteger(memberId) || memberId < 1) {
    return res.status(401).json({
      success: false,
      message: "Please sign in again.",
    });
  }

  try {
    const products = await productModel.getAllProducts(memberId);
    res.set("Cache-Control", "private, no-store");
    return res.json({ success: true, products });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
};

const getProductById = async (req, res) => {
  try {
    const { id } = req.params;
    const data = await productModel.getProductWithReviews(id);

    if (!data.product) {
      return res.status(404).json({ success: false, message: "Product not found." });
    }

    return res.json({ success: true, ...data });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
};

module.exports = { getAllProducts, getProductById };