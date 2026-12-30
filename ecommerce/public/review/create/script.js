document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");

  if (!token) {
    window.location.replace("/auth/login");
    return;
  }

  document.getElementById("navUsername").textContent =
    localStorage.getItem("username") || "User";

  document.getElementById("logoutButton").addEventListener("click", () => {
    localStorage.clear();
    window.location.replace("/auth/login");
  });

  const form = document.getElementById("createReviewForm");
  const productInput = document.getElementById("productId");
  const productGroup = document.getElementById("productIdGroup");
  const productBanner = document.getElementById("selectedProductBanner");
  const productDisplay = document.getElementById("selectedProductDisplay");
  const ratingInput = document.getElementById("rating");
  const reviewInput = document.getElementById("reviewText");
  const submit = document.getElementById("submitReview");
  const message = document.getElementById("message");

  const selectedProductId = Number(localStorage.getItem("selectedProductId"));
  const selectedProductName = localStorage.getItem("selectedProductName");

  if (Number.isSafeInteger(selectedProductId) && selectedProductId > 0) {
    productInput.value = String(selectedProductId);
    productInput.readOnly = true;
    productGroup.hidden = true;
    productBanner.hidden = false;
    productDisplay.textContent = selectedProductName
      ? `${selectedProductName} (ID: ${selectedProductId})`
      : `Product #${selectedProductId}`;
  }

  function showMessage(text, state = "") {
    message.dataset.state = state;
    message.textContent = text;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;

    const productId = Number(productInput.value);
    const rating = Number(ratingInput.value);
    const reviewText = reviewInput.value.trim();

    if (!Number.isSafeInteger(productId) || productId < 1) {
      showMessage("Enter a valid product ID.", "error");
      return;
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      showMessage("Choose a rating from 1 to 5.", "error");
      return;
    }

    if (!reviewText) {
      showMessage("Write a few words before posting your review.", "error");
      reviewInput.focus();
      return;
    }

    submit.disabled = true;
    submit.textContent = "Posting…";
    showMessage("");

    try {
      const response = await fetch("/api/product/review/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ productId, rating, reviewText }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || data?.success === false) {
        showMessage(
          data?.error || data?.message || `Could not post review (${response.status}).`,
          "error"
        );
        return;
      }

      localStorage.removeItem("selectedProductId");
      localStorage.removeItem("selectedProductName");

      form.reset();
      productInput.readOnly = false;
      productGroup.hidden = false;
      productBanner.hidden = true;
      productDisplay.textContent = "";

      showMessage(data?.message || "Review posted. Thanks for sharing!", "success");
    } catch {
      showMessage("Could not reach the server. Please try again.", "error");
    } finally {
      submit.disabled = false;
      submit.textContent = "Post review";
    }
  });
});