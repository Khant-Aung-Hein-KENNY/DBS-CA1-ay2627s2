const express = require("express");
const router = express.Router();
const productController = require("../controllers/productController");
const reviewsRoutes = require("./reviewsRoutes");
const { verifyToken } = require("../middleware/auth");
const commentsRouter = require("./CommentsRoutes");

router.use("/comment", commentsRouter);
router.get("/retrieve/all", verifyToken, productController.getAllProducts);
router.get("/retrieve/:id", verifyToken, productController.getProductById);

router.use("/review", reviewsRoutes);
module.exports = router;