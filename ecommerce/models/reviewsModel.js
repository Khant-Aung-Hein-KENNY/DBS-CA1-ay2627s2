document.addEventListener("DOMContentLoaded", async () => {
    const token = localStorage.getItem("token");
    if (!token) {
        window.location.href = "/auth/login";
        return;
    }
    const username = localStorage.getItem("username") || "User";
    document.getElementById("navUsername").textContent = username;

    const container = document.getElementById("reviewsContainer");
    const messageEl = document.getElementById("message");

    try {
        const response = await fetch("/api/product/review/retrieve/all", {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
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
            const stars = "★".repeat(rev.rating) + "☆".repeat(5 - rev.rating);

            const card = document.createElement("div");
            card.className = "product-card";
            card.style.padding = "20px";
            card.innerHTML = `
                <h3 class="product-name">Review ID: ${id}</h3>
                <p class="product-country"><strong>Product:</strong> ${productName}</p>
                <p style="color: #f39c12; font-size: 1.1rem; margin: 6px 0;">${stars}</p>
                <p class="product-description">${reviewText}</p>
                <p class="product-country">Last Updated: ${formattedDate}</p>
                <div style="display: flex; gap: 10px; margin-top: 12px;">
                    <button class="btn-review" onclick="window.location.href='/review/update?reviewId=${id}'">Update</button>
                    <button class="btn-review" style="background: #c0392b;" onclick="window.location.href='/review/delete?reviewId=${id}'">Delete</button>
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

function logout() {
    localStorage.clear();
    window.location.href = "/auth/login";
}