// TODO: Implement the necessary code for create review functionality

document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");
    if (!token) {
        window.location.href = "/auth/login";
        return;
    }
    const username = localStorage.getItem("username") || "User";
    document.getElementById("navUsername").textContent = username;

    const selectedProductId = localStorage.getItem("selectedProductId");
    const selectedProductName = localStorage.getItem("selectedProductName");
    const productIdInput = document.getElementById("productId");

    if (selectedProductId) {
        productIdInput.value = selectedProductId;
        document.getElementById("productIdGroup").style.display = "none";
        document.getElementById("selectedProductBanner").style.display = "block";
        document.getElementById("selectedProductDisplay").textContent =
            selectedProductName ? `${selectedProductName} (ID: ${selectedProductId})` : `Product #${selectedProductId}`;
    }

    const form = document.getElementById("createReviewForm");
    const messageEl = document.getElementById("message");

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        messageEl.classList.remove("hidden", "error");

        const productId = parseInt(productIdInput.value, 10);
        const rating = parseInt(document.getElementById("rating").value, 10);
        const reviewText = document.getElementById("reviewText").value;

        try {
            const response = await fetch("/api/product/review/create", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({ productId, rating, reviewText })
            });

            const data = await response.json();

            if (!response.ok) {
                messageEl.classList.add("error");
                messageEl.textContent = data.error || "Failed to create review.";
                return;
            }

            localStorage.removeItem("selectedProductId");
            localStorage.removeItem("selectedProductName");

            messageEl.style.background = "#d4edda";
            messageEl.style.color = "#155724";
            messageEl.textContent = data.message;
            form.reset();
        } catch (error) {
            messageEl.classList.add("error");
            messageEl.textContent = "Network error while creating review.";
        }
    });
});

function logout() {
    localStorage.clear();
    window.location.href = "/auth/login";
}