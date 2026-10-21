"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma, type BiayaPerjalanan, type TujuanPerjalanan } from "@prisma/client";
import { prisma } from "@/lib/db";
import { pesanErrorPrisma } from "@/lib/prisma-error";
import { requireAdmin } from "@/lib/auth-guard";
import type { ActionState } from "@/lib/action-state";
import { generateNomor } from "@/lib/utils/nomor";

class VerifError extends Error {}

const toMoney = (n: number): number => Math.round(n * 100) / 100;
const BATAS_SERVIS_KM = 100;

// =====================================================================
//  PURE HELPER: Kalkulasi Rekonsiliasi Kas Trip (Single Source of Truth)
// =====================================================================
interface HasilRekonsiliasiTrip {
  uangJalan: number;
  komitmenDibawa: number;
  komitmenTerkirim: number;
  totalBiayaDriver: number;
  totalTunaiDibawa: number;
  totalRealisasi: number;
  selisih: number;
}

function hitungRekonsiliasiTrip(
  uangJalanInput: Prisma.Decimal | number,
  tujuanList: Pick<TujuanPerjalanan, "uangSatpam" | "uangGudang" | "statusDrop">[],
  biayaList: Pick<BiayaPerjalanan, "nominal">[]
): HasilRekonsiliasiTrip {
  const uangJalan = toMoney(Number(uangJalanInput));

  // Uang satpam & gudang yang dibawa dari kantor (seluruh rute awal)
  const komitmenDibawa = toMoney(
    tujuanList.reduce((acc, t) => acc + Number(t.uangSatpam) + Number(t.uangGudang), 0)
  );

  // Uang satpam & gudang yang sah terpakai HANYA untuk tujuan yang TERKIRIM
  const komitmenTerkirim = toMoney(
    tujuanList
      .filter((t) => t.statusDrop === "TERKIRIM")
      .reduce((acc, t) => acc + Number(t.uangSatpam) + Number(t.uangGudang), 0)
  );

  const totalBiayaDriver = toMoney(
    biayaList.reduce((acc, b) => acc + Number(b.nominal), 0)
  );

  const totalTunaiDibawa = toMoney(uangJalan + komitmenDibawa);
  const totalRealisasi = toMoney(totalBiayaDriver + komitmenTerkirim);
  const selisih = toMoney(totalTunaiDibawa - totalRealisasi);

  return {
    uangJalan,
    komitmenDibawa,
    komitmenTerkirim,
    totalBiayaDriver,
    totalTunaiDibawa,
    totalRealisasi,
    selisih,
  };
}

// =====================================================================
//  ① MINTA REVISI
// =====================================================================
export async function mintaRevisi(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireAdmin();
  } catch {
    return { error: "Akses ditolak." };
  }

  const tripId = String(formData.get("tripId") ?? "");
  const catatan = String(formData.get("catatan") ?? "").trim();
  if (catatan.length < 5) {
    return {
      error: "Catatan revisi wajib diisi (minimal 5 karakter) agar driver paham apa yang harus diperbaiki.",
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const trip = await tx.perjalanan.findFirst({
        where: { id: tripId, status: "MENUNGGU_VERIFIKASI" },
        include: { laporan: { select: { id: true } } },
      });
      if (!trip?.laporan) throw new VerifError("Laporan tidak ditemukan / sudah diproses.");

      await tx.laporanDriver.update({
        where: { id: trip.laporan.id },
        data: { status: "PERLU_REVISI", catatanAdmin: catatan },
      });
      await tx.perjalanan.update({
        where: { id: tripId },
        data: { status: "BERJALAN" },
      });
    });
  } catch (e) {
    if (e instanceof VerifError) return { error: e.message };
    return { error: pesanErrorPrisma(e, "mengirim permintaan revisi") };
  }

  revalidatePath("/verifikasi");
  revalidatePath("/perjalanan");
  revalidatePath("/tugas");
  redirect("/verifikasi?sukses=1");
}

// =====================================================================
//  ② SETUJUI & SETTLEMENT KAS (Clean Code & Auto-Cleanup)
// =====================================================================
export async function setujuiSettlement(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return { error: "Akses ditolak." };
  }

  const tripId = String(formData.get("tripId") ?? "");

  try {
    await prisma.$transaction(
      async (tx) => {
        const trip = await tx.perjalanan.findFirst({
          where: { id: tripId, status: "MENUNGGU_VERIFIKASI" },
          include: {
            laporan: { include: { biaya: true } },
            tujuan: true,
            kendaraan: true,
            driver: { select: { nama: true } },
          },
        });

        if (!trip?.laporan || trip.laporan.status !== "SUBMITTED" || trip.kmAkhir === null) {
          throw new VerifError("Trip tidak valid untuk settlement / sudah diproses.");
        }

        // 1. Otomatis ubah tujuan yang masih menggantung (MENUNGGU) menjadi GAGAL (Batal Kirim)
        const adaTujuanMenggantung = trip.tujuan.some((t) => t.statusDrop === "MENUNGGU");
        if (adaTujuanMenggantung) {
          await tx.tujuanPerjalanan.updateMany({
            where: { perjalananId: trip.id, statusDrop: "MENUNGGU" },
            data: { statusDrop: "GAGAL" },
          });
        }

        // Sinkronisasi state array tujuan di memori setelah updateMany
        const tujuanFinal = trip.tujuan.map((t) => ({
          ...t,
          statusDrop: t.statusDrop === "MENUNGGU" ? ("GAGAL" as const) : t.statusDrop,
        }));

        // 2. Kalkulasi rekonsiliasi bersih menggunakan pure helper
        const rekon = hitungRekonsiliasiTrip(
          trip.uangJalan,
          tujuanFinal,
          trip.laporan.biaya
        );

        // 3. Ambil saldo kas terakhir
        const lastKas = await tx.arusKas.findFirst({
          orderBy: { createdAt: "desc" },
          select: { saldoSesudah: true },
        });
        let saldo = lastKas ? Number(lastKas.saldoSesudah) : 0;

        // 4. Catat e1 (Kasbon Keluar) HANYA JIKA ada uang tunai yang dibawa (> 0)
        //    Mencegah baris sampah "Rp 0" di Buku Kas Umum
        if (rekon.totalTunaiDibawa > 0) {
          saldo = toMoney(saldo - rekon.totalTunaiDibawa);
          await tx.arusKas.create({
            data: {
              nomorRef: await generateNomor(tx, "KAS"),
              tanggal: new Date(),
              tipe: "KELUAR",
              kategori: "SETTLEMENT_TRIP",
              nominal: rekon.totalTunaiDibawa,
              keterangan: `Total tunai ${trip.nomorSj} (uang jalan ${rekon.uangJalan.toLocaleString("id-ID")} + uang drop ${rekon.komitmenDibawa.toLocaleString("id-ID")}) — realisasi ${rekon.totalRealisasi.toLocaleString("id-ID")}`,
              pemberi: "Kas Perusahaan",
              penerima: trip.driver.nama,
              perjalananId: trip.id,
              saldoSesudah: saldo,
              dibuatOleh: session.user.id,
            },
          });
        }

        // 5. Catat e2 (Selisih: Pengembalian Sisa Kasbon atau Reimburse Kekurangan)
        if (rekon.selisih > 0) {
          saldo = toMoney(saldo + rekon.selisih);
          await tx.arusKas.create({
            data: {
              nomorRef: await generateNomor(tx, "KAS"),
              tanggal: new Date(),
              tipe: "MASUK",
              kategori: "SETTLEMENT_TRIP",
              nominal: rekon.selisih,
              keterangan: `Pengembalian sisa uang jalan ${trip.nomorSj}`,
              pemberi: trip.driver.nama,
              penerima: "Kas Perusahaan",
              perjalananId: trip.id,
              saldoSesudah: saldo,
              dibuatOleh: session.user.id,
            },
          });
        } else if (rekon.selisih < 0) {
          const nominalReimburse = Math.abs(rekon.selisih);
          saldo = toMoney(saldo - nominalReimburse);
          await tx.arusKas.create({
            data: {
              nomorRef: await generateNomor(tx, "KAS"),
              tanggal: new Date(),
              tipe: "KELUAR",
              kategori: "SETTLEMENT_TRIP",
              nominal: nominalReimburse,
              keterangan: `Penggantian kekurangan biaya (reimburse) ${trip.nomorSj}`,
              pemberi: "Kas Perusahaan",
              penerima: trip.driver.nama,
              perjalananId: trip.id,
              saldoSesudah: saldo,
              dibuatOleh: session.user.id,
            },
          });
        }

        // 6. Sahkan Laporan & Selesaikan Perjalanan
        await tx.laporanDriver.update({
          where: { id: trip.laporan.id },
          data: { status: "DISETUJUI" },
        });

        await tx.perjalanan.update({
          where: { id: trip.id },
          data: {
            status: "SELESAI",
            totalRealisasi: rekon.totalRealisasi,
            selisih: rekon.selisih,
            verifiedBy: session.user.id,
            verifiedAt: new Date(),
          },
        });

        // 7. Update Odometer & Kembalikan Status Kendaraan
        const kendaraan = trip.kendaraan;
        const odometerBaru = trip.kmAkhir;
        const sisaServis =
          kendaraan.kmServisTerakhir + kendaraan.intervalServisKm - odometerBaru;

        await tx.kendaraan.update({
          where: { id: kendaraan.id },
          data: {
            odometerSaatIni: odometerBaru,
            status: sisaServis <= BATAS_SERVIS_KM ? "PERLU_SERVIS" : "TERSEDIA",
          },
        });

        // 8. Auto-log Servis Darurat Lapangan (jika ada)
        const biayaDarurat = trip.laporan.biaya.filter(
          (b) => b.kategori === "SERVIS_DARURAT"
        );
        for (const b of biayaDarurat) {
          await tx.servisKendaraan.create({
            data: {
              kendaraanId: kendaraan.id,
              tanggal: new Date(),
              jenis: "DARURAT_LAPANGAN",
              kmSaatServis: odometerBaru,
              biaya: b.nominal,
              keterangan: b.keterangan ?? `Servis darurat ${trip.nomorSj}`,
              fotoNotaUrl: b.fotoBuktiUrl,
              biayaPerjalananId: b.id,
            },
          });
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (e) {
    if (e instanceof VerifError) return { error: e.message };
    console.error("Settlement gagal:", e);
    return {
      error: "Settlement gagal — tidak ada perubahan yang tersimpan (transaksi dibatalkan utuh).",
    };
  }

  revalidatePath("/verifikasi");
  revalidatePath("/perjalanan");
  revalidatePath("/kendaraan");
  revalidatePath("/kas");
  revalidatePath("/dashboard");
  revalidatePath("/tugas");
  revalidatePath("/riwayat");
  redirect("/verifikasi?sukses=1");
}