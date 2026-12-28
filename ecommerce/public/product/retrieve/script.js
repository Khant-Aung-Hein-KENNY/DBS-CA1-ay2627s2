let allProducts = [];

const PRODUCT_REVIEWS_API = "/api/product/review/product";
const COMMENT_API = "/api/comment";

document.addEventListener("DOMContentLoaded", () => {
  const username = localStorage.getItem("username") || "User";
  document.getElementById("navUsername").textContent = username;

  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }
  loadProducts();
});

function getCurrentMemberId() {
  const token = localStorage.getItem("token");
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return payload.member_id ?? payload.id ?? null;
  } catch {
    return null;
  }
}

async function createComment(reviewId, parentCommentId = null, reviewAuthorId = null) {
  const token = localStorage.getItem("token");
  const msgEl = document.getElementById(`commentMsg-${reviewId}`);
  const input = parentCommentId
    ? document.getElementById(`replyInput-${reviewId}-${parentCommentId}`)
    : document.getElementById(`commentInput-${reviewId}`);
  const commentText = input ? input.value : "";

  try {
    const res = await fetch(`${COMMENT_API}/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reviewId, parentCommentId, commentText }),
    });
    const data = await res.json();
    if (!res.ok) {
      if (msgEl) {
        msgEl.textContent = data.error || data.message || "Failed to post comment.";
        msgEl.className = "message error comment-msg";
      }
      return;
    }
    await loadCommentsIntoBox(reviewId, reviewAuthorId);
  } catch {
    if (msgEl) {
      msgEl.textContent = "Network error while posting comment.";
      msgEl.className = "message error comment-msg";
    }
  }
}

async function deleteComment(commentId, reviewId = null, reviewAuthorId = null) {
  const token = localStorage.getItem("token");
  const msgEl = reviewId ? document.getElementById(`commentMsg-${reviewId}`) : null;

  try {
    const res = await fetch(`${COMMENT_API}/delete`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ commentId }),
    });
    const data = await res.json();
    if (!res.ok) {
      if (msgEl) {
        msgEl.textContent = data.error || data.message || "Failed to delete comment.";
        msgEl.className = "message error comment-msg";
      }
      return;
    }
    if (reviewId) {
      await loadCommentsIntoBox(reviewId, reviewAuthorId);
    }
  } catch {
    if (msgEl) {
      msgEl.textContent = "Network error while deleting comment.";
      msgEl.className = "message error comment-msg";
    }
  }
}

async function loadProducts() {
  const token = localStorage.getItem("token");
  try {
    const res = await fetch("/api/product/retrieve/all", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (data.success) {
      allProducts = data.products;
      renderProducts(allProducts);
    } else {
      showError(data.message);
    }
  } catch (err) {
    showError("Failed to load products. Please try again.");
  }
}

function renderProducts(products) {
  const grid = document.getElementById("productGrid");
  const countEl = document.getElementById("productCount");

  countEl.textContent = `Showing ${products.length} product${products.length !== 1 ? "s" : ""}`;

  if (products.length === 0) {
    grid.innerHTML = `
      <div class="no-results">
        <div class="no-results-icon">🔍</div>
        <h3>No products found</h3>
        <p>Try adjusting your search or filter.</p>
      </div>`;
    return;
  }

  grid.innerHTML = products.map((p) => {
    const stockClass = p.stockQuantity === 0 ? "out" : p.stockQuantity < 20 ? "low" : "";
    const stockLabel = p.stockQuantity === 0 ? "Out of Stock" : `${p.stockQuantity} in stock`;
    return `
      <div class="product-card">
        <div class="product-image-wrapper">
          <div class="product-image-placeholder">🍶</div>
          <span class="product-type-badge">${p.productType || "Bottle"}</span>
        </div>
        <div class="product-body">
          <div class="product-name">${p.name}</div>
          <div class="product-description">${p.description || "No description available."}</div>
          <div class="product-country">🌏 Made in ${p.country || "N/A"}</div>
          <div class="product-meta">
            <span class="product-price">S$${parseFloat(p.unitPrice).toFixed(2)}</span>
            <span class="product-stock ${stockClass}">${stockLabel}</span>
          </div>
          <button class="btn-review" onclick="goToReview(${p.id}, '${encodeURIComponent(p.name)}')">
            ✍️ Write a Review
          </button>
          <button type="button" class="btn-reviews-toggle" onclick="toggleProductReviews(${p.id})">
            Reviews
          </button>
          <div id="productReviews-${p.id}" class="product-reviews-panel hidden"></div>
        </div>
      </div>`;
  }).join("");
}

async function toggleProductReviews(productId) {
  const panel = document.getElementById(`productReviews-${productId}`);
  if (!panel) return;

  const isOpening = panel.classList.contains("hidden");
  panel.classList.toggle("hidden");
  if (!isOpening || panel.dataset.loaded === "true") return;

  panel.innerHTML = `<p class="comment-muted">Loading reviews...</p>`;

  try {
    const res = await fetch(`${PRODUCT_REVIEWS_API}/${productId}`);
    const data = await res.json();
    const reviews = data.reviews || [];

    if (!reviews.length) {
      panel.innerHTML = `<p class="comment-muted">No reviews yet.</p>`;
      panel.dataset.loaded = "true";
      return;
    }

    panel.innerHTML = reviews.map((rev) => {
      const reviewId = rev.review_id ?? rev.id;
      const authorId = rev.member_id;
      const username = rev.username ?? `Member #${authorId}`;
      const rating = Number(rev.rating) || 0;
      const stars = "★".repeat(rating) + "☆".repeat(Math.max(0, 5 - rating));
      const updated = rev.last_updated ? new Date(rev.last_updated).toLocaleString() : "";

      return `
        <div class="review-item">
          <div class="review-item-header">
            <strong>${username}</strong>
            <span class="review-stars">${stars}</span>
          </div>
          <div class="review-item-text">${rev.review_text}</div>
          <div class="review-item-footer">
            <span class="review-date">${updated}</span>
            <button type="button" class="btn-comments-toggle" onclick="toggleReviewComments(${reviewId}, ${authorId})">
              Comments
            </button>
          </div>
          <div id="reviewComments-${reviewId}" class="review-comments-panel hidden"></div>
        </div>
      `;
    }).join("");

    panel.dataset.loaded = "true";
  } catch {
    panel.innerHTML = `<p class="comment-muted">Failed to load reviews.</p>`;
  }
}

async function toggleReviewComments(reviewId, reviewAuthorId) {
  const panel = document.getElementById(`reviewComments-${reviewId}`);
  if (!panel) return;

  const isOpening = panel.classList.contains("hidden");
  panel.classList.toggle("hidden");
  if (!isOpening) return;

  await loadCommentsIntoBox(reviewId, reviewAuthorId);
}

function buildCommentTree(rows) {
  const map = new Map();
  const roots = [];
  rows.forEach((row) => map.set(row.comment_id, { ...row, replies: [] }));
  rows.forEach((row) => {
    const node = map.get(row.comment_id);
    if (row.parent_comment_id && map.has(row.parent_comment_id)) {
      map.get(row.parent_comment_id).replies.push(node);
    } else {
      roots.push(node);
    }
  });
  return roots;
}

function renderCommentNodes(nodes, reviewId, reviewAuthorId, currentMemberId, depth = 0) {
  if (!nodes.length) return "";
  return nodes.map((c) => {
    const canDelete = currentMemberId && Number(c.member_id) === Number(currentMemberId);
    const created = c.created_at ? new Date(c.created_at).toLocaleString() : "";
    return `
      <div class="comment-node" style="margin-left:${depth * 12}px;">
        <div class="comment-meta"><strong>${c.username}</strong> · ${created}</div>
        <div class="comment-body">${c.comment_text}</div>
        <div class="comment-actions">
          <button type="button" class="comment-link-btn" onclick="toggleReplyForm(${reviewId}, ${c.comment_id})">Reply</button>
          ${canDelete ? `<button type="button" class="comment-link-btn danger" onclick="deleteComment(${c.comment_id}, ${reviewId}, ${reviewAuthorId})">Delete</button>` : ""}
        </div>
        <div id="replyForm-${reviewId}-${c.comment_id}" class="comment-form-row hidden" style="margin-top:4px;">
          <input type="text" id="replyInput-${reviewId}-${c.comment_id}" class="comment-input" placeholder="Write a reply..."/>
          <button type="button" class="comment-btn" onclick="createComment(${reviewId}, ${c.comment_id}, ${reviewAuthorId})">Post</button>
        </div>
        ${renderCommentNodes(c.replies, reviewId, reviewAuthorId, currentMemberId, depth + 1)}
      </div>
    `;
  }).join("");
}

async function loadCommentsIntoBox(reviewId, reviewAuthorId) {
  const panel = document.getElementById(`reviewComments-${reviewId}`);
  if (!panel) return;

  try {
    const res = await fetch(`${COMMENT_API}/retrieve/${reviewId}`);
    const data = await res.json();
    const currentMemberId = getCurrentMemberId();
    const tree = buildCommentTree(data.comments || []);
    const isAuthor = currentMemberId && Number(reviewAuthorId) === Number(currentMemberId);

    const topLevelForm = isAuthor
      ? `<p class="comment-muted">Review author: reply to other members' comments below.</p>`
      : `
        <div class="comment-form-row">
          <input type="text" id="commentInput-${reviewId}" class="comment-input" placeholder="Add a comment..."/>
          <button type="button" class="comment-btn" onclick="createComment(${reviewId}, null, ${reviewAuthorId})">Post</button>
        </div>
      `;

    panel.innerHTML = `
      ${topLevelForm}
      <div id="commentMsg-${reviewId}" class="message hidden comment-msg"></div>
      ${renderCommentNodes(tree, reviewId, reviewAuthorId, currentMemberId) || `<p class="comment-muted">No comments yet.</p>`}
    `;
  } catch {
    panel.innerHTML = `<p class="comment-muted">Failed to load comments.</p>`;
  }
}

function toggleReplyForm(reviewId, parentCommentId) {
  const form = document.getElementById(`replyForm-${reviewId}-${parentCommentId}`);
  if (form) form.classList.toggle("hidden");
}

function filterProducts() {
  const search = document.getElementById("searchInput").value.toLowerCase();
  const category = document.getElementById("categoryFilter").value;
  const sort = document.getElementById("sortFilter").value;

  let filtered = allProducts.filter((p) => {
    const matchSearch =
      p.name.toLowerCase().includes(search) ||
      (p.description && p.description.toLowerCase().includes(search));
    const matchCategory = !category || p.productType === category;
    return matchSearch && matchCategory;
  });

  if (sort === "price-asc") filtered.sort((a, b) => a.unitPrice - b.unitPrice);
  else if (sort === "price-desc") filtered.sort((a, b) => b.unitPrice - a.unitPrice);
  else if (sort === "name-asc") filtered.sort((a, b) => a.name.localeCompare(b.name));

  renderProducts(filtered);
}

function goToReview(productId, productName) {
  localStorage.setItem("selectedProductId", productId);
  localStorage.setItem("selectedProductName", decodeURIComponent(productName));
  window.location.href = "/review/create";
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}

function showError(msg) {
  const el = document.getElementById("message");
  el.textContent = msg;
  el.className = "message error";
}