let productsCache = [];
let selectedProduct = null;
let currentModalProduct = null;
let currentManagedOrderId = null;
let lastCreatedOrderId = null;

// Καθαρό SVG ποδηλάτου ως fallback σε περίπτωση που δεν φορτώσει εξωτερική εικόνα
const BIKE_FALLBACK_SVG = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220" fill="none">
  <rect width="360" height="220" rx="12" fill="#f3f4f6"/>
  <circle cx="95" cy="150" r="46" stroke="#111317" stroke-width="8"/>
  <circle cx="265" cy="150" r="46" stroke="#111317" stroke-width="8"/>
  <path d="M95 150 L158 84 L230 84 L182 150 Z" stroke="#c8102e" stroke-width="7" stroke-linejoin="round"/>
  <path d="M230 84 L265 150 M158 84 L145 64 M134 64 L162 64 M230 84 L240 62 L262 62" stroke="#111317" stroke-width="7" stroke-linecap="round"/>
</svg>
`);

document.addEventListener("DOMContentLoaded", () => {
    const heroImg = document.getElementById("hero-bike-img");
    if (heroImg) {
        heroImg.onerror = () => { heroImg.src = BIKE_FALLBACK_SVG; };
    }

    loadProducts();

    // Mobile hamburger menu
    const menuBtn = document.getElementById("mobile-menu-btn");
    const primaryNav = document.getElementById("primary-nav");
    menuBtn.addEventListener("click", () => {
        const isOpen = primaryNav.classList.toggle("is-open");
        menuBtn.setAttribute("aria-expanded", String(isOpen));
    });
    primaryNav.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => {
            primaryNav.classList.remove("is-open");
            menuBtn.setAttribute("aria-expanded", "false");
        });
    });

    // Category quick tiles
    document.querySelectorAll(".category-tile").forEach((tile) => {
        tile.addEventListener("click", () => {
            const cat = tile.dataset.category;
            const select = document.getElementById("category-select");
            select.value = select.value === cat ? "" : cat;
            syncActiveCategoryTile();
            loadProducts();
            document.getElementById("catalog-section").scrollIntoView({ behavior: "smooth" });
        });
    });

    // Filter form
    document.getElementById("filter-form").addEventListener("submit", (e) => {
        e.preventDefault();
        syncActiveCategoryTile();
        loadProducts();
    });
    document.getElementById("brand-select").addEventListener("change", loadProducts);
    document.getElementById("category-select").addEventListener("change", () => {
        syncActiveCategoryTile();
        loadProducts();
    });
    document.getElementById("sort-select").addEventListener("change", loadProducts);

    document.getElementById("reset-filters-btn").addEventListener("click", () => {
        document.getElementById("filter-form").reset();
        syncActiveCategoryTile();
        loadProducts();
    });

    // Cart drawer controls
    document.getElementById("open-cart-btn").addEventListener("click", openCartDrawer);
    document.getElementById("close-cart-btn").addEventListener("click", closeAllOverlays);
    document.getElementById("browse-from-cart-btn").addEventListener("click", () => {
        closeAllOverlays();
        document.getElementById("catalog-section").scrollIntoView({ behavior: "smooth" });
    });

    // Modal controls
    document.getElementById("close-modal-btn").addEventListener("click", closeAllOverlays);
    document.getElementById("modal-add-btn").addEventListener("click", () => {
        if (currentModalProduct && currentModalProduct.stock > 0) {
            const chosen = currentModalProduct;
            closeAllOverlays();
            selectForCart(chosen);
        }
    });

    // Backdrop & Escape key (WCAG keyboard support)
    document.getElementById("overlay-backdrop").addEventListener("click", closeAllOverlays);
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeAllOverlays();
    });

    // Quantity stepper
    document.getElementById("qty-minus-btn").addEventListener("click", () => adjustQty(-1));
    document.getElementById("qty-plus-btn").addEventListener("click", () => adjustQty(1));
    document.getElementById("order-quantity").addEventListener("input", updateCartTotals);
    document.getElementById("remove-cart-btn").addEventListener("click", clearCart);
    document.getElementById("order-form").addEventListener("submit", submitOrder);

    document.getElementById("manage-new-order-btn").addEventListener("click", () => {
        if (!lastCreatedOrderId) return;
        closeAllOverlays();
        document.getElementById("lookup-order-id").value = lastCreatedOrderId;
        document.getElementById("manage-order-section").scrollIntoView({ behavior: "smooth" });
        fetchOrderById(lastCreatedOrderId);
    });

    // Order management & Contact
    document.getElementById("lookup-order-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const id = parseInt(document.getElementById("lookup-order-id").value, 10);
        if (isNaN(id) || id < 1) {
            showBanner("lookup-feedback", "Εισάγετε έγκυρο αριθμό παραγγελίας.", false);
            return;
        }
        fetchOrderById(id);
    });
    document.getElementById("update-order-form").addEventListener("submit", updateOrder);
    document.getElementById("cancel-order-btn").addEventListener("click", cancelOrder);
    document.getElementById("inquiry-form").addEventListener("submit", submitInquiry);
});

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function formatEuro(amount) {
    return Number(amount).toFixed(2).replace(".", ",") + " €";
}

function showBanner(elementId, message, isSuccess) {
    const el = document.getElementById(elementId);
    el.textContent = message;
    el.className = `feedback-banner ${isSuccess ? "feedback-success" : "feedback-error"}`;
}

function hideBanner(elementId) {
    const el = document.getElementById(elementId);
    el.className = "feedback-banner hidden";
    el.textContent = "";
}

function syncActiveCategoryTile() {
    const activeCat = document.getElementById("category-select").value;
    document.querySelectorAll(".category-tile").forEach((tile) => {
        tile.classList.toggle("is-active", tile.dataset.category === activeCat);
    });
}

function openCartDrawer() {
    document.getElementById("product-modal").classList.add("hidden");
    document.getElementById("overlay-backdrop").classList.remove("hidden");
    document.getElementById("cart-drawer").classList.remove("hidden");
    document.getElementById("open-cart-btn").setAttribute("aria-expanded", "true");
    document.body.classList.add("no-scroll");
    document.getElementById("close-cart-btn").focus();
}

function openProductModal(product) {
    currentModalProduct = product;
    const inStock = product.stock > 0;

    const img = document.getElementById("modal-product-img");
    img.src = product.image_url;
    img.alt = `Ποδήλατο ${product.name}`;
    img.onerror = () => { img.src = BIKE_FALLBACK_SVG; };

    document.getElementById("modal-product-kicker").textContent = `${product.brand} • ${product.category}`;
    document.getElementById("modal-product-title").textContent = product.name;
    document.getElementById("modal-product-price").textContent = formatEuro(product.price);
    document.getElementById("modal-product-desc").textContent = product.description;

    document.getElementById("modal-spec-color").textContent = product.color_name;
    document.getElementById("modal-spec-frame").textContent = product.frame_size;
    document.getElementById("modal-spec-gears").textContent = product.gears;
    document.getElementById("modal-spec-brakes").textContent = product.brakes;
    document.getElementById("modal-spec-stock").textContent = inStock
        ? `Άμεσα διαθέσιμο (${product.stock} τεμ.)`
        : "Εξαντλημένο";

    const addBtn = document.getElementById("modal-add-btn");
    addBtn.disabled = !inStock;
    addBtn.textContent = inStock ? "Προσθήκη στο Καλάθι" : "Μη διαθέσιμο";

    document.getElementById("cart-drawer").classList.add("hidden");
    document.getElementById("overlay-backdrop").classList.remove("hidden");
    document.getElementById("product-modal").classList.remove("hidden");
    document.body.classList.add("no-scroll");
    document.getElementById("close-modal-btn").focus();
}

function closeAllOverlays() {
    document.getElementById("overlay-backdrop").classList.add("hidden");
    document.getElementById("cart-drawer").classList.add("hidden");
    document.getElementById("product-modal").classList.add("hidden");
    document.getElementById("open-cart-btn").setAttribute("aria-expanded", "false");
    document.body.classList.remove("no-scroll");
}

// 1. Φόρτωση προϊόντων (GET /api/products)
async function loadProducts() {
    const search = document.getElementById("search-input").value.trim();
    const brand = document.getElementById("brand-select").value;
    const category = document.getElementById("category-select").value;
    const maxPrice = document.getElementById("max-price-input").value.trim();
    const sort = document.getElementById("sort-select").value;

    const params = new URLSearchParams();
    if (search) params.append("search", search);
    if (brand) params.append("brand", brand);
    if (category) params.append("category", category);
    if (maxPrice) params.append("max_price", maxPrice);
    if (sort && sort !== "default") params.append("sort", sort);

    const statusEl = document.getElementById("catalog-status");
    const gridEl = document.getElementById("products-grid");
    statusEl.textContent = "Φόρτωση καταλόγου...";

    try {
        const res = await fetch(`/api/products?${params.toString()}`);
        const data = await res.json();

        if (!res.ok) {
            statusEl.textContent = data.error || "Σφάλμα κατά την αναζήτηση.";
            gridEl.innerHTML = "";
            return;
        }

        productsCache = data.products;
        if (data.count === 0) {
            statusEl.textContent = "Δεν βρέθηκαν ποδήλατα με αυτά τα κριτήρια.";
            gridEl.innerHTML = "";
            return;
        }

        statusEl.textContent = `${data.count} ${data.count === 1 ? "μοντέλο" : "μοντέλα"}`;
        gridEl.innerHTML = "";

        data.products.forEach((product) => {
            const inStock = product.stock > 0;
            const card = document.createElement("article");
            card.className = "product-card";

            card.innerHTML = `
                <div class="card-media">
                    <div class="card-badges-top">
                        <span class="badge ${inStock ? "badge-ok" : "badge-out"}">
                            ${inStock ? `Σε απόθεμα (${product.stock})` : "Εξαντλημένο"}
                        </span>
                        <span class="badge badge-brand">${escapeHtml(product.brand)}</span>
                    </div>
                    <img src="${escapeHtml(product.image_url)}" alt="Ποδήλατο ${escapeHtml(product.name)}" loading="lazy">
                </div>
                <div class="card-body">
                    <div class="color-row">
                        <span class="color-dot" style="background-color: ${escapeHtml(product.color_hex)};" aria-hidden="true"></span>
                        <span>${escapeHtml(product.color_name)}</span>
                    </div>
                    <p class="card-category">${escapeHtml(product.category)}</p>
                    <h3 class="card-title">${escapeHtml(product.name)}</h3>
                    <div class="spec-pills">
                        <span class="spec-pill">${escapeHtml(product.gears)}</span>
                        <span class="spec-pill">${escapeHtml(product.frame_size)}</span>
                    </div>
                    <div class="price-block">
                        <span class="price-label">ΤΙΜΗ ΛΙΑΝΙΚΗΣ</span>
                        <span class="product-price">${formatEuro(product.price)}</span>
                    </div>
                    <div class="card-actions">
                        <button type="button" class="btn btn-outline details-btn">Αναλυτικά</button>
                        <button type="button" class="btn btn-primary buy-btn" ${inStock ? "" : "disabled"}>
                            ${inStock ? "Στο Καλάθι" : "Εξαντλήθηκε"}
                        </button>
                    </div>
                </div>
            `;

            const cardImg = card.querySelector("img");
            cardImg.onerror = () => { cardImg.src = BIKE_FALLBACK_SVG; };

            card.querySelector(".details-btn").addEventListener("click", () => openProductModal(product));
            if (inStock) {
                card.querySelector(".buy-btn").addEventListener("click", () => selectForCart(product));
            }
            gridEl.appendChild(card);
        });
    } catch (err) {
        statusEl.textContent = "Αδυναμία σύνδεσης με τον εξυπηρετητή.";
    }
}

// 2. Καλάθι & Παραγγελία (POST /api/orders)
function selectForCart(product) {
    selectedProduct = product;
    hideBanner("order-feedback");
    document.getElementById("manage-new-order-btn").classList.add("hidden");

    document.getElementById("cart-empty-msg").classList.add("hidden");
    document.getElementById("cart-filled-container").classList.remove("hidden");

    const thumb = document.getElementById("cart-product-img");
    thumb.src = product.image_url;
    thumb.alt = product.name;
    thumb.onerror = () => { thumb.src = BIKE_FALLBACK_SVG; };

    document.getElementById("cart-product-title").textContent = product.name;
    document.getElementById("cart-product-details").textContent =
        `${product.color_name} • ${formatEuro(product.price)} / τεμ.`;

    const qtyInput = document.getElementById("order-quantity");
    qtyInput.value = 1;
    qtyInput.max = Math.min(product.stock, 10);

    updateCartTotals();
    openCartDrawer();
}

function adjustQty(delta) {
    if (!selectedProduct) return;
    const input = document.getElementById("order-quantity");
    const maxAllowed = Math.min(selectedProduct.stock, 10);
    let next = (parseInt(input.value, 10) || 1) + delta;
    if (next < 1) next = 1;
    if (next > maxAllowed) next = maxAllowed;
    input.value = next;
    updateCartTotals();
}

function clearCart() {
    selectedProduct = null;
    document.getElementById("nav-cart-count").textContent = "0";
    document.getElementById("cart-filled-container").classList.add("hidden");
    document.getElementById("cart-empty-msg").classList.remove("hidden");
}

function updateCartTotals() {
    if (!selectedProduct) return;
    let qty = parseInt(document.getElementById("order-quantity").value, 10);
    if (isNaN(qty) || qty < 1) qty = 1;

    document.getElementById("nav-cart-count").textContent = String(qty);

    const subtotal = selectedProduct.price * qty;
    const shipping = subtotal >= 100 ? 0 : 10;
    const total = subtotal + shipping;

    document.getElementById("cart-subtotal").textContent = formatEuro(subtotal);
    document.getElementById("cart-shipping").textContent = shipping === 0 ? "ΔΩΡΕΑΝ" : formatEuro(shipping);
    document.getElementById("cart-total").textContent = formatEuro(total);
}

async function submitOrder(e) {
    e.preventDefault();
    if (!selectedProduct) return;

    const payload = {
        product_id: selectedProduct.id,
        quantity: parseInt(document.getElementById("order-quantity").value, 10),
        customer_name: document.getElementById("customer-name").value.trim(),
        customer_email: document.getElementById("customer-email").value.trim(),
        customer_phone: document.getElementById("customer-phone").value.trim(),
        shipping_address: document.getElementById("shipping-address").value.trim()
    };

    try {
        const res = await fetch("/api/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (!res.ok) {
            showBanner("order-feedback", data.error || "Σφάλμα κατά την υποβολή.", false);
            return;
        }

        lastCreatedOrderId = data.order_id;
        showBanner(
            "order-feedback",
            `${data.message} Κωδικός: #${data.order_id} • Σύνολο: ${formatEuro(data.total_price)}`,
            true
        );
        document.getElementById("manage-new-order-btn").classList.remove("hidden");
        document.getElementById("order-form").reset();
        clearCart();
        loadProducts();
    } catch (err) {
        showBanner("order-feedback", "Σφάλμα δικτύου κατά την αποστολή της παραγγελίας.", false);
    }
}

// 3. Διαχείριση Παραγγελίας (GET / PUT / DELETE)
async function fetchOrderById(orderId) {
    hideBanner("lookup-feedback");

    try {
        const res = await fetch(`/api/orders/${orderId}`);
        const data = await res.json();

        if (!res.ok) {
            document.getElementById("order-details-card").classList.add("hidden");
            showBanner("lookup-feedback", data.error || "Η παραγγελία δεν βρέθηκε.", false);
            return;
        }

        const order = data.order;
        currentManagedOrderId = order.id;

        document.getElementById("managed-order-status").textContent = order.status;
        document.getElementById("managed-order-header").textContent =
            `Παραγγελία #${order.id} – ${order.product_name} (${order.quantity} τεμ.)`;
        document.getElementById("managed-order-summary").textContent =
            `Πελάτης: ${order.customer_name} • Τελικό ποσό: ${formatEuro(order.total_price)}`;

        document.getElementById("update-address").value = order.shipping_address;
        document.getElementById("update-phone").value = order.customer_phone;
        document.getElementById("order-details-card").classList.remove("hidden");
    } catch (err) {
        showBanner("lookup-feedback", "Αδυναμία ανάκτησης παραγγελίας.", false);
    }
}

async function updateOrder(e) {
    e.preventDefault();
    if (!currentManagedOrderId) return;

    const payload = {
        shipping_address: document.getElementById("update-address").value.trim(),
        customer_phone: document.getElementById("update-phone").value.trim()
    };

    try {
        const res = await fetch(`/api/orders/${currentManagedOrderId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (!res.ok) {
            showBanner("lookup-feedback", data.error || "Αποτυχία ενημέρωσης.", false);
            return;
        }
        showBanner("lookup-feedback", data.message, true);
    } catch (err) {
        showBanner("lookup-feedback", "Σφάλμα δικτύου κατά την ενημέρωση.", false);
    }
}

async function cancelOrder() {
    if (!currentManagedOrderId) return;

    try {
        const res = await fetch(`/api/orders/${currentManagedOrderId}`, {
            method: "DELETE"
        });
        const data = await res.json();

        if (!res.ok) {
            showBanner("lookup-feedback", data.error || "Αποτυχία ακύρωσης.", false);
            return;
        }

        showBanner("lookup-feedback", data.message, true);
        document.getElementById("order-details-card").classList.add("hidden");
        currentManagedOrderId = null;
        loadProducts();
    } catch (err) {
        showBanner("lookup-feedback", "Σφάλμα δικτύου κατά την ακύρωση.", false);
    }
}

// 4. Επικοινωνία (POST /api/inquiries)
async function submitInquiry(e) {
    e.preventDefault();

    const payload = {
        sender_name: document.getElementById("inquiry-name").value.trim(),
        sender_email: document.getElementById("inquiry-email").value.trim(),
        subject: document.getElementById("inquiry-subject").value.trim(),
        message: document.getElementById("inquiry-message").value.trim()
    };

    try {
        const res = await fetch("/api/inquiries", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (!res.ok) {
            showBanner("inquiry-feedback", data.error || "Σφάλμα αποστολής.", false);
            return;
        }

        showBanner("inquiry-feedback", data.message, true);
        document.getElementById("inquiry-form").reset();
    } catch (err) {
        showBanner("inquiry-feedback", "Σφάλμα δικτύου κατά την αποστολή.", false);
    }
}