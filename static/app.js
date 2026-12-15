let selectedProduct = null;
let currentManagedOrderId = null;

document.addEventListener("DOMContentLoaded", () => {
    loadProducts();

    document.getElementById("filter-form").addEventListener("submit", (e) => {
        e.preventDefault();
        loadProducts();
    });

    document.getElementById("reset-filters-btn").addEventListener("click", () => {
        document.getElementById("filter-form").reset();
        loadProducts();
    });

    document.getElementById("order-quantity").addEventListener("input", updateCartTotals);
    document.getElementById("remove-cart-btn").addEventListener("click", clearCart);
    document.getElementById("order-form").addEventListener("submit", submitOrder);

    document.getElementById("lookup-order-form").addEventListener("submit", lookupOrder);
    document.getElementById("update-order-form").addEventListener("submit", updateOrder);
    document.getElementById("cancel-order-btn").addEventListener("click", cancelOrder);

    document.getElementById("inquiry-form").addEventListener("submit", submitInquiry);
});

function formatEuro(amount) {
    return amount.toFixed(2).replace(".", ",") + " €";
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

// 1. Φόρτωση και φιλτράρισμα προϊόντων (GET /api/products)
async function loadProducts() {
    const search = document.getElementById("search-input").value.trim();
    const brand = document.getElementById("brand-select").value;
    const category = document.getElementById("category-select").value;
    const maxPrice = document.getElementById("max-price-input").value.trim();

    const params = new URLSearchParams();
    if (search) params.append("search", search);
    if (brand) params.append("brand", brand);
    if (category) params.append("category", category);
    if (maxPrice) params.append("max_price", maxPrice);

    const statusEl = document.getElementById("catalog-status");
    const gridEl = document.getElementById("products-grid");
    statusEl.textContent = "Φόρτωση ποδηλάτων...";

    try {
        const res = await fetch(`/api/products?${params.toString()}`);
        const data = await res.json();

        if (!res.ok) {
            statusEl.textContent = data.error || "Σφάλμα κατά την αναζήτηση.";
            gridEl.innerHTML = "";
            return;
        }

        if (data.count === 0) {
            statusEl.textContent = "Δεν βρέθηκαν προϊόντα που να ταιριάζουν με τα κριτήριά σας.";
            gridEl.innerHTML = "";
            return;
        }

        statusEl.textContent = `Εμφανίζονται ${data.count} διαθέσιμα μοντέλα ποδηλάτων.`;
        gridEl.innerHTML = "";

        data.products.forEach((product) => {
            const inStock = product.stock > 0;
            const card = document.createElement("article");
            card.className = "product-card";

            card.innerHTML = `
                <div>
                    <div class="product-badges">
                        <span class="badge">${product.brand}</span>
                        <span class="badge">${product.category}</span>
                        <span class="badge ${inStock ? "badge-stock-ok" : "badge-stock-out"}">
                            ${inStock ? `Άμεσα διαθέσιμο (${product.stock} τεμ.)` : "Εξαντλημένο"}
                        </span>
                    </div>
                    <h3>${product.name}</h3>
                    <p class="product-price">${formatEuro(product.price)}</p>
                    <p><strong>Μέγεθος σκελετού:</strong> ${product.frame_size}</p>
                    <p class="product-desc">${product.description}</p>
                </div>
                <button type="button" class="btn btn-primary" ${inStock ? "" : "disabled"}>
                    ${inStock ? "Προσθήκη στο καλάθι" : "Μη διαθέσιμο"}
                </button>
            `;

            if (inStock) {
                card.querySelector("button").addEventListener("click", () => selectForCart(product));
            }

            gridEl.appendChild(card);
        });
    } catch (err) {
        statusEl.textContent = "Αδυναμία επικοινωνίας με τον εξυπηρετητή.";
    }
}

// 2. Διαχείριση Καλαθιού & Υποβολή Παραγγελίας (POST /api/orders)
function selectForCart(product) {
    selectedProduct = product;
    hideBanner("order-feedback");

    document.getElementById("cart-empty-msg").classList.add("hidden");
    document.getElementById("cart-filled-container").classList.remove("hidden");

    document.getElementById("cart-product-title").textContent = `${product.brand} – ${product.name}`;
    document.getElementById("cart-product-details").textContent =
        `Κατηγορία: ${product.category} | Σκελετός: ${product.frame_size} | Τιμή μονάδας: ${formatEuro(product.price)}`;

    const qtyInput = document.getElementById("order-quantity");
    qtyInput.value = 1;
    qtyInput.max = product.stock;

    updateCartTotals();
    document.getElementById("checkout-section").scrollIntoView({ behavior: "smooth" });
    document.getElementById("customer-name").focus();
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
    document.getElementById("cart-shipping").textContent = formatEuro(shipping);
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
            showBanner("order-feedback", data.error || "Σφάλμα κατά την υποβολή παραγγελίας.", false);
            return;
        }

        showBanner(
            "order-feedback",
            `${data.message} Κωδικός παραγγελίας: #${data.order_id} (Σύνολο: ${formatEuro(data.total_price)}).`,
            true
        );
        document.getElementById("order-form").reset();
        clearCart();
        loadProducts();
    } catch (err) {
        showBanner("order-feedback", "Σφάλμα δικτύου κατά την αποστολή της παραγγελίας.", false);
    }
}

// 3. Αναζήτηση, Ενημέρωση (PUT) & Ακύρωση (DELETE) Παραγγελίας
async function lookupOrder(e) {
    e.preventDefault();
    hideBanner("lookup-feedback");

    const orderId = parseInt(document.getElementById("lookup-order-id").value, 10);
    if (isNaN(orderId) || orderId < 1) {
        showBanner("lookup-feedback", "Εισάγετε έγκυρο αριθμό παραγγελίας.", false);
        return;
    }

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

        document.getElementById("managed-order-header").textContent =
            `Παραγγελία #${order.id} – ${order.product_brand} ${order.product_name} (${order.quantity} τεμ.)`;
        document.getElementById("managed-order-summary").textContent =
            `Πελάτης: ${order.customer_name} | Σύνολο: ${formatEuro(order.total_price)} | Κατάσταση: ${order.status}`;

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
            showBanner("lookup-feedback", data.error || "Αποτυχία ενημέρωσης παραγγελίας.", false);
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

// 4. Υποβολή Φόρμας Επικοινωνίας (POST /api/inquiries)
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
            showBanner("inquiry-feedback", data.error || "Σφάλμα αποστολής μηνύματος.", false);
            return;
        }

        showBanner("inquiry-feedback", data.message, true);
        document.getElementById("inquiry-form").reset();
    } catch (err) {
        showBanner("inquiry-feedback", "Σφάλμα δικτύου κατά την αποστολή μηνύματος.", false);
    }
}