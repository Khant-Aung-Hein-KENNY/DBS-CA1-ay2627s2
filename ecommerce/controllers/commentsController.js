const commentsModel = require("../models/commentsModel");

const createComment = async (req, res) => {
  try {
    const memberId = req.user.member_id || req.user.id;
    const { reviewId, parentCommentId = null, commentText } = req.body;

    await commentsModel.createComment(reviewId, memberId, parentCommentId, commentText);
    return res.status(201).json({ message: "Comment posted successfully." });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
};

const getComments = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const comments = await commentsModel.getComments(reviewId);
    return res.status(200).json({ comments });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
};

const deleteComment = async (req, res) => {
  try {
    const memberId = req.user.member_id || req.user.id;
    const { commentId } = req.body;

    await commentsModel.deleteComment(commentId, memberId);
    return res.status(200).json({ message: "Comment deleted successfully." });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
};

module.exports = {
  createComment,
  getComments,
  deleteComment,
};