const express = require("express");
const router = express.Router();

const productController = require("../controllers/productController");
const salesOrderSummaryController = require(
  "../controllers/salesOrderSummaryController"
);
const reviewsRoutes = require("./reviewsRoutes");
const commentsRouter = require("./CommentsRoutes");
const { verifyToken, verifyAdmin } = require("../middleware/auth");

router.get(
  "/admin/dashboard/salesOrderSummary",
  verifyToken,
  verifyAdmin,
  salesOrderSummaryController.getSalesOrderSummary
);

router.use("/comment", commentsRouter);
router.get("/retrieve/all", verifyToken, productController.getAllProducts);
router.get("/retrieve/:id", verifyToken, productController.getProductById);
router.use("/review", reviewsRoutes);

module.exports = router;