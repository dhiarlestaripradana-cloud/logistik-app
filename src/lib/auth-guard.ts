import type { Role } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

// Verifikasi ganda terhadap database agar pencabutan akses (isActive = false)
// atau perubahan role langsung berlaku seketika tanpa menunggu JWT kadaluarsa.
export async function verifyActiveSession(allowedRoles: readonly Role[]) {
  const session = await auth();
  if (!session?.user?.id) return null;

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { isActive: true, role: true, nama: true },
  });
  if (!dbUser || !dbUser.isActive || !allowedRoles.includes(dbUser.role)) {
    return null;
  }

  session.user.role = dbUser.role;
  session.user.nama = dbUser.nama;
  return session;
}

// Gerbang otorisasi Server Action. Middleware menjaga RUTE,
// guard ini menjaga AKSI — pertahanan berlapis.
export async function requireAdmin() {
  const session = await verifyActiveSession(["SUPER_ADMIN"]);
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}

// Guard role DRIVER — dipakai seluruh query & action portal driver.
// KEAMANAN MUTLAK: pemanggil WAJIB memakai session.user.id sebagai filter
// driverId di setiap query (scoping server-side, bukan sekadar sembunyi di UI).
export async function requireDriver() {
  const session = await verifyActiveSession(["DRIVER"]);
  if (!session) {
    throw new Error("Tidak berwenang: area ini khusus Driver.");
  }
  return session;
}

// Guard area kantor: SUPER_ADMIN & OPERASIONAL sama-sama boleh —
// dipakai HANYA oleh pencatatan PENGELUARAN operasional. Penambahan
// modal (MASUK) tetap requireAdmin (Segregation of Duties, Revisi Final #2).
export async function requireKantor() {
  const session = await verifyActiveSession(["SUPER_ADMIN", "OPERASIONAL"]);
  if (!session) {
    throw new Error("Tidak berwenang: aksi ini khusus staf kantor.");
  }
  return session;
}
