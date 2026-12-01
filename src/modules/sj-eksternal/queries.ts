import { prisma } from "@/lib/db";
import { formatDateInputWIB, formatTanggalID } from "@/lib/utils/date";

export type SjEksternalRow = {
  id: string;
  nomorSj: string;
  cabangId: string | null;
  cabangNama: string;
  tanggal: string;
  tanggalISO: string;
  kategoriPengirim: string;
  namaPengirim: string;
  customer: string;
  kodeCustomer: string;
  wilayah: string;
  keteranganBarang: string;
  status: "DIBAWA" | "DIKEMBALIKAN";
  dibuatOleh: string;
};

export async function getSjEksternalList(
  cabangId?: string | null
): Promise<SjEksternalRow[]> {
  const rows = await prisma.suratJalanEksternal.findMany({
    where: cabangId ? { cabangId } : undefined,
    include: {
      cabang: { select: { nama: true } },
      customer: { select: { nama: true, kodeCustomer: true, wilayah: true } },
      pembuat: { select: { nama: true } },
    },
    orderBy: [{ status: "asc" }, { tanggal: "desc" }],
  });

  return rows.map((r) => ({
    id: r.id,
    nomorSj: r.nomorSj,
    cabangId: r.cabangId,
    cabangNama: r.cabang?.nama ?? "Bekasi",
    tanggal: formatTanggalID(r.tanggal),
    tanggalISO: formatDateInputWIB(r.tanggal),
    kategoriPengirim: r.kategoriPengirim,
    namaPengirim: r.namaPengirim,
    customer: r.customer.nama,
    kodeCustomer: r.customer.kodeCustomer,
    wilayah: r.customer.wilayah,
    keteranganBarang: r.keteranganBarang,
    status: r.status,
    dibuatOleh: r.pembuat.nama,
  }));
}

export type CustomerOpsiEksternal = {
  id: string;
  kodeCustomer: string;
  nama: string;
  alamat: string;
  wilayah: string;
};

export async function getCustomerOpsiEksternal(): Promise<CustomerOpsiEksternal[]> {
  return prisma.customer.findMany({
    where: { isActive: true },
    select: { id: true, kodeCustomer: true, nama: true, alamat: true, wilayah: true },
    orderBy: { nama: "asc" },
  });
}

export type SjEksternalDetail = SjEksternalRow & {
  alamat: string;
  telepon: string | null;
  pic: string | null;
};

export async function getSjEksternalDetail(
  id: string
): Promise<SjEksternalDetail | null> {
  const r = await prisma.suratJalanEksternal.findUnique({
    where: { id },
    include: {
      cabang: { select: { nama: true } },
      customer: true,
      pembuat: { select: { nama: true } },
    },
  });
  if (!r) return null;

  return {
    id: r.id,
    nomorSj: r.nomorSj,
    cabangId: r.cabangId,
    cabangNama: r.cabang?.nama ?? "Bekasi",
    tanggal: formatTanggalID(r.tanggal),
    tanggalISO: formatDateInputWIB(r.tanggal),
    kategoriPengirim: r.kategoriPengirim,
    namaPengirim: r.namaPengirim,
    customer: r.customer.nama,
    kodeCustomer: r.customer.kodeCustomer,
    wilayah: r.customer.wilayah,
    keteranganBarang: r.keteranganBarang,
    status: r.status,
    dibuatOleh: r.pembuat.nama,
    alamat: r.customer.alamat,
    telepon: r.customer.telepon,
    pic: r.customer.pic,
  };
}
