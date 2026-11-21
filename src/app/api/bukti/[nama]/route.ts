import { createReadStream } from "fs";
import { stat } from "fs/promises";
import path from "path";
import { Readable } from "stream";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dirUpload } from "@/lib/upload";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ nama: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response("Tidak berwenang.", { status: 401 });
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { isActive: true, role: true },
  });
  if (!dbUser || !dbUser.isActive) {
    return new Response("Tidak berwenang.", { status: 401 });
  }

  const { nama } = await params;
  // Guard path traversal: hanya nama file polos, tanpa slash / titik ganda.
  if (!/^[A-Za-z0-9._-]+\.jpg$/.test(nama) || nama.includes("..")) {
    return new Response("Nama file tidak valid.", { status: 400 });
  }

  // Otorisasi kepemilikan file bukti (Anti-IDOR):
  // - SUPER_ADMIN: berhak memeriksa seluruh bukti perjalanan & nota servis.
  // - DRIVER     : hanya berhak melihat foto bukti dari perjalanan miliknya sendiri.
  // - Role lain  : ditolak (403).
  if (dbUser.role === "DRIVER") {
    const milikDriver = await prisma.biayaPerjalanan.findFirst({
      where: {
        fotoBuktiUrl: `/uploads/${nama}`,
        laporan: { perjalanan: { driverId: session.user.id } },
      },
      select: { id: true },
    });
    if (!milikDriver) {
      return new Response("Akses bukti ditolak.", { status: 403 });
    }
  } else if (dbUser.role !== "SUPER_ADMIN") {
    return new Response("Akses bukti ditolak.", { status: 403 });
  }

  const berkas = path.join(dirUpload(), nama);
  try {
    const info = await stat(berkas);
    if (!info.isFile()) throw new Error("bukan file");

    const stream = Readable.toWeb(createReadStream(berkas)) as ReadableStream;
    return new Response(stream, {
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Length": String(info.size),
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; img-src 'self'",
        // private: boleh di-cache browser, TIDAK boleh oleh proxy/CDN.
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch {
    return new Response("Bukti tidak ditemukan.", { status: 404 });
  }
}
