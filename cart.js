const BASE = "https://api.everrest.educata.dev";
const BASE_URL = "https://api.everrest.educata.dev/shop";
let token = sessionStorage.getItem("access_token") || null;
let allProducts = [];

function authHeaders() {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

async function loadSession() {
  if (!token) {
    showNotLoggedIn();
    return;
  }
  const res = await fetch(`${BASE}/auth`, { headers: authHeaders() });
  if (!res.ok) {
    showNotLoggedIn();
    return;
  }
  const user = await res.json();
  document.getElementById("pfp").src =
    user.avatar || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${user.firstName}`;
  document.getElementById("profile-name").textContent = `${user.firstName} ${user.lastName}`;

  await fetchAllProducts();
  await fetchCart();
}

function showNotLoggedIn() {
  document.getElementById("cart-container").innerHTML = `
    <div class="empty-cart">
      <p>You must be signed in to view your cart.</p>
      <button onclick="window.location.href='index.html'">Go to Shop</button>
    </div>
  `;
}

async function fetchAllProducts() {
  let page = 1, results = [];
  while (true) {
    const res = await fetch(`${BASE_URL}/products/all?page_index=${page}&page_size=30`);
    const data = await res.json();
    results.push(...data.products);
    if (results.length >= data.total) break;
    page++;
  }
  allProducts = results;
}

async function fetchCart() {
  const res = await fetch(`${BASE}/shop/cart`, { headers: authHeaders() });
  if (!res.ok) {
    document.getElementById("cart-container").innerHTML = `
      <div class="empty-cart">
        <p>Your cart is empty.</p>
        <button onclick="window.location.href='index.html'">Browse Products</button>
      </div>
    `;
    return;
  }
  const data = await res.json();
  renderCart(data);
}

async function updateQuantity(productId, quantity) {
  const id = String(productId).trim();
  if (quantity < 1) {
    await removeFromCart(id);
    return;
  }
  const res = await fetch(`${BASE}/shop/cart/product`, {
    method: "PATCH",
    headers: authHeaders(),
    body: JSON.stringify({ id, quantity }),
  });
  if (res.ok) await fetchCart();
}

async function removeFromCart(productId) {
  const id = String(productId).trim();
  const res = await fetch(`${BASE}/shop/cart/product`, {
    method: "DELETE",
    headers: authHeaders(),
    body: JSON.stringify({ id }),
  });
  if (res.ok) await fetchCart();
}

// --- CHECKOUT LOGIC WITH SUCCESS MESSAGE ---
document.addEventListener('click', async (e) => {
  if (e.target && e.target.classList.contains('checkout-btn')) {
    const res = await fetch(`${BASE}/shop/cart/checkout`, { 
      method: "POST", 
      headers: authHeaders() 
    });

    if (res.ok) {
      const page = document.querySelector('.cart-page');
      page.style.display = "block"; 
      page.innerHTML = `
        <div style="text-align: center; padding: 80px 20px; background: white; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <div style="font-size: 60px; color: #febd69; margin-bottom: 20px;">🚚</div>
          <h1 style="font-size: 32px; color: #131921;">Your items have been shipped!</h1>
          <p style="font-size: 18px; color: #555; margin: 15px 0 30px;">Thank you for shopping with Step Shop. Your order is on the way.</p>
          <button onclick="window.location.href='index.html'" 
                  style="background: #febd69; border: 1px solid #a88734; padding: 12px 40px; border-radius: 8px; cursor: pointer; font-weight: bold; font-size: 16px;">
            Return to Store
          </button>
        </div>
      `;
    } else {
      alert("Checkout failed. Please ensure your cart isn't empty.");
    }
  }
});

function renderCart(cart) {
  const container = document.getElementById("cart-container");
  const summary = document.getElementById("cart-summary");
  const products = cart.products || [];

  if (!products.length) {
    container.innerHTML = `<div class="empty-cart"><p>Your cart is empty.</p></div>`;
    summary.innerHTML = "";
    return;
  }

  container.innerHTML = products.map((item) => {
    const p = allProducts.find((x) => String(x._id).trim() === String(item.productId).trim());
    if (!p) return "";
    const id = String(p._id).trim();

    return `
      <div class="cart-card">
        <img src="${p.thumbnail}" alt="${p.title}" referrerpolicy="no-referrer"/>
        <div class="cart-card-info">
          <h3>${p.title}</h3>
          <div class="cart-card-meta">
            <span class="meta-value ${p.stock > 0 ? "in-stock" : "out-stock"}">
              ${p.stock > 0 ? p.stock + " left in stock" : "Out of stock"}
            </span>
          </div>
          <div class="cart-card-price">
            <span class="price-current">${p.price.current.toLocaleString()} ${p.price.currency}</span>
          </div>
        </div>
        <div class="cart-card-actions">
          <div class="qty-control">
            <button onclick="updateQuantity('${id}', ${item.quantity - 1})">−</button>
            <span>${item.quantity}</span>
            <button onclick="updateQuantity('${id}', ${item.quantity + 1})">+</button>
          </div>
          <button class="remove-btn" onclick="removeFromCart('${id}')">Remove Item</button>
        </div>
      </div>`;
  }).join("");

  summary.innerHTML = `
    <div class="cart-summary">
      <h2 style="font-size: 18px; border-bottom: 1px solid #eee; padding-bottom: 10px; margin-bottom: 15px;">Order Summary</h2>
      <div class="summary-row">
        <span>Total Items:</span>
        <span>${cart.total?.quantity ?? 0}</span>
      </div>
      <div class="summary-row total">
        <span>Subtotal:</span>
        <span>${cart.total?.price?.current?.toLocaleString() ?? "—"} ₾</span>
      </div>
      <button class="checkout-btn">Proceed to Checkout</button>
    </div>`;
}

window.addEventListener("DOMContentLoaded", loadSession); 