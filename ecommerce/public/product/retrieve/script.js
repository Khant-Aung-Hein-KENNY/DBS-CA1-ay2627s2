let allProducts = [];
let productsLoaded = false;

const PRODUCT_REVIEWS_API = "/api/product/review/product";
const COMMENT_API = "/api/product/comment";

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("navUsername").textContent =
    localStorage.getItem("username") || "User";

  if (!localStorage.getItem("token")) {
    window.location.href = "/auth/login";
    return;
  }

  loadProducts();
});

function el(tag, className = "", text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function button(label, className, action) {
  const node = el("button", className, label);
  node.type = "button";
  node.addEventListener("click", action);
  return node;
}

async function api(url, method = "GET", body) {
  const headers = {};
  const token = localStorage.getItem("token");

  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(
      data?.error || data?.message || `${method} ${url} failed (${res.status}).`
    );
  }

  if (data === null) {
    throw new Error(`${method} ${url} did not return JSON.`);
  }

  if (data.success === false) {
    throw new Error(data.error || data.message || "Request failed.");
  }

  return data;
}

async function loadProducts() {
  const grid = document.getElementById("productGrid");
  const count = document.getElementById("productCount");
  const purchaseFilter = document.getElementById("purchaseFilter");

  try {
    const data = await api("/api/product/retrieve/all");

    if (!Array.isArray(data.products)) {
      throw new Error("The product endpoint did not return a products array.");
    }

    allProducts = data.products.map((product) => ({
      ...product,
      productType: product.productType ?? product.product_type,
      unitPrice: product.unitPrice ?? product.unit_price,
      stockQuantity: product.stockQuantity ?? product.stock_quantity,
      purchasedByMe: product.purchasedByMe ?? product.purchased_by_me,
    }));

    productsLoaded = true;
    filterProducts();

    if (allProducts.every((product) => typeof product.purchasedByMe === "boolean")) {
      purchaseFilter.disabled = false;
    } else {
      showError("Purchase filtering is unavailable. Restart the server with the updated product API.");
    }
  } catch (error) {
    grid.replaceChildren();
    count.textContent = "Products unavailable";
    showError(error.message);
  }
}

function renderProducts(products, purchasedOnly = false) {
  const grid = document.getElementById("productGrid");
  const label = purchasedOnly ? "purchased product" : "product";

  document.getElementById("productCount").textContent =
    `Showing ${products.length} ${label}${products.length === 1 ? "" : "s"}`;

  grid.replaceChildren();

  if (!products.length) {
    const empty = el("div", "no-results");

    empty.append(
      el("h3", "", purchasedOnly ? "No purchased products found" : "No products found"),
      el("p", "", purchasedOnly
        ? "No products from your completed orders match these filters."
        : "Try adjusting your search or filter.")
    );

    grid.append(empty);
    return;
  }

  for (const product of products) {
    const productId = product.id ?? product.product_id;
    const card = el("div", "product-card");
    const image = el("div", "product-image-wrapper");

    image.append(
      el("div", "product-image-placeholder", "🍶"),
      el("span", "product-type-badge", product.productType || "Bottle")
    );

    const body = el("div", "product-body");
    const meta = el("div", "product-meta");
    const stock = Number(product.stockQuantity);
    const stockClass = stock === 0 ? " out" : stock < 20 ? " low" : "";
    const price = Number(product.unitPrice);

    const stockLabel = !Number.isFinite(stock)
      ? "Stock unavailable"
      : stock === 0
        ? "Out of Stock"
        : `${stock} in stock`;

    meta.append(
      el("span", "product-price", Number.isFinite(price) ? `S$${price.toFixed(2)}` : "—"),
      el("span", `product-stock${stockClass}`, stockLabel)
    );

    const panel = el("div", "product-reviews-panel hidden");

    body.append(
      el("div", "product-name", product.name),
      el("div", "product-description", product.description || "No description available."),
      el("div", "product-country", `Made in ${product.country || "N/A"}`),
      meta,
      button("Write a Review", "btn-review", () => goToReview(productId, product.name)),
      button("Reviews", "btn-reviews-toggle", () => toggleProductReviews(productId, panel)),
      panel
    );

    card.append(image, body);
    grid.append(card);
  }
}

async function toggleProductReviews(productId, panel) {
  const opening = panel.classList.contains("hidden");
  panel.classList.toggle("hidden");

  if (!opening || panel.dataset.loaded || panel.dataset.loading) return;

  panel.dataset.loading = "true";
  panel.replaceChildren(el("p", "comment-muted", "Loading reviews..."));

  try {
    const data = await api(`${PRODUCT_REVIEWS_API}/${encodeURIComponent(productId)}`);

    if (!Array.isArray(data.reviews)) {
      throw new Error("The product review endpoint did not return a reviews array.");
    }

    panel.replaceChildren();

    if (!data.reviews.length) {
      panel.append(el("p", "comment-muted", "No reviews yet."));
    }

    for (const review of data.reviews) {
      const reviewId = review.reviewId ?? review.review_id ?? review.id;
      const authorId = review.memberId ?? review.member_id;

      if (reviewId == null || authorId == null) {
        panel.append(el("p", "message error", "A review is missing its ID or author ID."));
        continue;
      }

      const item = el("div", "review-item");
      const heading = el("div", "review-item-header");
      const rating = Math.min(5, Math.max(0, Math.trunc(Number(review.rating) || 0)));
      const stars = "★".repeat(rating) + "☆".repeat(5 - rating);

      heading.append(
        el("strong", "", review.username ?? `Member #${authorId}`),
        el("span", "review-stars", stars)
      );

      const footer = el("div", "review-item-footer");
      const updated = formatDate(review.lastUpdated ?? review.last_updated);

      if (updated) footer.append(el("span", "review-date", updated));

      const comments = el("div", "review-comments-panel");
      comments.append(el("p", "comment-muted", "Loading comments..."));

      item.append(
        heading,
        el("div", "review-item-text", review.reviewText ?? review.review_text ?? ""),
        footer,
        comments
      );

      panel.append(item);
      loadCommentsIntoBox(reviewId, authorId, comments);
    }

    panel.dataset.loaded = "true";
  } catch (error) {
    panel.replaceChildren(el("p", "message error", error.message));
  } finally {
    delete panel.dataset.loading;
  }
}

function formatDate(value) {
  if (typeof value !== "string" && typeof value !== "number") return "";
  if (value === "") return "";

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
}

function buildCommentTree(rows) {
  const nodes = new Map();
  const roots = [];

  for (const row of rows) {
    const commentId = row.commentId ?? row.comment_id;

    if (commentId == null) {
      throw new Error("The comment API returned a row without a comment ID.");
    }

    nodes.set(String(commentId), {
      comment_id: commentId,
      member_id: row.memberId ?? row.member_id,
      username: row.username,
      parent_comment_id: row.parentCommentId ?? row.parent_comment_id ?? null,
      comment_text: row.commentText ?? row.comment_text ?? "",
      created_at: row.createdAt ?? row.created_at,
      likes_count: row.likesCount ?? row.likes_count ?? 0,
      dislikes_count: row.dislikesCount ?? row.dislikes_count ?? 0,
      user_reaction: row.userReaction ?? row.user_reaction ?? null,
      replies: [],
    });
  }

  for (const node of nodes.values()) {
    const parent = node.parent_comment_id == null
      ? null
      : nodes.get(String(node.parent_comment_id));

    if (parent && parent !== node) {
      parent.replies.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

async function loadCommentsIntoBox(reviewId, reviewAuthorId, panel) {
  try {
    const data = await api(`${COMMENT_API}/review/${encodeURIComponent(reviewId)}`);

    if (!Array.isArray(data.comments) || data.viewerId == null) {
      throw new Error("The comment endpoint did not return comments and viewerId.");
    }

    const ctx = {
      reviewId,
      reviewAuthorId: String(reviewAuthorId),
      viewerId: String(data.viewerId),
      panel,
      message: el("div", "message hidden comment-msg"),
      busy: false,
    };

    const content = document.createDocumentFragment();

    if (ctx.viewerId === ctx.reviewAuthorId) {
      content.append(
        el("p", "comment-muted", "You can reply to other members on your review.")
      );
    } else {
      content.append(commentForm(ctx));
    }

    content.append(ctx.message);

    const roots = buildCommentTree(data.comments);

    if (!roots.length) {
      content.append(el("p", "comment-muted", "No comments yet."));
    }

    for (const comment of roots) {
      content.append(renderCommentNode(comment, ctx));
    }

    panel.replaceChildren(content);
  } catch (error) {
    panel.replaceChildren(
      el("p", "message error", error.message),
      button("Retry", "comment-link-btn", () =>
        loadCommentsIntoBox(reviewId, reviewAuthorId, panel)
      )
    );
  }
}

async function changeComment(ctx, url, method, body) {
  if (ctx.busy) return;

  ctx.busy = true;
  ctx.message.className = "message hidden comment-msg";

  try {
    await api(url, method, body);
    await loadCommentsIntoBox(ctx.reviewId, ctx.reviewAuthorId, ctx.panel);
  } catch (error) {
    ctx.message.textContent = error.message;
    ctx.message.className = "message error comment-msg";
  } finally {
    ctx.busy = false;
  }
}

function commentForm(ctx, parentCommentId = null) {
  const form = el("form", "comment-form-row");
  const input = el("input", "comment-input");

  input.type = "text";
  input.placeholder = parentCommentId == null ? "Add a comment..." : "Write a reply...";
  input.setAttribute("aria-label", input.placeholder);

  const submit = el("button", "comment-btn", "Post");
  submit.type = "submit";
  form.append(input, submit);

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    changeComment(ctx, `${COMMENT_API}/create`, "POST", {
      reviewId: ctx.reviewId,
      parentCommentId,
      commentText: input.value,
    });
  });

  return form;
}

function renderCommentNode(comment, ctx, depth = 0) {
  const node = el("div", "comment-node");
  if (depth > 0) node.style.marginLeft = "12px";

  const meta = el("div", "comment-meta");
  meta.append(el("strong", "", comment.username ?? `Member #${comment.member_id}`));

  const created = formatDate(comment.created_at);
  if (created) meta.append(document.createTextNode(` · ${created}`));

  const actions = el("div", "comment-actions");
  const commentId = encodeURIComponent(comment.comment_id);
  const reaction = Number(comment.user_reaction ?? 0);

  function reactionButton(label, value, count) {
    const active = reaction === value;
    const btn = button(
      `${label} ${count ?? 0}`,
      `comment-link-btn${active ? " active" : ""}`,
      () => changeComment(ctx, `${COMMENT_API}/${commentId}/react`, "POST", {
        reaction: value,
      })
    );

    btn.setAttribute("aria-pressed", String(active));
    return btn;
  }

  actions.append(
    reactionButton("Like", 1, comment.likes_count),
    reactionButton("Dislike", -1, comment.dislikes_count)
  );

  const isOwnComment = String(comment.member_id) === ctx.viewerId;
  const isReviewAuthor = ctx.viewerId === ctx.reviewAuthorId;

  const replyForm = !isReviewAuthor || !isOwnComment
    ? commentForm(ctx, comment.comment_id)
    : null;

  if (replyForm) {
    replyForm.classList.add("hidden");

    actions.append(button("Reply", "comment-link-btn", () => {
      replyForm.classList.toggle("hidden");

      if (!replyForm.classList.contains("hidden")) {
        replyForm.querySelector("input").focus();
      }
    }));
  }

  if (isOwnComment) {
    actions.append(button("Delete", "comment-link-btn danger", () =>
      changeComment(ctx, `${COMMENT_API}/delete/${commentId}`, "DELETE")
    ));
  }

  node.append(meta, el("div", "comment-body", comment.comment_text), actions);

  if (replyForm) node.append(replyForm);

  for (const reply of comment.replies) {
    node.append(renderCommentNode(reply, ctx, depth + 1));
  }

  return node;
}

function filterProducts() {
  if (!productsLoaded) return;

  const search = document.getElementById("searchInput").value.trim().toLowerCase();
  const category = document.getElementById("categoryFilter").value;
  const purchasedOnly = document.getElementById("purchaseFilter").value === "purchased";
  const sort = document.getElementById("sortFilter").value;

  const filtered = allProducts.filter((product) => {
    const matchesText =
      String(product.name ?? "").toLowerCase().includes(search) ||
      String(product.description ?? "").toLowerCase().includes(search);

    return matchesText
      && (!category || product.productType === category)
      && (!purchasedOnly || product.purchasedByMe === true);
  });

  if (sort === "price-asc") filtered.sort((a, b) => a.unitPrice - b.unitPrice);
  if (sort === "price-desc") filtered.sort((a, b) => b.unitPrice - a.unitPrice);

  if (sort === "name-asc") {
    filtered.sort((a, b) => String(a.name ?? "").localeCompare(b.name ?? ""));
  }

  renderProducts(filtered, purchasedOnly);
}

function goToReview(productId, productName) {
  localStorage.setItem("selectedProductId", productId);
  localStorage.setItem("selectedProductName", productName ?? "");
  window.location.href = "/review/create";
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}

function showError(message) {
  const node = document.getElementById("message");
  node.textContent = message;
  node.className = "message error";
}