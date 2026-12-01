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
    select: {
      isActive: true,
      role: true,
      cabangId: true,
      adminProfile: { select: { allowedMenus: true } },
    },
  });
  if (!dbUser || !dbUser.isActive) {
    return new Response("Tidak berwenang.", { status: 401 });
  }

  const { nama } = await params;
  // Guard path traversal: hanya nama file polos, tanpa slash / titik ganda.
  if (!/^[A-Za-z0-9._-]+\.jpg$/.test(nama) || nama.includes("..")) {
    return new Response("Nama file tidak valid.", { status: 400 });
  }

  // Otorisasi kepemilikan file bukti (Anti-IDOR + Isolasi Cabang):
  // - SUPER_ADMIN: berhak memeriksa seluruh bukti perjalanan & nota servis.
  // - ADMIN      : hanya jika punya izin verifikasi/perjalanan, dan jika terikat
  //                cabang hanya boleh melihat bukti trip milik cabangnya sendiri.
  // - DRIVER     : hanya berhak melihat foto bukti dari perjalanan miliknya sendiri.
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
  } else if (dbUser.role === "SALES") {
    const urlFoto = `/uploads/${nama}`;
    const milikSales = await prisma.kunjunganSales.findFirst({
      where: {
        salesId: session.user.id,
        OR: [
          { fotoLokasiUrl: urlFoto },
          { fotoHasilTrialUrl: urlFoto },
          { fotoPenawaranUrl: urlFoto },
          { fotoBuktiBatalUrl: urlFoto },
        ],
      },
      select: { id: true },
    });
    if (!milikSales) {
      return new Response("Akses bukti ditolak.", { status: 403 });
    }
  } else if (dbUser.role === "ADMIN") {
    const menus = dbUser.adminProfile?.allowedMenus ?? [];
    const urlFoto = `/uploads/${nama}`;
    const canLogistik =
      menus.includes("verifikasi") || menus.includes("perjalanan");
    const canSales = menus.includes("kunjungan_sales");

    if (!canLogistik && !canSales) {
      return new Response("Akses bukti ditolak.", { status: 403 });
    }

    let allowed = false;
    if (canSales) {
      const milikKunjungan = await prisma.kunjunganSales.findFirst({
        where: {
          OR: [
            { fotoLokasiUrl: urlFoto },
            { fotoHasilTrialUrl: urlFoto },
            { fotoPenawaranUrl: urlFoto },
            { fotoBuktiBatalUrl: urlFoto },
          ],
        },
        select: { id: true },
      });
      if (milikKunjungan) allowed = true;
    }
    if (!allowed && canLogistik) {
      if (!dbUser.cabangId) {
        allowed = true;
      } else {
        const milikCabang = await prisma.biayaPerjalanan.findFirst({
          where: {
            fotoBuktiUrl: urlFoto,
            laporan: { perjalanan: { cabangId: dbUser.cabangId } },
          },
          select: { id: true },
        });
        if (milikCabang) allowed = true;
      }
    }
    if (!allowed) {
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
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch {
    return new Response("Bukti tidak ditemukan.", { status: 404 });
  }
}
