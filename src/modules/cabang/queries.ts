import { prisma } from "@/lib/db";

export type CabangDTO = {
  id: string;
  kode: string;
  nama: string;
  alamat: string | null;
  tambahanOngkirPerSatuan: number;
  isActive: boolean;
  jumlahAdmin: number;
  jumlahPerjalanan: number;
};

export type CabangOption = {
  id: string;
  kode: string;
  nama: string;
  tambahanOngkirPerSatuan?: number;
};

export async function getCabangList(): Promise<CabangDTO[]> {
  const rows = await prisma.cabang.findMany({
    include: {
      _count: {
        select: {
          users: true,
          perjalanan: true,
        },
      },
    },
    orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
  });

  return rows.map((c) => ({
    id: c.id,
    kode: c.kode,
    nama: c.nama,
    alamat: c.alamat,
    tambahanOngkirPerSatuan: Number(c.tambahanOngkirPerSatuan),
    isActive: c.isActive,
    jumlahAdmin: c._count.users,
    jumlahPerjalanan: c._count.perjalanan,
  }));
}

export async function getCabangAktifOptions(): Promise<CabangOption[]> {
  const rows = await prisma.cabang.findMany({
    where: { isActive: true },
    select: { id: true, kode: true, nama: true, tambahanOngkirPerSatuan: true },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((c) => ({
    id: c.id,
    kode: c.kode,
    nama: c.nama,
    tambahanOngkirPerSatuan: Number(c.tambahanOngkirPerSatuan),
  }));
}

export async function getSemuaCabangOptions(): Promise<CabangOption[]> {
  const rows = await prisma.cabang.findMany({
    select: { id: true, kode: true, nama: true, tambahanOngkirPerSatuan: true },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((c) => ({
    id: c.id,
    kode: c.kode,
    nama: c.nama,
    tambahanOngkirPerSatuan: Number(c.tambahanOngkirPerSatuan),
  }));
}
