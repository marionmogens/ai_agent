node --env-file=.env server.js

# Cara kerja toko-bot

Alur: browser → server.js → ai.js (LLM) → tool (SQL / RAG) → balasan.

## db.js: database (SQL)
| Syntax | Fungsi |
|---|---|
| `new DatabaseSync("toko.db")` | membuka/membuat file database |
| `db.exec(...)` | menjalankan SQL untuk membuat tabel dan isi awal |
| `INSERT OR IGNORE` | isi data hanya kalau belum ada |
| `prepare(...).all() / get() / run()` | ambil semua baris / satu baris / ubah data |
| `?` | tempat nilai, mencegah SQL injection |
| `stok >= ?` | stok tidak bisa jadi minus |

## ai.js: LLM, RAG, tool calling, agent
| Syntax | Konsep dan fungsi |
|---|---|
| `fetch(..., {method:"POST"})` | API: meminta jawaban ke Gemini |
| `process.env.GEMINI_API_KEY` | membaca key rahasia dari .env |
| `system` | prompt: aturan untuk bot |
| `split("## ")` | RAG: memotong dokumen jadi beberapa bagian |
| `embed()` | embedding: teks jadi deretan angka |
| `mirip()` | cosine similarity: seberapa dekat maknanya |
| `indeks ??=` | hitung sekali saja; `indeks` ini vector database versi mini (di memori) |
| `.sort().slice(0, 2)` | ambil 2 potongan paling relevan |
| `functionDeclarations` | memberi tahu LLM tool apa yang tersedia |
| `jalankan[f.name](f.args)` | programmu yang menjalankan tool, bukan LLM |
| `functionResponse` | hasil tool dikirim balik ke LLM |
| `for (langkah < 5)` | agent: berulang pakai tool sampai selesai, dibatasi 5 kali |

## server.js: backend
| Syntax | Fungsi |
|---|---|
| `createServer(...).listen(3000)` | menyalakan server di port 3000 |
| `req.url`, `req.method` | menentukan permintaan apa yang masuk |
| `for await (const c of req)` | membaca isi pesan yang dikirim browser |
| `JSON.parse / stringify` | teks ke objek dan sebaliknya |
| `LIMIT 11` + `reverse()` | ambil riwayat terbaru, urutkan lama ke baru |
| `try / catch` | error tidak mematikan server |

## index.html: website
| Syntax | Fungsi |
|---|---|
| `fetch("/produk")` | ambil stok dari database lewat server |
| `setInterval(muatProduk, 3000)` | stok diperbarui tiap 3 detik |
| `textContent` | menampilkan teks dengan aman (tanpa menjalankan HTML) |
| `e.preventDefault()` | form tidak me-reload halaman |
| `crypto.randomUUID()` | ID sesi supaya riwayat tiap pengunjung terpisah |

## toko.md
Dokumen info toko. Judul `##` jadi batas potongan RAG. Ubah isinya lalu restart server.

## Sebelum dipakai client
Belum ada: login admin, batas jumlah chat (rate limit), konfirmasi pesanan yang dijaga kode (sekarang hanya lewat prompt), data pembeli, webhook WhatsApp, dan deploy.
