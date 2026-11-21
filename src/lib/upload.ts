import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";

// -------------------------------------------------------------
//  Penyimpanan foto bukti (struk BBM, nota servis, bukti steam).
//  PENTING: file TIDAK boleh di public/ — Next.js hanya melayani isi
//  public/ yang ada saat BUILD, sehingga upload runtime bisa 404.
//  Disimpan di UPLOAD_DIR (volume Docker) & disajikan lewat
//  /api/bukti/[nama] yang mengecek sesi login lebih dulu.
// -------------------------------------------------------------

const MAKS_BYTES = 2 * 1024 * 1024;

// Validasi magic bytes (header biner asli file) agar penyerang tidak bisa
// mengunggah file berbahaya (HTML/script/executable) yang menyamar sebagai image/*.
function isValidImageBuffer(buf: Buffer): boolean {
  // JPEG: FF D8 FF
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return true;
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return true;
  }
  // WebP: "RIFF" .... "WEBP"
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return true;
  }
  return false;
}

export function dirUpload(): string {
  return process.env.UPLOAD_DIR ?? path.join(process.cwd(), "data", "uploads");
}

export async function simpanFotoBukti(file: File, prefix: string): Promise<string> {
  if (!(file instanceof File) || file.size === 0)
    throw new Error("Foto bukti tidak valid / kosong.");
  if (!file.type.startsWith("image/"))
    throw new Error("File bukti harus berupa gambar.");
  if (file.size > MAKS_BYTES)
    throw new Error("Ukuran foto melebihi 2MB — kompresi klien gagal?");

  const buf = Buffer.from(await file.arrayBuffer());
  if (!isValidImageBuffer(buf)) {
    throw new Error(
      "Isi file bukan gambar valid (hanya format JPEG, PNG, atau WebP yang diizinkan)."
    );
  }
  const aman = prefix.replace(/[^a-zA-Z0-9-]/g, "");
  const nama = `${aman}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.jpg`;

  const dir = dirUpload();
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, nama), buf);

  return `/uploads/${nama}`;
}