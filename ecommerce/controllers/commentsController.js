const commentsModel = require("../models/commentsModel");

function withMember(handler) {
  return async function (req, res) {
    const memberId = req.user?.member_id ?? req.user?.id;

    if (memberId == null) {
      return res.status(401).json({ error: "Please sign in again." });
    }

    try {
      return await handler(req, res, memberId);
    } catch (error) {
      if (error.code === "P0001") {
        return res.status(400).json({ error: error.message });
      }

      if (error.code === "22P02" || error.code === "22003") {
        return res.status(400).json({ error: "Invalid ID or reaction value." });
      }

      console.error("Comment request failed:", error);
      return res.status(500).json({ error: "Could not complete the comment request." });
    }
  };
}

module.exports.createComment = withMember(async (req, res, memberId) => {
  const { reviewId, parentCommentId = null, commentText } = req.body ?? {};

  await commentsModel.createComment(
    reviewId,
    memberId,
    parentCommentId,
    commentText
  );

  return res.status(201).json({ message: "Comment posted." });
});

module.exports.getComments = withMember(async (req, res, memberId) => {
  const comments = await commentsModel.getComments(req.params.reviewId, memberId);

  return res.json({ viewerId: memberId, comments });
});

module.exports.deleteComment = withMember(async (req, res, memberId) => {
  await commentsModel.deleteComment(req.params.commentId, memberId);

  return res.json({ message: "Comment deleted." });
});

module.exports.reactComment = withMember(async (req, res, memberId) => {
  await commentsModel.reactComment(
    req.params.commentId,
    memberId,
    req.body?.reaction
  );

  return res.json({ message: "Reaction updated." });
});