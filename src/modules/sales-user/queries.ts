import { prisma } from "@/lib/db";
import { statusDokumen, type AlertDokumen } from "@/lib/utils/alerts";
import { formatDateInputWIB } from "@/lib/utils/date";

export type SalesSimDTO = {
  id: string;
  noSim: string;
  jenisSim: string;
  masaBerlakuSim: string;
  alert: AlertDokumen;
};

export type SalesDTO = {
  id: string;
  nama: string;
  username: string;
  telepon: string | null;
  isActive: boolean;
  jenisKelamin: string | null;
  tempatLahir: string | null;
  tanggalLahir: string | null;
  alamat: string | null;
  sims: SalesSimDTO[];
};

export type SalesOptionDTO = {
  id: string;
  nama: string;
  username: string;
  telepon: string | null;
};

export async function getSalesList(): Promise<SalesDTO[]> {
  const rows = await prisma.user.findMany({
    where: { role: "SALES" },
    include: {
      salesProfile: {
        include: { sims: { orderBy: { masaBerlakuSim: "asc" } } },
      },
    },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
  });

  return rows.map((u) => ({
    id: u.id,
    nama: u.nama,
    username: u.username,
    telepon: u.telepon,
    isActive: u.isActive,
    jenisKelamin: u.salesProfile?.jenisKelamin ?? null,
    tempatLahir: u.salesProfile?.tempatLahir ?? null,
    tanggalLahir: u.salesProfile?.tanggalLahir
      ? formatDateInputWIB(u.salesProfile.tanggalLahir)
      : null,
    alamat: u.salesProfile?.alamat ?? null,
    sims: (u.salesProfile?.sims ?? []).map((s) => ({
      id: s.id,
      noSim: s.noSim,
      jenisSim: s.jenisSim,
      masaBerlakuSim: formatDateInputWIB(s.masaBerlakuSim),
      alert: statusDokumen(s.masaBerlakuSim),
    })),
  }));
}

export async function getSalesAktifOptions(): Promise<SalesOptionDTO[]> {
  return prisma.user.findMany({
    where: { role: "SALES", isActive: true },
    select: { id: true, nama: true, username: true, telepon: true },
    orderBy: { nama: "asc" },
  });
}
