window.openDeleteReview = (() => {
  const dialog = document.getElementById("deleteReviewDialog");
  const form = document.getElementById("deleteReviewForm");
  const product = document.getElementById("deleteReviewProduct");
  const errorMessage = document.getElementById("deleteReviewError");
  const cancel = document.getElementById("deleteReviewCancel");
  const submit = document.getElementById("deleteReviewSubmit");

  let selectedReviewId = null;

  cancel.addEventListener("click", () => dialog.close());

  dialog.addEventListener("cancel", (event) => {
    if (submit.disabled) event.preventDefault();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (selectedReviewId === null || submit.disabled) return;

    errorMessage.textContent = "";
    submit.disabled = true;
    cancel.disabled = true;

    try {
      await request(`${REVIEW_API}/delete`, "DELETE", {
        reviewId: selectedReviewId,
      });
    } catch (error) {
      errorMessage.textContent = error.message;
      return;
    } finally {
      submit.disabled = false;
      cancel.disabled = false;
    }

    dialog.close();
    if (await loadReviews()) setMessage("Review deleted.");
  });

  return function openDeleteReview(review) {
    selectedReviewId = review.id;
    product.textContent = `Delete your review for ${review.productName}?`;
    errorMessage.textContent = "";
    dialog.showModal();
  };
})();