import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { db, semuaProduk } from "./db.js";
import { jawab } from "./ai.js";

const kirim = (res, data, status = 200) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
};
const simpan = (sesi, role, isi) =>
  db.prepare("INSERT INTO chat (sesi, role, isi) VALUES (?, ?, ?)").run(sesi, role, isi);

createServer(async (req, res) => {
  try {
    if (req.url === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(readFileSync("index.html"));
    }
    if (req.url === "/produk") return kirim(res, semuaProduk());
    if (req.url === "/chat" && req.method === "POST") {
      let body = "";
      for await (const c of req) body += c;
      const { sesi, pesan } = JSON.parse(body);
      simpan(sesi, "user", pesan);
      const riwayat = db.prepare("SELECT role, isi FROM chat WHERE sesi = ? ORDER BY id DESC LIMIT 11").all(sesi).reverse();
      const balasan = await jawab(riwayat);
      simpan(sesi, "model", balasan);
      return kirim(res, { balasan });
    }
    kirim(res, { error: "Tidak ditemukan" }, 404);
  } catch (e) {
    console.error(e);
    kirim(res, { balasan: "Server error, cek terminal." }, 500);
  }
}).listen(3000, () => console.log("http://localhost:3000"));
