const { query } = require("../config/database");

const createComment = async (reviewId, memberId, parentCommentId, commentText) => {
  const parentId = parentCommentId ? Number(parentCommentId) : null;
  const result = await query(
    "CALL public.create_comment($1, $2, $3, $4)",
    [Number(reviewId), Number(memberId), parentId, commentText]
  );
  return result.rows?.[0] ?? { success: true };
};

const getComments = async (reviewId) => {
  const result = await query(
    "SELECT * FROM public.get_comments($1)",
    [Number(reviewId)]
  );
  return result.rows;
};

const deleteComment = async (commentId, memberId) => {
  const result = await query(
    "CALL public.delete_comment($1, $2)",
    [Number(commentId), Number(memberId)]
  );
  return result.rows?.[0] ?? { success: true };
};

module.exports = {
  createComment,
  getComments,
  deleteComment,
};