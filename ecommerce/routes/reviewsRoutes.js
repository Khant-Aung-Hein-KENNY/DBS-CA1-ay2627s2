const express = require("express");
const router = express.Router();
const reviewsController = require("../controllers/reviewsController");
const { verifyToken } = require("../middleware/auth");

router.get("/product/:productId", reviewsController.getProductReviews);

router.post("/create", verifyToken, reviewsController.createReview);
router.get("/retrieve/all", verifyToken, reviewsController.getReviews);
router.put("/update", verifyToken, reviewsController.updateReview);
router.delete("/delete", verifyToken, reviewsController.deleteReview);

module.exports = router;