const { query } = require("../config/database");

module.exports.createComment = async function (
  reviewId,
  memberId,
  parentCommentId,
  commentText
) {
  await query("CALL public.create_comment($1, $2, $3, $4)", [
    reviewId,
    memberId,
    parentCommentId,
    commentText,
  ]);
};

module.exports.getComments = async function (reviewId, memberId) {
  const result = await query(
    "SELECT * FROM public.get_comments($1::integer, $2::integer)",
    [reviewId, memberId]
  );

  return result.rows;
};

module.exports.deleteComment = async function (commentId, memberId) {
  await query("CALL public.delete_comment($1, $2)", [commentId, memberId]);
};

module.exports.reactComment = async function (commentId, memberId, reaction) {
  await query(
    "CALL public.react_comment($1::integer, $2::integer, $3::smallint)",
    [commentId, memberId, reaction]
  );
};