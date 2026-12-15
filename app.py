import os
import re
import sqlite3
from flask import Flask, Response, jsonify, render_template, request
from init_db import DB_NAME, init_database

app = Flask(__name__)

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PHONE_REGEX = re.compile(r"^[0-9+\s-]{8,15}$")


def get_db_connection():
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


if not os.path.exists(DB_NAME):
    init_database()


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/robots.txt")
def robots_txt():
    return Response("User-agent: *\nAllow: /\n", mimetype="text/plain")


# 1. GET /api/products -> Αναζήτηση, φιλτράρισμα & ταξινόμηση προϊόντων (Εργασία 1)
@app.route("/api/products", methods=["GET"])
def get_products():
    search = request.args.get("search", "").strip()
    brand = request.args.get("brand", "").strip()
    category = request.args.get("category", "").strip()
    max_price_raw = request.args.get("max_price", "").strip()
    sort_by = request.args.get("sort", "default").strip()

    query = "SELECT * FROM products WHERE 1=1"
    params = []

    if search:
        query += " AND (name LIKE ? OR description LIKE ? OR brand LIKE ? OR category LIKE ?)"
        like_term = f"%{search}%"
        params.extend([like_term, like_term, like_term, like_term])

    if brand:
        query += " AND brand = ?"
        params.append(brand)

    if category:
        query += " AND category = ?"
        params.append(category)

    if max_price_raw:
        try:
            max_price = float(max_price_raw)
            if max_price <= 0:
                return jsonify({"error": "Η μέγιστη τιμή πρέπει να είναι θετικός αριθμός."}), 400
            query += " AND price <= ?"
            params.append(max_price)
        except ValueError:
            return jsonify({"error": "Μη έγκυρη τιμή φίλτρου κόστους."}), 400

    sort_map = {
        "price_asc": "ORDER BY price ASC",
        "price_desc": "ORDER BY price DESC",
        "default": "ORDER BY id ASC"
    }
    query += " " + sort_map.get(sort_by, "ORDER BY id ASC")

    conn = get_db_connection()
    rows = conn.execute(query, params).fetchall()
    conn.close()

    products = [dict(row) for row in rows]
    return jsonify({"products": products, "count": len(products)}), 200


# 2. POST /api/orders -> Υποβολή νέας παραγγελίας με έλεγχο αποθέματος (Εργασία 2)
@app.route("/api/orders", methods=["POST"])
def create_order():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Δεν εστάλησαν έγκυρα δεδομένα JSON."}), 400

    product_id = data.get("product_id")
    quantity = data.get("quantity", 1)
    customer_name = str(data.get("customer_name", "")).strip()
    customer_email = str(data.get("customer_email", "")).strip()
    customer_phone = str(data.get("customer_phone", "")).strip()
    shipping_address = str(data.get("shipping_address", "")).strip()

    if not isinstance(product_id, int):
        return jsonify({"error": "Επιλέξτε ένα έγκυρο ποδήλατο."}), 400

    if not isinstance(quantity, int) or quantity < 1 or quantity > 10:
        return jsonify({"error": "Η ποσότητα πρέπει να είναι ακέραιος από 1 έως 10."}), 400

    if len(customer_name) < 3:
        return jsonify({"error": "Παρακαλώ εισάγετε πλήρες ονοματεπώνυμο (τουλάχιστον 3 χαρακτήρες)."}), 400

    if not EMAIL_REGEX.match(customer_email):
        return jsonify({"error": "Παρακαλώ εισάγετε έγκυρη διεύθυνση email."}), 400

    if not PHONE_REGEX.match(customer_phone):
        return jsonify({"error": "Παρακαλώ εισάγετε έγκυρο τηλέφωνο επικοινωνίας (8-15 ψηφία)."}), 400

    if len(shipping_address) < 5:
        return jsonify({"error": "Παρακαλώ εισάγετε πλήρη διεύθυνση αποστολής."}), 400

    conn = get_db_connection()
    product = conn.execute("SELECT * FROM products WHERE id = ?;", (product_id,)).fetchone()

    if not product:
        conn.close()
        return jsonify({"error": "Το επιλεγμένο προϊόν δεν βρέθηκε."}), 404

    if product["stock"] < quantity:
        conn.close()
        return jsonify({
            "error": f"Ανεπαρκές απόθεμα για το {product['name']} (διαθέσιμα: {product['stock']} τεμ.)."
        }), 400

    subtotal = round(product["price"] * quantity, 2)
    shipping_cost = 0.0 if subtotal >= 100.0 else 10.0
    total_price = round(subtotal + shipping_cost, 2)

    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO orders (
            product_id, quantity, customer_name, customer_email,
            customer_phone, shipping_address, shipping_cost, total_price
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?);
    """, (
        product_id, quantity, customer_name, customer_email,
        customer_phone, shipping_address, shipping_cost, total_price
    ))
    order_id = cursor.lastrowid

    cursor.execute(
        "UPDATE products SET stock = stock - ? WHERE id = ?;",
        (quantity, product_id)
    )
    conn.commit()
    conn.close()

    return jsonify({
        "message": "Η παραγγελία σας καταχωρήθηκε επιτυχώς!",
        "order_id": order_id,
        "total_price": total_price,
        "shipping_cost": shipping_cost
    }), 201


# 3. GET /api/orders/<id> -> Αναζήτηση παραγγελίας με κωδικό
@app.route("/api/orders/<int:order_id>", methods=["GET"])
def get_order(order_id):
    conn = get_db_connection()
    order = conn.execute("""
        SELECT o.*, p.name AS product_name, p.brand AS product_brand
        FROM orders o
        JOIN products p ON o.product_id = p.id
        WHERE o.id = ?;
    """, (order_id,)).fetchone()
    conn.close()

    if not order:
        return jsonify({"error": f"Δεν βρέθηκε παραγγελία με κωδικό #{order_id}."}), 404

    return jsonify({"order": dict(order)}), 200


# 4. PUT /api/orders/<id> -> Τροποποίηση διεύθυνσης ή τηλεφώνου παραγγελίας
@app.route("/api/orders/<int:order_id>", methods=["PUT"])
def update_order(order_id):
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Δεν εστάλησαν δεδομένα ενημέρωσης."}), 400

    shipping_address = str(data.get("shipping_address", "")).strip()
    customer_phone = str(data.get("customer_phone", "")).strip()

    if len(shipping_address) < 5:
        return jsonify({"error": "Η νέα διεύθυνση πρέπει να έχει τουλάχιστον 5 χαρακτήρες."}), 400

    if not PHONE_REGEX.match(customer_phone):
        return jsonify({"error": "Μη έγκυρο τηλέφωνο επικοινωνίας."}), 400

    conn = get_db_connection()
    existing = conn.execute("SELECT id FROM orders WHERE id = ?;", (order_id,)).fetchone()
    if not existing:
        conn.close()
        return jsonify({"error": f"Δεν βρέθηκε παραγγελία #{order_id}."}), 404

    conn.execute("""
        UPDATE orders
        SET shipping_address = ?, customer_phone = ?
        WHERE id = ?;
    """, (shipping_address, customer_phone, order_id))
    conn.commit()
    conn.close()

    return jsonify({"message": f"Τα στοιχεία της παραγγελίας #{order_id} ενημερώθηκαν."}), 200


# 5. DELETE /api/orders/<id> -> Ακύρωση παραγγελίας & επαναφορά αποθέματος
@app.route("/api/orders/<int:order_id>", methods=["DELETE"])
def delete_order(order_id):
    conn = get_db_connection()
    order = conn.execute("SELECT * FROM orders WHERE id = ?;", (order_id,)).fetchone()
    if not order:
        conn.close()
        return jsonify({"error": f"Δεν βρέθηκε παραγγελία #{order_id}."}), 404

    conn.execute(
        "UPDATE products SET stock = stock + ? WHERE id = ?;",
        (order["quantity"], order["product_id"])
    )
    conn.execute("DELETE FROM orders WHERE id = ?;", (order_id,))
    conn.commit()
    conn.close()

    return jsonify({
        "message": f"Η παραγγελία #{order_id} ακυρώθηκε και το απόθεμα αποκαταστάθηκε."
    }), 200


# 6. POST /api/inquiries -> Υποβολή μηνύματος επικοινωνίας (Εργασία 3)
@app.route("/api/inquiries", methods=["POST"])
def create_inquiry():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Δεν εστάλησαν δεδομένα."}), 400

    sender_name = str(data.get("sender_name", "")).strip()
    sender_email = str(data.get("sender_email", "")).strip()
    subject = str(data.get("subject", "")).strip()
    message = str(data.get("message", "")).strip()

    if len(sender_name) < 2:
        return jsonify({"error": "Εισάγετε το όνομά σας."}), 400
    if not EMAIL_REGEX.match(sender_email):
        return jsonify({"error": "Εισάγετε έγκυρη διεύθυνση email."}), 400
    if len(subject) < 3:
        return jsonify({"error": "Εισάγετε θέμα μηνύματος."}), 400
    if len(message) < 10:
        return jsonify({"error": "Το μήνυμα πρέπει να περιέχει τουλάχιστον 10 χαρακτήρες."}), 400

    conn = get_db_connection()
    conn.execute("""
        INSERT INTO inquiries (sender_name, sender_email, subject, message)
        VALUES (?, ?, ?, ?);
    """, (sender_name, sender_email, subject, message))
    conn.commit()
    conn.close()

    return jsonify({"message": "Το μήνυμά σας εστάλη επιτυχώς. Θα επικοινωνήσουμε σύντομα!"}), 201


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)