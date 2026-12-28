import { DatabaseSync } from "node:sqlite";
export const db = new DatabaseSync("toko.db");

db.exec(`
CREATE TABLE IF NOT EXISTS produk (id INTEGER PRIMARY KEY, nama TEXT, harga INTEGER, stok INTEGER);
CREATE TABLE IF NOT EXISTS pesanan (id INTEGER PRIMARY KEY, produk_id INTEGER, jumlah INTEGER);
CREATE TABLE IF NOT EXISTS chat (id INTEGER PRIMARY KEY, sesi TEXT, role TEXT, isi TEXT);
INSERT OR IGNORE INTO produk VALUES
 (1,'Kaos Putih M',75000,10), (2,'Hoodie Hitam L',180000,5), (3,'Topi Navy',50000,8);
`);

export const semuaProduk = () => db.prepare("SELECT * FROM produk").all();

export function buatPesanan({ produk_id, jumlah }) {
  if (!Number.isInteger(jumlah) || jumlah < 1) return { error: "Jumlah tidak valid" };
  const hasil = db.prepare("UPDATE produk SET stok = stok - ? WHERE id = ? AND stok >= ?")
    .run(jumlah, produk_id, jumlah);
  if (hasil.changes === 0) return { error: "Stok tidak cukup atau produk tidak ada" };
  const p = db.prepare("SELECT harga FROM produk WHERE id = ?").get(produk_id);
  const order = db.prepare("INSERT INTO pesanan (produk_id, jumlah) VALUES (?, ?)").run(produk_id, jumlah);
  return { nomor: Number(order.lastInsertRowid), total: p.harga * jumlah };
}
