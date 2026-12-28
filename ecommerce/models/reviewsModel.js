const { query } = require("../config/database");

const createReview = async (memberId, productId, rating, reviewText) => {
  await query("CALL public.create_review($1, $2, $3, $4)", [
    Number(memberId),
    Number(productId),
    Number(rating),
    reviewText,
  ]);
};

const getReviews = async (memberId) => {
  const result = await query("SELECT * FROM public.get_reviews($1)", [
    Number(memberId),
  ]);
  return result.rows;
};

const getProductReviews = async (productId) => {
  const result = await query("SELECT * FROM public.get_product_reviews($1)", [
    Number(productId),
  ]);
  return result.rows;
};

const updateReview = async (reviewId, memberId, rating, reviewText) => {
  await query("CALL public.update_review($1, $2, $3, $4)", [
    Number(reviewId),
    Number(memberId),
    Number(rating),
    reviewText,
  ]);
};

const deleteReview = async (reviewId, memberId) => {
  await query("CALL public.delete_review($1, $2)", [
    Number(reviewId),
    Number(memberId),
  ]);
};

module.exports = {
  createReview,
  getReviews,
  getProductReviews,
  updateReview,
  deleteReview,
};