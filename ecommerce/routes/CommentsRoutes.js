const express = require("express");
const commentsController = require("../controllers/commentsController");
const { verifyToken } = require("../middleware/auth");

const router = express.Router();

router.get("/review/:reviewId", verifyToken, commentsController.getComments);
router.post("/create", verifyToken, commentsController.createComment);
router.delete("/delete/:commentId", verifyToken, commentsController.deleteComment);
router.post("/:commentId/react", verifyToken, commentsController.reactComment);

module.exports = router;