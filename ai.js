import { readFileSync } from "node:fs";
import { semuaProduk, buatPesanan } from "./db.js";

async function gemini(path, body) {
  // Model utama sibuk? Coba lagi, lalu pakai model cadangan
  const daftar = path.startsWith("gemini-3.5-flash-lite")
    ? [path, path, path.replace("gemini-3.5-flash-lite", "gemini-3.1-flash-lite")]
    : [path, path, path];

  for (let i = 0; i < daftar.length; i++) {
    console.log("Memanggil", daftar[i]);
    const mulai = Date.now();
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${daftar[i]}`, {
      method: "POST",
      signal: AbortSignal.timeout(30000),
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    console.log("Status", res.status, "dalam", Date.now() - mulai, "ms");
    if (res.ok) return data;

    const sibuk = res.status === 429 || res.status === 503;
    if (!sibuk || i === daftar.length - 1) throw new Error(data.error?.message);
    await new Promise((selesai) => setTimeout(selesai, 2000 * (i + 1))); // tunggu 2 lalu 4 detik
  }
}

// ---- RAG ----
const embed = async (text) =>
  (await gemini("gemini-embedding-2:embedContent", { content: { parts: [{ text }] } })).embedding.values;

const mirip = (a, b) => {
  let dot = 0, na = 0, nb = 0;
  a.forEach((x, i) => { dot += x * b[i]; na += x * x; nb += b[i] * b[i]; });
  return dot / Math.sqrt(na * nb);
};

const potongan = readFileSync("toko.md", "utf8").split("## ").filter(Boolean);
let indeks;

async function cariInfo(tanya) {
  indeks ??= await Promise.all(potongan.map(async (teks) => ({ teks, v: await embed(teks) })));
  const q = await embed(tanya);
  return indeks.map((d) => ({ teks: d.teks, skor: mirip(q, d.v) }))
    .sort((a, b) => b.skor - a.skor).slice(0, 2).map((d) => d.teks).join("\n");
}

// ---- TOOLS ----
const tools = [{ functionDeclarations: [
  { name: "cek_produk", description: "Daftar produk, harga, dan stok terbaru" },
  { name: "cari_info", description: "Cari aturan toko: retur, cuci, kirim, bayar",
    parameters: { type: "object", properties: { tanya: { type: "string" } }, required: ["tanya"] } },
  { name: "buat_pesanan", description: "Buat pesanan. Hanya setelah pembeli mengonfirmasi",
    parameters: { type: "object", properties: { produk_id: { type: "integer" }, jumlah: { type: "integer" } }, required: ["produk_id", "jumlah"] } },
] }];

const jalankan = {
  cek_produk: () => semuaProduk(),
  cari_info: ({ tanya }) => cariInfo(tanya),
  buat_pesanan: (args) => buatPesanan(args),
};

// ---- AGENT ----
const system = "Kamu CS toko baju. Jawab ramah dan singkat dalam bahasa Indonesia. Data produk dan aturan toko wajib diambil lewat tool, jangan mengarang. Sebelum membuat pesanan, sebutkan barang, jumlah, dan total, lalu minta konfirmasi. Kalau pembeli sudah setuju (misalnya iya, jadi, oke), panggil cek_produk untuk mendapat id lalu WAJIB panggil buat_pesanan. Jangan pernah bilang pesanan berhasil kalau buat_pesanan belum mengembalikan nomor pesanan.";

export async function jawab(riwayat) {
  const contents = riwayat.map((r) => ({ role: r.role, parts: [{ text: r.isi }] }));
  for (let langkah = 0; langkah < 5; langkah++) {
    const data = await gemini("gemini-3.5-flash-lite:generateContent", {
      systemInstruction: { parts: [{ text: `${system}\nDaftar produk terbaru: ${JSON.stringify(semuaProduk())}\nSebutan singkat cocokkan ke produk di daftar (topi = Topi Navy, hoodie = Hoodie Hitam L, kaos = Kaos Putih M). Produk dengan stok di atas 0 berarti tersedia.` }] }, contents, tools,
    });
    const isi = data.candidates[0].content;
    const panggilan = isi.parts.filter((p) => p.functionCall);
    if (!panggilan.length) {
      const balasan = isi.parts.map((p) => p.text ?? "").join("");
      console.log("Pesan:", riwayat.at(-1).isi, "| Balasan:", balasan);
      return balasan;
    }

    contents.push(isi);
    const hasil = [];
    for (const { functionCall: f } of panggilan) {
      const result = await jalankan[f.name](f.args ?? {});
      console.log("Tool", f.name, JSON.stringify(f.args ?? {}), "->", JSON.stringify(result));
      hasil.push({ functionResponse: { id: f.id, name: f.name, response: { result } } });
    }
    contents.push({ role: "user", parts: hasil });
  }
  return "Maaf, aku teruskan ke admin ya.";
}