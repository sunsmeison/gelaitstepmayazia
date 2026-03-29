const BASE = "https://api.everrest.educata.dev";
const BASE_URL = "https://api.everrest.educata.dev/shop";
const PAGE_SIZE = 12;

let allProducts = [];
let filtered = [];
let currentPage = 1;
let activeCategory = "all";
let searchQuery = "";
let sortMode = "";
let token = sessionStorage.getItem("access_token") || null;

function authHeaders() {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}


async function signIn() {
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;
  document.getElementById("login-error").textContent = "";

  const res = await fetch(`${BASE}/auth/sign_in`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();

  if (res.ok) {
    token = data.access_token;
    sessionStorage.setItem("access_token", token);
    document.getElementById("login-overlay").classList.remove("open");
    await loadSession();
  } else {
    document.getElementById("login-error").textContent =
      data.message || "Invalid email or password.";
  }
}

async function loadSession() {
  if (!token) return;
  const res = await fetch(`${BASE}/auth`, { headers: authHeaders() });
  if (!res.ok) {
    signOut();
    return;
  }
  const user = await res.json();
  setProfile(user);
}

function setProfile(user) {
  document.getElementById("pfp").src =
    user.avatar ||
    `https://api.dicebear.com/7.x/pixel-art/svg?seed=${user.firstName}`;
  document.getElementById("profile-name").textContent =
    `${user.firstName} ${user.lastName}`;
}

function signOut() {
  token = null;
  sessionStorage.removeItem("access_token");
  document.getElementById("pfp").src = "34AD2.jpg";
  document.getElementById("profile-name").textContent = "Guest";
}


async function addToCart(productId) {
  const id = String(productId).trim();

  if (!token) {
    document.getElementById("login-overlay").classList.add("open");
    return;
  }

  const btn = document.getElementById("addToCart");
  btn.disabled = true;
  btn.textContent = "Adding...";

  try {
    const cartRes = await fetch(`${BASE}/shop/cart`, {
      headers: authHeaders(),
    });
    const cartExists = cartRes.ok;
    const cart = cartExists ? await cartRes.json() : null;
    const existing = cart?.products?.find((i) => String(i.productId) === id);
    const newQty = (existing?.quantity ?? 0) + 1;

    const method = cartExists ? "PATCH" : "POST";

    const res = await fetch(`${BASE}/shop/cart/product`, {
      method,
      headers: authHeaders(),
      body: JSON.stringify({ id, quantity: newQty }),
    });

    if (res.ok) {
      btn.textContent = "✓ Added!";
      btn.style.background = "#34a853";
    } else {
      const data = await res.json();
      console.error("Cart error:", data);
      btn.textContent = data.errorKeys?.includes(
        "errors.not_enough_stock_to_purchase",
      )
        ? "Out of Stock"
        : data.message || "Failed";
      btn.style.background = "#ea4335";
    }
  } catch (err) {
    console.error("Cart fetch error:", err);
    btn.textContent = "Error";
    btn.style.background = "#ea4335";
  }

  setTimeout(() => {
    btn.textContent = "ADD TO CART";
    btn.style.background = "";
    btn.disabled = false;
  }, 2000);
}


async function rateProduct(productId, rating) {
  const id = String(productId).trim();

  if (!token) {
    document.getElementById("rating-message").style.color = "#ff4d4d";
    document.getElementById("rating-message").textContent =
      "You must be signed in to rate.";
    return;
  }

  const res = await fetch(`${BASE}/shop/products/rate`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ productId: id, rate: rating }),
  });
  const data = await res.json();

  if (res.ok) {
    document.getElementById("rating-message").style.color = "#6ddc6d";
    document.getElementById("rating-message").textContent =
      `Thanks! You rated this ${rating}/5.`;
  } else {
    document.getElementById("rating-message").style.color = "#ff4d4d";
    document.getElementById("rating-message").textContent =
      data.message || "Rating failed.";
  }
}

function setupStars(productId) {
  const id = String(productId).trim();
  let selected = 0;
  document.getElementById("rating-message").textContent = "";

  document.querySelectorAll(".star").forEach((star) => {
    const val = Number(star.dataset.value);
    star.style.color = "#444";

    star.onmouseenter = () => {
      document.querySelectorAll(".star").forEach((s) => {
        s.style.color = Number(s.dataset.value) <= val ? "#fbbc05" : "#444";
      });
    };

    star.onmouseleave = () => {
      document.querySelectorAll(".star").forEach((s) => {
        s.style.color =
          Number(s.dataset.value) <= selected ? "#fbbc05" : "#444";
      });
    };

    star.onclick = () => {
      selected = val;
      document.querySelectorAll(".star").forEach((s) => {
        s.style.color =
          Number(s.dataset.value) <= selected ? "#fbbc05" : "#444";
      });
      rateProduct(id, selected);
    };
  });
}


async function fetchAll() {
  showSkeletons();
  let page = 1,
    results = [];
  while (true) {
    const res = await fetch(
      `${BASE_URL}/products/all?page_index=${page}&page_size=30`,
    );
    const data = await res.json();
    results.push(...data.products);
    if (results.length >= data.total) break;
    page++;
  }
  return results;
}

function showSkeletons() {
  document.getElementById("grid").innerHTML = Array.from(
    { length: 8 },
    () => `<div class="skel-card skeleton"></div>`,
  ).join("");
}


function buildFilters() {
  const cats = [...new Set(allProducts.map((p) => p.category.name))];
  const bar = document.getElementById("filters");

  // Wire up the hardcoded "All" button in the HTML
  const allBtn = bar.querySelector('[data-cat="all"]');
  if (allBtn) allBtn.onclick = () => setCategory("all");

  cats.forEach((cat) => {
    const btn = document.createElement("button");
    btn.className = "filter-btn";
    btn.dataset.cat = cat;
    btn.textContent = cat;
    btn.onclick = () => setCategory(cat);
    bar.appendChild(btn);
  });
  document.getElementById("stat-total").textContent = allProducts.length;
  document.getElementById("stat-brands").textContent = new Set(
    allProducts.map((p) => p.brand),
  ).size;
  document.getElementById("stat-cats").textContent = cats.length;
}

function setCategory(cat) {
  activeCategory = cat;
  currentPage = 1;

  if (cat === "all") {
    searchQuery = "";
    sortMode = "";
    document.getElementById("search").value = "";
    document.getElementById("sort").value = "";
  }

  document.querySelectorAll(".filter-btn")
    .forEach((b) => b.classList.toggle("active", b.dataset.cat === cat));
  applyFilters();
}

async function applyFilters() {
  let list;

  if (searchQuery) {
    showSkeletons();
    try {
      const res = await fetch(`${BASE_URL}/products/search?keywords=${encodeURIComponent(searchQuery)}`);
      const data = await res.json();
      list = data.products || [];
    } catch (err) {
      console.error("Search error:", err);
      list = [];
    }
  } else {
    list = [...allProducts];
  }

  if (activeCategory !== "all")
    list = list.filter((p) => p.category.name === activeCategory);
  if (sortMode === "price-asc")
    list.sort((a, b) => a.price.current - b.price.current);
  else if (sortMode === "price-desc")
    list.sort((a, b) => b.price.current - a.price.current);
  else if (sortMode === "rating")
    list.sort((a, b) => b.rating - a.rating);
  else if (sortMode === "discount")
    list.sort((a, b) => b.price.discountPercentage - a.price.discountPercentage);

  filtered = list;
  renderPage();
}


function renderPage() {
  const start = (currentPage - 1) * PAGE_SIZE;
  const page = filtered.slice(start, start + PAGE_SIZE);
  const grid = document.getElementById("grid");

  if (!page.length) {
    grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><h3>No products found</h3><p>Try a different filter or search term.</p></div>`;
    document.getElementById("Pages").innerHTML = "";
    return;
  }

  grid.innerHTML = page
    .map((p, i) => {
      const id = String(p._id).trim();
      const disc = p.price.discountPercentage > 0;
      const inStock = p.stock > 0;
      return `
      <div class="card" style="animation-delay:${i * 40}ms" onclick="openModal('${id}')">
        <img class="card-img" src="${p.thumbnail}" alt="${p.title}" referrerpolicy="no-referrer"/>
        <div class="card-body">
          <div class="card-meta">
            <span class="card-brand">${p.brand}</span>
            <span class="card-rating">★ ${p.rating ? p.rating.toFixed(1) : "N/A"}</span>
          </div>
          <div class="card-title">${p.title}</div>
          <div class="card-footer">
            <div class="price-block">
              <span class="price-current">${p.price.current.toLocaleString()} ${p.price.currency}</span>
              ${disc ? `<span class="price-original">${p.price.beforeDiscount.toLocaleString()}</span><span class="badge-discount">-${Math.round(p.price.discountPercentage)}%</span>` : ""}
            </div>
            <span class="stock-badge ${inStock ? "in-stock" : "out-stock"}">${inStock ? `${p.stock > 99 ? "99+" : p.stock} left` : "Out"}</span>
          </div>
        </div>
      </div>`;
    })
    .join("");

  renderPages();
}

function renderPages() {
  const total = Math.ceil(filtered.length / PAGE_SIZE);
  const el = document.getElementById("Pages");
  if (total <= 1) {
    el.innerHTML = "";
    return;
  }

  let html = `<button class="page-btn" onclick="goPage(${currentPage - 1})" ${currentPage === 1 ? "disabled" : ""}>‹</button>`;
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || Math.abs(i - currentPage) <= 1) {
      html += `<button class="page-btn ${i === currentPage ? "active" : ""}" onclick="goPage(${i})">${i}</button>`;
    } else if (Math.abs(i - currentPage) === 2) {
      html += `<span style="color:var(--muted);padding:0 0.25rem">…</span>`;
    }
  }
  html += `<button class="page-btn" onclick="goPage(${currentPage + 1})" ${currentPage === total ? "disabled" : ""}>›</button>`;
  el.innerHTML = html;
}

function goPage(n) {
  currentPage = n;
  renderPage();
  window.scrollTo({ top: 0, behavior: "smooth" });
}


function openModal(id) {
  const cleanId = String(id).trim();
  const p = allProducts.find((x) => String(x._id).trim() === cleanId)
         || filtered.find((x) => String(x._id).trim() === cleanId);
  if (!p) return;

  document.getElementById("modal-main-img").src = p.thumbnail;
  document.getElementById("modal-title").textContent = p.title;
  document.getElementById("modal-desc").textContent = p.description;

  const disc = p.price.discountPercentage > 0;
  document.getElementById("modal-price").innerHTML = `
    <span class="big">${p.price.current.toLocaleString()} ${p.price.currency}</span>
    ${disc ? `<span class="orig">${p.price.beforeDiscount.toLocaleString()}</span><span class="disc">-${Math.round(p.price.discountPercentage)}%</span>` : ""}
  `;

  document.getElementById("modal-specs").innerHTML = `
    <div class="spec"><div class="spec-label">Brand</div><div class="spec-value">${p.brand}</div></div>
    <div class="spec"><div class="spec-label">Category</div><div class="spec-value">${p.category.name}</div></div>
    <div class="spec"><div class="spec-label">Rating</div><div class="spec-value">★ ${p.rating ? p.rating.toFixed(2) : "N/A"}</div></div>
    <div class="spec"><div class="spec-label">Warranty</div><div class="spec-value">${p.warranty} month${p.warranty !== 1 ? "s" : ""}</div></div>
    <div class="spec"><div class="spec-label">Stock</div><div class="spec-value">${p.stock > 0 ? p.stock + " units" : "Out of stock"}</div></div>
    <div class="spec"><div class="spec-label">Released</div><div class="spec-value">${new Date(p.issueDate).getFullYear()}</div></div>
  `;

  const imgs = [p.thumbnail, ...(p.images || [])];
  document.getElementById("modal-thumbs").innerHTML = imgs
    .map(
      (src, i) => `
    <img class="thumb ${i === 0 ? "active" : ""}" src="${src}" onclick="switchImg(this, '${src}')" referrerpolicy="no-referrer"/>
  `,
    )
    .join("");

  setupStars(cleanId);

  const btn = document.getElementById("addToCart");
  btn.textContent = "ADD TO CART";
  btn.style.background = "";
  btn.disabled = false;
  btn.onclick = () => addToCart(cleanId);

  document.getElementById("modal-overlay").classList.add("open");
  document.body.style.overflow = "hidden";
}

function switchImg(el, src) {
  document.getElementById("modal-main-img").src = src;
  document
    .querySelectorAll(".thumb")
    .forEach((t) => t.classList.remove("active"));
  el.classList.add("active");
}

function closeModal() {
  document.getElementById("modal-overlay").classList.remove("open");
  document.body.style.overflow = "";
}


window.addEventListener("DOMContentLoaded", async () => {
  document.getElementById("pfp").addEventListener("click", () => {
    if (token) {
      signOut();
    } else {
      document.getElementById("login-overlay").classList.add("open");
    }
  });

  document.getElementById("x").addEventListener("click", () => {
    document.getElementById("login-overlay").classList.remove("open");
  });

  document.getElementById("login-overlay").addEventListener("click", (e) => {
    if (e.target === e.currentTarget)
      document.getElementById("login-overlay").classList.remove("open");
  });

  document.getElementById("login-submit-btn").addEventListener("click", signIn);

  document.getElementById("login-password").addEventListener("keydown", (e) => {
    if (e.key === "Enter") signIn();
  });

  document.getElementById("modal-close").addEventListener("click", closeModal);

  document.getElementById("modal-overlay").addEventListener("click", (e) => {
    if (e.target === e.currentTarget) closeModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  document.getElementById("search").addEventListener("input", (e) => {
    searchQuery = e.target.value;
    currentPage = 1;
    applyFilters();
  });

  document.getElementById("sort").addEventListener("change", (e) => {
    sortMode = e.target.value;
    currentPage = 1;
    applyFilters();
  });

  await loadSession();
  allProducts = await fetchAll();
  buildFilters();
  applyFilters();
});
