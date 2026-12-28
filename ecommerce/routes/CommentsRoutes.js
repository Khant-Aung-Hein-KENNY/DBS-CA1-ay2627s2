const express = require("express");
const router = express.Router();
const commentsController = require("../controllers/commentsController");
const { verifyToken } = require("../middleware/auth");

router.post("/create", verifyToken, commentsController.createComment);
router.get("/retrieve/:reviewId", commentsController.getComments);
router.delete("/delete", verifyToken, commentsController.deleteComment);

module.exports = router;