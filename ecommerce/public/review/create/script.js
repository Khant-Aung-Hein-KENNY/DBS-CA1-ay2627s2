const PRODUCT_LIST_URL = "/api/product/retrieve/all";
const CREATE_REVIEW_URL = "/api/product/review/create";

document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");

  if (!token) {
    window.location.replace("/auth/login");
    return;
  }

  const byId = (id) => document.getElementById(id);
  const form = byId("createReviewForm");
  const productSelect = byId("productId");
  const ratingSelect = byId("rating");
  const reviewTextInput = byId("reviewText");
  const submitButton = byId("submitReview");
  const retryButton = byId("retryProducts");
  const message = byId("message");
  const viewMyReviews = byId("viewMyReviews");

  const previewEmpty = byId("previewEmpty");
  const previewStatus = byId("previewStatus");
  const previewDetails = byId("previewDetails");
  const previewImage = byId("previewImage");
  const previewName = byId("previewName");
  const previewCategory = byId("previewCategory");
  const previewPrice = byId("previewPrice");
  const previewDescription = byId("previewDescription");

  const products = new Map();
  const postedHere = new Set();
  const savedProductId = localStorage.getItem("selectedProductId") || "";
  const money = new Intl.NumberFormat("en-SG", {
    style: "currency",
    currency: "SGD",
  });

  let posting = false;

  byId("navUsername").textContent =
    localStorage.getItem("username") || "User";

  byId("logoutButton").addEventListener("click", () => {
    localStorage.clear();
    window.location.replace("/auth/login");
  });

  function showMessage(text, state = "") {
    message.textContent = text;
    message.dataset.state = state;
  }

  async function request(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });

    const data = await response.json().catch(() => null);

    if (!response.ok || data?.success === false) {
      throw new Error(
        data?.error || data?.message || `Request failed (${response.status}).`
      );
    }

    return data;
  }

  function normalizeProduct(row) {
    const id = Number(row.id ?? row.productId ?? row.product_id);
    const name = row.name ?? row.productName ?? row.product_name;

    if (!Number.isSafeInteger(id) || id < 1 || !String(name ?? "").trim()) {
      return null;
    }

    const rawPrice = row.unit_price ?? row.unitPrice ?? row.price;
    const price = rawPrice == null || String(rawPrice).trim() === ""
      ? null
      : Number(rawPrice);

    return {
      id: String(id),
      name: String(name).trim(),
      category: String(row.product_type ?? row.productType ?? row.category ?? ""),
      description: String(row.description ?? ""),
      imageUrl: String(row.image_url ?? row.imageUrl ?? ""),
      price: Number.isFinite(price) ? price : null,
    };
  }

  function setOptionalText(element, text) {
    element.textContent = text;
    element.hidden = !text;
  }

  function setPreview(text = "Choose a product to see its details here.") {
    const product = products.get(productSelect.value);

    previewEmpty.hidden = Boolean(product);
    previewDetails.hidden = !product;
    previewStatus.textContent = product ? "" : text;

    previewImage.hidden = true;
    previewImage.removeAttribute("src");

    if (!product) return;

    previewName.textContent = product.name;
    setOptionalText(previewCategory, product.category);
    setOptionalText(previewPrice, product.price === null ? "" : money.format(product.price));
    setOptionalText(previewDescription, product.description);

    if (product.imageUrl) {
      try {
        const url = new URL(product.imageUrl, window.location.origin);

        if (url.protocol === "http:" || url.protocol === "https:") {
          previewImage.alt = product.name;
          previewImage.src = url.href;
          previewImage.hidden = false;
        }
      } catch {
        // Keep the text preview if the image URL is invalid.
      }
    }
  }

  function syncSubmit() {
    submitButton.disabled =
      posting || productSelect.disabled || !products.has(productSelect.value);
  }

  function fillDropdown() {
    productSelect.replaceChildren(
      new Option(products.size ? "Choose a product" : "No products available", "")
    );

    const sorted = [...products.values()].sort((a, b) =>
      a.name.localeCompare(b.name)
    );

    for (const product of sorted) {
      productSelect.add(new Option(product.name, product.id));
    }

    productSelect.disabled = products.size === 0;
  }

  async function loadProducts() {
    retryButton.hidden = true;
    productSelect.disabled = true;
    products.clear();
    productSelect.replaceChildren(new Option("Loading products…", ""));
    setPreview("Loading products…");
    showMessage("");
    syncSubmit();

    try {
      const result = await request(PRODUCT_LIST_URL);

      const rows = Array.isArray(result)
        ? result
        : result?.products ?? result?.data?.products ?? result?.data ?? result?.rows;

      if (!Array.isArray(rows)) {
        throw new Error("The product endpoint did not return a product list.");
      }

      for (const row of rows) {
        if (!row || typeof row !== "object") continue;

        const product = normalizeProduct(row);
        if (product && !postedHere.has(product.id)) {
          products.set(product.id, product);
        }
      }

      if (rows.length && !products.size && !postedHere.size) {
        throw new Error("The product list did not contain usable product IDs and names.");
      }

      fillDropdown();

      if (products.has(savedProductId)) {
        productSelect.value = savedProductId;
      }

      setPreview(products.size
        ? "Choose a product to see its details here."
        : "There are no products to display.");
    } catch (error) {
      productSelect.replaceChildren(new Option("Products unavailable", ""));
      setPreview("The product list could not be loaded.");
      showMessage(`Could not load products. ${error.message}`, "error");
      retryButton.hidden = false;
    } finally {
      syncSubmit();
    }
  }

  previewImage.addEventListener("error", () => {
    previewImage.hidden = true;
  });

  retryButton.addEventListener("click", loadProducts);

  productSelect.addEventListener("change", () => {
    setPreview();
    syncSubmit();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const product = products.get(productSelect.value);
    if (posting || !product) return;

    const rating = Number(ratingSelect.value);
    const reviewText = reviewTextInput.value.trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      showMessage("Choose a rating from 1 to 5.", "error");
      ratingSelect.focus();
      return;
    }

    if (!reviewText) {
      showMessage("Enter your review before posting.", "error");
      reviewTextInput.focus();
      return;
    }

    posting = true;
    productSelect.disabled = true;
    ratingSelect.disabled = true;
    reviewTextInput.readOnly = true;
    submitButton.textContent = "Posting…";
    viewMyReviews.hidden = true;
    showMessage("");
    syncSubmit();

    try {
      const data = await request(CREATE_REVIEW_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: Number(product.id),
          rating,
          reviewText,
        }),
      });

      postedHere.add(product.id);
      products.delete(product.id);
      localStorage.removeItem("selectedProductId");
      localStorage.removeItem("selectedProductName");

      form.reset();
      fillDropdown();
      setPreview(products.size
        ? "Choose another product to write another review."
        : "There are no more products to select.");
      showMessage(data?.message || "Review posted.", "success");
      viewMyReviews.hidden = false;
    } catch (error) {
      showMessage(error.message || "Could not post your review.", "error");
    } finally {
      posting = false;
      productSelect.disabled = products.size === 0;
      ratingSelect.disabled = false;
      reviewTextInput.readOnly = false;
      submitButton.textContent = "Post review";
      syncSubmit();
    }
  });

  loadProducts();
});