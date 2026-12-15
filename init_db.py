import sqlite3

DB_NAME = "shop.db"


def init_database():
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()

    # Ενεργοποίηση ελέγχου ξένων κλειδιών (Foreign Keys) στη SQLite
    cursor.execute("PRAGMA foreign_keys = ON;")

    # 1. Πίνακας Προϊόντων (Ποδήλατα)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            brand TEXT NOT NULL,
            category TEXT NOT NULL,
            price REAL NOT NULL CHECK(price > 0),
            stock INTEGER NOT NULL CHECK(stock >= 0),
            frame_size TEXT NOT NULL,
            description TEXT NOT NULL
        );
    """)

    # 2. Πίνακας Παραγγελιών (συνδέεται με τον πίνακα products)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            product_id INTEGER NOT NULL,
            quantity INTEGER NOT NULL CHECK(quantity > 0),
            customer_name TEXT NOT NULL,
            customer_email TEXT NOT NULL,
            customer_phone TEXT NOT NULL,
            shipping_address TEXT NOT NULL,
            shipping_cost REAL NOT NULL DEFAULT 0.0,
            total_price REAL NOT NULL,
            status TEXT NOT NULL DEFAULT 'Καταχωρήθηκε',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (product_id) REFERENCES products(id)
        );
    """)

    # 3. Πίνακας Αιτημάτων Επικοινωνίας (για την Εργασία 3 - Πληροφορίες & Επικοινωνία)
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

    # Έλεγχος αν υπάρχουν ήδη προϊόντα ώστε να μη διπλοεγγράφονται
    cursor.execute("SELECT COUNT(*) FROM products;")
    if cursor.fetchone()[0] == 0:
        sample_products = [
            (
                "CUBE Aim Pro 29",
                "CUBE",
                "Mountain (MTB)",
                549.00,
                5,
                "M / L (19\")",
                "Ποδήλατο βουνού 29 ιντσών με σκελετό αλουμινίου Lite, υδραυλικά δισκόφρενα και ανάρτηση SR Suntour 100mm."
            ),
            (
                "CUBE Nature EXC",
                "CUBE",
                "Trekking",
                789.00,
                3,
                "L (54cm)",
                "Ευέλικτο ποδήλατο trekking για άσφαλτο και χωματόδρομο, με 30 ταχύτητες Shimano Deore και κλείδωμα ανάρτησης."
            ),
            (
                "IDEAL Stroker 29",
                "IDEAL",
                "Mountain (MTB)",
                469.00,
                7,
                "M (46cm)",
                "Ελληνικής σχεδίασης MTB 29\" με 24 ταχύτητες Shimano Acera, ιδανικό για καθημερινή άθληση και μονοπάτια."
            ),
            (
                "IDEAL Megisto",
                "IDEAL",
                "Trekking",
                520.00,
                4,
                "M / L (50cm)",
                "Άνετο ποδήλατο πόλης και εκδρομών με ρυθμιζόμενο λαιμό τιμονιού, 27 ταχύτητες και υδραυλικά δισκόφρενα."
            ),
            (
                "IDEAL Strobe 24",
                "IDEAL",
                "Παιδικά",
                315.00,
                6,
                "24\" (8-12 ετών)",
                "Ελαφρύ παιδικό/εφηβικό ποδήλατο αλουμινίου με 21 ταχύτητες Shimano και εμπρόσθια ανάρτηση."
            ),
            (
                "IDEAL V-Track 16",
                "IDEAL",
                "Παιδικά",
                210.00,
                0,
                "16\" (4-6 ετών)",
                "Παιδικό ποδήλατο εκμάθησης με βοηθητικές ρόδες, προστατευτικό αλυσίδας και εργονομικές μανέτες φρένων."
            ),
            (
                "CUBE Ella Cruise Hybrid",
                "CUBE",
                "Πόλης",
                640.00,
                2,
                "S / M (48cm)",
                "Κλασικό ποδήλατο πόλης με χαμηλό σκελετό για εύκολη επιβίβαση, σχάρα αποσκευών, φτερά και φώτα LED."
            )
        ]

        cursor.executemany("""
            INSERT INTO products (name, brand, category, price, stock, frame_size, description)
            VALUES (?, ?, ?, ?, ?, ?, ?);
        """, sample_products)

        # Εισαγωγή μιας ενδεικτικής παραγγελίας για άμεση δοκιμή αναζήτησης/τροποποίησης
        cursor.execute("""
            INSERT INTO orders (
                product_id, quantity, customer_name, customer_email,
                customer_phone, shipping_address, shipping_cost, total_price
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?);
        """, (
            1, 1, "Νίκος Παπαδόπουλος", "nikos.p@example.gr",
            "6971234567", "Λεωφ. Θηβών 120, Περιστέρι", 0.0, 549.00
        ))

    conn.commit()
    conn.close()
    print("Η βάση δεδομένων shop.db αρχικοποιήθηκε επιτυχώς με δοκιμαστικά δεδομένα.")


if __name__ == "__main__":
    init_database()