const REVIEW_API = "/api/product/review";
const COMMENT_API = "/api/product/comment";

let reviews = [];

document.addEventListener("DOMContentLoaded", () => {
  if (!localStorage.getItem("token")) {
    window.location.replace("/auth/login");
    return;
  }

  document.getElementById("navUsername").textContent =
    localStorage.getItem("username") || "User";

  document.getElementById("logoutButton").addEventListener("click", () => {
    localStorage.clear();
    window.location.replace("/auth/login");
  });

  document.getElementById("reviewFilter").addEventListener("change", renderReviews);
  document.getElementById("reviewSort").addEventListener("change", renderReviews);

  loadReviews();
});

function el(tag, className = "", text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function button(label, className, onClick) {
  const node = el("button", className, label);
  node.type = "button";
  node.addEventListener("click", onClick);
  return node;
}

function setMessage(text, isError = false) {
  const message = document.getElementById("message");
  message.textContent = text;
  message.className = isError ? "mr-notice mr-error" : "mr-notice";
  message.hidden = !text;
}

async function request(url, method = "GET", body) {
  const headers = {
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || data?.success === false) {
    throw new Error(
      data?.error || data?.message || `Request failed (${response.status}).`
    );
  }

  return data;
}

function validDate(...values) {
  for (const value of values) {
    if (typeof value !== "string" && typeof value !== "number") continue;
    if (value === "") continue;

    const date = new Date(value);
    if (Number.isFinite(date.getTime())) return date;
  }

  return null;
}

function normalizeReview(row, index) {
  const id = Number(row.reviewId ?? row.review_id ?? row.reviewid ?? row.id);

  if (!Number.isSafeInteger(id) || id < 1) {
    throw new Error("The review list returned an invalid review ID.");
  }

  const productId = row.productId ?? row.product_id ?? row.productid ?? "?";

  return {
    id,
    index,
    productName:
      row.productName ??
      row.product_name ??
      row.productname ??
      `Product #${productId}`,
    text: row.reviewText ?? row.review_text ?? row.reviewtext ?? "",
    rating: Math.max(0, Math.min(5, Math.trunc(Number(row.rating) || 0))),
    date: validDate(
      row.lastUpdated,
      row.last_updated,
      row.lastupdated,
      row.createdAt,
      row.created_at,
      row.createdat
    ),
    comments: null,
    commentsError: "",
    open: false,
  };
}

function normalizeComment(row) {
  const id = row.commentId ?? row.comment_id;

  if (id == null) {
    throw new Error("The comment API returned a missing comment ID.");
  }

  const parentId = row.parentCommentId ?? row.parent_comment_id;

  return {
    id: String(id),
    parentId: parentId == null ? null : String(parentId),
    username: row.username ?? "Member",
    text: row.commentText ?? row.comment_text ?? "",
    date: validDate(row.createdAt, row.created_at),
    likes: Number(row.likesCount ?? row.likes_count) || 0,
    dislikes: Number(row.dislikesCount ?? row.dislikes_count) || 0,
    replies: [],
  };
}

async function loadThread(review) {
  try {
    const data = await request(`${COMMENT_API}/review/${review.id}`);

    if (!Array.isArray(data?.comments)) {
      throw new Error("The API did not return a comments list.");
    }

    review.comments = data.comments.map(normalizeComment);
    review.commentsError = "";
  } catch (error) {
    review.comments = null;
    review.commentsError = error.message;
  }
}

async function loadReviews() {
  setMessage("Loading your reviews and comments…");

  try {
    const data = await request(`${REVIEW_API}/retrieve/all`);

    if (!Array.isArray(data?.reviews)) {
      throw new Error("The API did not return a reviews list.");
    }

    reviews = data.reviews.map(normalizeReview);
    await Promise.all(reviews.map(loadThread));

    setMessage("");
    renderReviews();
    return true;
  } catch (error) {
    setMessage(error.message, true);
    return false;
  }
}

function reactionTotal(review, key) {
  return review.comments?.reduce((total, comment) => total + comment[key], 0) ?? 0;
}

function compareRecent(a, b) {
  if (a.date && b.date) {
    return b.date.getTime() - a.date.getTime() || a.index - b.index;
  }

  if (a.date) return -1;
  if (b.date) return 1;
  return a.index - b.index;
}

function renderReviews() {
  const filter = document.getElementById("reviewFilter").value;
  const sort = document.getElementById("reviewSort").value;
  const container = document.getElementById("reviewsContainer");
  const count = document.getElementById("reviewCount");

  const visible = reviews.filter((review) => {
    if (filter === "with-comments") return (review.comments?.length ?? 0) > 0;
    if (filter === "without-comments") return review.comments?.length === 0;
    return true;
  });

  visible.sort((a, b) => {
    if (sort === "likes" || sort === "dislikes") {
      if ((a.comments === null) !== (b.comments === null)) {
        return a.comments === null ? 1 : -1;
      }

      const difference = reactionTotal(b, sort) - reactionTotal(a, sort);
      if (difference) return difference;
    }

    return compareRecent(a, b);
  });

  const unavailable = reviews.filter((review) => review.comments === null).length;
  count.textContent = `${visible.length} of ${reviews.length} reviews`;

  if (filter !== "all" && unavailable) {
    count.textContent += ` · ${unavailable} with unavailable comments excluded`;
  }

  container.replaceChildren();

  if (!visible.length) {
    container.append(el("p", "mr-muted", "No reviews match this filter."));
    return;
  }

  for (const review of visible) {
    container.append(renderCard(review));
  }
}

function buildThread(comments) {
  const nodes = new Map(
    comments.map((comment) => [comment.id, { ...comment, replies: [] }])
  );
  const roots = [];

  for (const node of nodes.values()) {
    const parent = nodes.get(node.parentId);

    if (parent && parent !== node) {
      parent.replies.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

function renderComment(comment) {
  const node = el("div", "mr-comment");
  node.append(el("strong", "", comment.username));

  if (comment.date) {
    node.append(el("span", "mr-muted", ` · ${comment.date.toLocaleString()}`));
  }

  node.append(
    el("p", "", comment.text),
    el("span", "mr-muted", `${comment.likes} likes · ${comment.dislikes} dislikes`)
  );

  for (const reply of comment.replies) {
    node.append(renderComment(reply));
  }

  return node;
}

function renderCard(review) {
  const card = el("article", "mr-card");
  const heading = el("div", "mr-heading");

  heading.append(
    el("h2", "", review.productName),
    el("span", "mr-muted", `Review #${review.id}`)
  );

  const stars = el(
    "p",
    "mr-stars",
    "★".repeat(review.rating) + "☆".repeat(5 - review.rating)
  );
  stars.setAttribute("aria-label", `${review.rating} out of 5 stars`);

  card.append(heading, stars, el("p", "mr-text", review.text));

  if (review.date) {
    card.append(el("p", "mr-muted", `Updated ${review.date.toLocaleString()}`));
  }

  const thread = el("details", "mr-thread");
  thread.open = review.open;

  thread.addEventListener("toggle", () => {
    review.open = thread.open;
  });

  if (review.comments === null) {
    thread.append(
      el("summary", "", "Comments unavailable"),
      el("p", "mr-notice mr-error", review.commentsError)
    );

    const retry = button("Retry comments", "mr-btn", async () => {
      retry.disabled = true;
      await loadThread(review);
      renderReviews();
    });

    thread.append(retry);
  } else {
    thread.append(
      el(
        "summary",
        "",
        `Comments (${review.comments.length}) · ` +
          `${reactionTotal(review, "likes")} likes · ` +
          `${reactionTotal(review, "dislikes")} dislikes`
      )
    );

    if (!review.comments.length) {
      thread.append(el("p", "mr-notice", "No comments yet."));
    }

    for (const comment of buildThread(review.comments)) {
      thread.append(renderComment(comment));
    }
  }

  const actions = el("div", "mr-actions");

  const update = button("Update", "mr-btn", () => {
    if (typeof window.openUpdateReview !== "function") {
      setMessage("The update dialog did not load. Check the update script tag.", true);
      return;
    }

    window.openUpdateReview(review);
  });

  update.disabled = review.comments === null || review.comments.length > 0;

  const remove = button("Delete review", "mr-btn mr-delete", () => {
    if (typeof window.openDeleteReview !== "function") {
      setMessage("The delete dialog did not load. Check the delete script tag.", true);
      return;
    }

    window.openDeleteReview(review);
  });

  actions.append(update, remove);
  card.append(thread, actions);

  if (review.comments === null) {
    card.append(
      el("p", "mr-notice", "Update is unavailable until comments are checked.")
    );
  } else if (review.comments.length) {
    card.append(
      el("p", "mr-notice", "This review cannot be edited because it has comments.")
    );
  }

  return card;
}