import { prisma } from "@/lib/db";
import { formatTanggalID, formatWaktuWIB } from "@/lib/utils/date";
import type { RiwayatEditKasDTO } from "@/modules/kas/queries";

export type OperasionalDTO = {
  id: string;
  arusKasId: string;
  cabangId: string | null;
  cabangNama: string;
  tanggal: string;
  tanggalInput: string;
  metodeKas: "TUNAI" | "REKENING";
  keterangan: string;
  jumlah: number;
  hargaSatuan: number;
  totalHarga: number;
  penerima: string;
  nomorRef: string;
  penginput: string;
  riwayatEdit: RiwayatEditKasDTO[];
};

export async function getOperasionalList(
  cabangId?: string | null
): Promise<OperasionalDTO[]> {
  const rows = await prisma.operasionalLain.findMany({
    where: cabangId ? { cabangId } : undefined,
    include: {
      cabang: { select: { nama: true } },
      arusKas: {
        select: {
          nomorRef: true,
          penerima: true,
          metodeKas: true,
          riwayatEdit: {
            include: { editedBy: { select: { nama: true } } },
            orderBy: { createdAt: "desc" },
          },
        },
      },
      user: { select: { nama: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return rows.map((o) => ({
    id: o.id,
    arusKasId: o.arusKasId,
    cabangId: o.cabangId,
    cabangNama: o.cabang?.nama ?? "Bekasi",
    tanggal: formatTanggalID(o.tanggal),
    tanggalInput: o.tanggal.toISOString().slice(0, 10),
    metodeKas: o.metodeKas ?? o.arusKas.metodeKas ?? "TUNAI",
    keterangan: o.keterangan,
    jumlah: Number(o.jumlah),
    hargaSatuan: Number(o.hargaSatuan),
    totalHarga: Number(o.totalHarga),
    penerima: o.arusKas.penerima ?? "—",
    nomorRef: o.arusKas.nomorRef,
    penginput: o.user.nama,
    riwayatEdit: o.arusKas.riwayatEdit.map((h) => ({
      id: h.id,
      sumber: h.sumber,
      alasanEdit: h.alasanEdit,
      ringkasanPerubahan: h.ringkasanPerubahan,
      nominalSebelum: Number(h.nominalSebelum),
      nominalSesudah: Number(h.nominalSesudah),
      editedByNama: h.editedBy.nama,
      createdAtLabel: formatWaktuWIB(h.createdAt),
    })),
  }));
}

export { getSaldoKas, getSaldoKasDetail } from "@/modules/kas/queries";
