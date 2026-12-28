document.addEventListener("DOMContentLoaded", async () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }
  document.getElementById("navUsername").textContent = localStorage.getItem("username") || "User";

  const container = document.getElementById("reviewsContainer");
  const messageEl = document.getElementById("message");

  try {
    const response = await fetch("/api/product/review/retrieve/all", {
      method: "GET",
      headers: { "Authorization": `Bearer ${token}` }
    });
    const data = await response.json();

    if (!response.ok) {
      messageEl.classList.remove("hidden");
      messageEl.classList.add("error");
      messageEl.textContent = data.error || "Failed to retrieve reviews.";
      return;
    }

    if (!data.reviews || data.reviews.length === 0) {
      container.innerHTML = "<p>No reviews found.</p>";
      return;
    }

    container.innerHTML = "";
    data.reviews.forEach((rev) => {
      const id = rev.review_id ?? rev.reviewid ?? rev.reviewId;
      const productName = rev.product_name ?? rev.productname ?? rev.productName ?? `Product #${rev.product_id ?? rev.productid ?? rev.productId ?? ""}`;
      const reviewText = rev.review_text ?? rev.reviewtext ?? rev.reviewText ?? "";
      const rawDate = rev.last_updated ?? rev.lastupdated ?? rev.lastUpdated ?? rev.created_at ?? rev.createdat;
      const formattedDate = rawDate ? new Date(rawDate).toLocaleString() : "N/A";
      const rating = Number(rev.rating) || 0;
      const stars = "★".repeat(rating) + "☆".repeat(Math.max(0, 5 - rating));

      const card = document.createElement("div");
      card.className = "product-card";
      card.style.padding = "14px 16px";
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;">
          <h3 class="product-name" style="margin:0;font-size:1rem;">${productName}</h3>
          <span style="font-size:0.78rem;color:#64748b;">#${id}</span>
        </div>
        <p style="color:#d97706;font-size:0.95rem;margin:4px 0;">${stars}</p>
        <p class="product-description" style="margin:0 0 6px;font-size:0.9rem;">${reviewText}</p>
        <p class="product-country" style="margin:0 0 10px;font-size:0.78rem;color:#64748b;">${formattedDate}</p>
        <div style="display:flex;gap:8px;">
          <button class="btn-review" style="padding:6px 12px;" onclick="window.location.href='/review/update?reviewId=${id}'">Update</button>
          <button class="btn-review" style="background:#c0392b;padding:6px 12px;" onclick="openInlineDelete(${id})">Delete</button>
        </div>
      `;
      container.appendChild(card);
    });
  } catch (error) {
    messageEl.classList.remove("hidden");
    messageEl.classList.add("error");
    messageEl.textContent = "Network error while retrieving reviews.";
  }
});

function openInlineDelete(reviewId) {
  const box = document.getElementById("inlineDeleteBox");
  const input = document.getElementById("inlineDeleteReviewId");
  input.value = reviewId;
  box.classList.remove("hidden");
  box.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function cancelInlineDelete() {
  document.getElementById("inlineDeleteBox").classList.add("hidden");
}

async function confirmInlineDelete() {
  const token = localStorage.getItem("token");
  const reviewId = Number(document.getElementById("inlineDeleteReviewId").value);
  const messageEl = document.getElementById("message");

  try {
    const res = await fetch("/api/product/review/delete", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ reviewId })
    });
    const data = await res.json();
    if (!res.ok) {
      messageEl.classList.remove("hidden");
      messageEl.classList.add("error");
      messageEl.textContent = data.error || "Failed to delete review.";
      return;
    }
    window.location.reload();
  } catch (err) {
    messageEl.classList.remove("hidden");
    messageEl.classList.add("error");
    messageEl.textContent = "Network error while deleting review.";
  }
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}