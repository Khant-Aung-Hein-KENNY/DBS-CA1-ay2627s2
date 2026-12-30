window.openUpdateReview = (() => {
  const dialog = document.getElementById("updateReviewDialog");
  const form = document.getElementById("updateReviewForm");
  const product = document.getElementById("updateReviewProduct");
  const rating = document.getElementById("updateReviewRating");
  const text = document.getElementById("updateReviewText");
  const errorMessage = document.getElementById("updateReviewError");
  const cancel = document.getElementById("updateReviewCancel");
  const submit = document.getElementById("updateReviewSubmit");

  let selectedReviewId = null;

  cancel.addEventListener("click", () => dialog.close());

  dialog.addEventListener("cancel", (event) => {
    if (submit.disabled) event.preventDefault();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (selectedReviewId === null || submit.disabled) return;

    const reviewText = text.value.trim();

    if (!reviewText) {
      errorMessage.textContent = "Enter your review before saving.";
      text.focus();
      return;
    }

    errorMessage.textContent = "";
    submit.disabled = true;
    cancel.disabled = true;

    try {
      await request(`${REVIEW_API}/update`, "PUT", {
        reviewId: selectedReviewId,
        rating: Number(rating.value),
        reviewText,
      });
    } catch (error) {
      errorMessage.textContent = error.message;
      return;
    } finally {
      submit.disabled = false;
      cancel.disabled = false;
    }

    dialog.close();
    if (await loadReviews()) setMessage("Review updated.");
  });

  return function openUpdateReview(review) {
    selectedReviewId = review.id;
    product.textContent = review.productName;
    rating.value = String(review.rating);
    text.value = review.text;
    errorMessage.textContent = "";
    dialog.showModal();
  };
})();