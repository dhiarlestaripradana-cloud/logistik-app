import { prisma } from "@/lib/db";
import { formatTanggalID } from "@/lib/utils/date";

export type OperasionalDTO = {
  id: string;
  cabangId: string | null;
  cabangNama: string;
  tanggal: string;
  metodeKas: "TUNAI" | "REKENING";
  keterangan: string;
  jumlah: number;
  hargaSatuan: number;
  totalHarga: number;
  penerima: string;
  nomorRef: string;
  penginput: string;
};

export async function getOperasionalList(
  cabangId?: string | null
): Promise<OperasionalDTO[]> {
  const rows = await prisma.operasionalLain.findMany({
    where: cabangId ? { cabangId } : undefined,
    include: {
      cabang: { select: { nama: true } },
      arusKas: { select: { nomorRef: true, penerima: true, metodeKas: true } },
      user: { select: { nama: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return rows.map((o) => ({
    id: o.id,
    cabangId: o.cabangId,
    cabangNama: o.cabang?.nama ?? "Bekasi",
    tanggal: formatTanggalID(o.tanggal),
    metodeKas: o.metodeKas ?? o.arusKas.metodeKas ?? "TUNAI",
    keterangan: o.keterangan,
    jumlah: Number(o.jumlah),
    hargaSatuan: Number(o.hargaSatuan),
    totalHarga: Number(o.totalHarga),
    penerima: o.arusKas.penerima ?? "—",
    nomorRef: o.arusKas.nomorRef,
    penginput: o.user.nama,
  }));
}

export { getSaldoKas, getSaldoKasDetail } from "@/modules/kas/queries";
