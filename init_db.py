import sqlite3

DB_NAME = "shop.db"


def init_database():
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute("PRAGMA foreign_keys = ON;")

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            brand TEXT NOT NULL,
            category TEXT NOT NULL,
            price REAL NOT NULL CHECK(price > 0),
            stock INTEGER NOT NULL CHECK(stock >= 0),
            frame_size TEXT NOT NULL,
            color_name TEXT NOT NULL,
            color_hex TEXT NOT NULL,
            gears TEXT NOT NULL,
            brakes TEXT NOT NULL,
            image_url TEXT NOT NULL,
            description TEXT NOT NULL
        );
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            customer_name TEXT NOT NULL,
            customer_email TEXT NOT NULL,
            customer_phone TEXT NOT NULL,
            shipping_address TEXT NOT NULL,
            shipping_cost REAL NOT NULL DEFAULT 0.0,
            total_price REAL NOT NULL,
            status TEXT NOT NULL DEFAULT 'Καταχωρήθηκε',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS order_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id INTEGER NOT NULL,
            product_id INTEGER NOT NULL,
            quantity INTEGER NOT NULL CHECK(quantity > 0),
            unit_price REAL NOT NULL CHECK(unit_price > 0),
            FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
            FOREIGN KEY (product_id) REFERENCES products(id)
        );
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS inquiries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sender_name TEXT NOT NULL,
            sender_email TEXT NOT NULL,
            subject TEXT NOT NULL,
            message TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    """)

    cursor.execute("SELECT COUNT(*) FROM products;")
    if cursor.fetchone()[0] == 0:
        sample_products = [
            (
                "IDEAL Strobe 27.5",
                "IDEAL",
                "Mountain (MTB)",
                489.00,
                6,
                "M / L (46cm)",
                "Satin Dark Blue",
                "#1e3a5f",
                "24 ταχ. Shimano",
                "Υδραυλικά Δισκόφρενα",
                "/static/images/strobe-275.jpg",
                "Ποδήλατο βουνού 27,5 ιντσών ελληνικής σχεδίασης με ενισχυμένο σκελετό αλουμινίου, εμπρόσθια ανάρτηση με κλείδωμα και αξιόπιστη μετάδοση Shimano."
            ),
            (
                "CUBE Aim Pro 29",
                "CUBE",
                "Mountain (MTB)",
                549.00,
                5,
                "M / L (19\")",
                "Satin Anthracite",
                "#334155",
                "16 ταχ. Shimano",
                "Υδραυλικά Δισκόφρενα",
                "/static/images/cube-aim.jpg",
                "Στιβαρό hardtail MTB 29\" με σκελετό Aluminium Lite, ανάρτηση SR Suntour 100mm και εσωτερική δρομολόγηση καλωδίων για απαιτητικά μονοπάτια."
            ),
            (
                "CUBE Nature EXC",
                "CUBE",
                "Trekking",
                789.00,
                3,
                "L (54cm)",
                "Matte Black",
                "#18181b",
                "30 ταχ. Shimano Deore",
                "Υδραυλικά Δισκόφρενα",
                "/static/images/strobe-275.jpg",
                "Ευέλικτο trekking για άσφαλτο και χωματόδρομο με αερανάρτηση, εργονομικές χειρολαβές και εξαιρετική γεωμετρία για μεγάλες αποστάσεις."
            ),
            (
                "IDEAL Megisto",
                "IDEAL",
                "Πόλης",
                520.00,
                4,
                "M / L (50cm)",
                "Turquoise Satin",
                "#0f766e",
                "27 ταχ. Shimano",
                "Υδραυλικά Δισκόφρενα",
                "/static/images/megisto.jpg",
                "Άνετο ποδήλατο πόλης και εκδρομών με ρυθμιζόμενο λαιμό τιμονιού, ανατομική σέλα και ισχυρή πέδηση σε όλες τις καιρικές συνθήκες."
            ),
            (
                "IDEAL Strobe 24",
                "IDEAL",
                "Παιδικά",
                315.00,
                7,
                "24\" (8-12 ετών)",
                "Ocean Blue",
                "#0369a1",
                "21 ταχ. Shimano",
                "Μηχανικά Δισκόφρενα",
                "/static/images/strobe-24.jpg",
                "Ελαφρύ εφηβικό ποδήλατο αλουμινίου με εμπρόσθια ανάρτηση και εύκολους λεβιέδες αλλαγής ταχυτήτων για ασφαλή οδήγηση."
            ),
            (
                "IDEAL Strobe 20",
                "IDEAL",
                "Παιδικά",
                275.00,
                4,
                "20\" (6-9 ετών)",
                "Pearl Lilac",
                "#7e22ce",
                "7 ταχ. Shimano",
                "V-Brakes Αλουμινίου",
                "/static/images/strobe-20.jpg",
                "Παιδικό ποδήλατο χαμηλού βάρους με σκελετό αλουμινίου, προστατευτικό αλυσίδας και εργονομικές μανέτες φρένων για μικρά χέρια."
            ),
            (
                "IDEAL V-Track 16",
                "IDEAL",
                "Παιδικά",
                210.00,
                0,
                "16\" (4-6 ετών)",
                "Racing Yellow",
                "#ca8a04",
                "1 ταχύτητα",
                "V-Brakes + Κόντρα",
                "/static/images/vtrack-16.jpg",
                "Ποδήλατο εκμάθησης με αποσπώμενες βοηθητικές ρόδες, πλήρες κάλυμμα αλυσίδας και ανθεκτικά ελαστικά."
            )
        ]

        cursor.executemany("""
            INSERT INTO products (
                name, brand, category, price, stock, frame_size,
                color_name, color_hex, gears, brakes, image_url, description
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
        """, sample_products)

        # Δοκιμαστική παραγγελία #1
        cursor.execute("""
            INSERT INTO orders (
                customer_name, customer_email, customer_phone,
                shipping_address, shipping_cost, total_price
            )
            VALUES (?, ?, ?, ?, ?, ?);
        """, (
            "Νίκος Παπαδόπουλος", "nikos.p@example.gr", "6971234567",
            "Λεωφ. Θηβών 120, Περιστέρι", 0.0, 489.00
        ))
        sample_order_id = cursor.lastrowid
        cursor.execute("""
            INSERT INTO order_items (order_id, product_id, quantity, unit_price)
            VALUES (?, ?, ?, ?);
        """, (sample_order_id, 1, 1, 489.00))

    conn.commit()
    conn.close()
    print("Η βάση δεδομένων shop.db αρχικοποιήθηκε επιτυχώς.")


if __name__ == "__main__":
    init_database()