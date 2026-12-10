"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { pesanErrorPrisma } from "@/lib/prisma-error";
import {
  assertCabangAccess,
  getDefaultCabangId,
  requirePermission,
} from "@/lib/auth-guard";
import type { ActionState } from "@/lib/action-state";
import { statusArmadaBerdasarkanServis } from "@/lib/utils/armada";
import {
  formatDateInputWIB,
  formatRupiah,
  parseDateOnlyUTC,
  todayDateWIB,
} from "@/lib/utils/date";
import { ambilSaldoTerakhirTx, catatMutasiKasTx, KasError } from "@/modules/kas/ledger";
import { hitungRekonsiliasiTrip } from "./queries";

class VerifError extends Error {}

// =====================================================================
//  ① MINTA REVISI
// =====================================================================
export async function mintaRevisi(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  let ctx;
  try {
    ctx = await requirePermission("verifikasi");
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
        include: {
          laporan: { select: { id: true } },
          kendaraan: { select: { id: true, status: true, nomorPolisi: true } },
          driver: { select: { id: true, nama: true } },
        },
      });
      if (!trip?.laporan)
        throw new VerifError("Laporan tidak ditemukan / sudah diproses.");
      try {
        assertCabangAccess(ctx, trip.cabangId);
      } catch (err) {
        throw new VerifError((err as Error).message);
      }

      // Cegah bentrok 2 trip BERJALAN pada driver yang sama (setelah auto-release saat submitLaporan)
      const tripAktifLainDriver = await tx.perjalanan.findFirst({
        where: {
          driverId: trip.driverId,
          id: { not: tripId },
          status: { in: ["DITUGASKAN", "BERJALAN"] },
        },
        select: { nomorSj: true },
      });
      if (tripAktifLainDriver) {
        throw new VerifError(
          `Driver ${trip.driver.nama} sedang memegang Surat Jalan aktif baru (${tripAktifLainDriver.nomorSj}). ` +
            `Selesaikan tugas berjalan tersebut terlebih dahulu sebelum mengembalikan laporan ini ke status BERJALAN.`
        );
      }

      await tx.laporanDriver.update({
        where: { id: trip.laporan.id },
        data: { status: "PERLU_REVISI", catatanAdmin: catatan },
      });
      await tx.perjalanan.update({
        where: { id: tripId },
        data: { status: "BERJALAN" },
      });

      // Hanya kunci kembali armada ke DALAM_PERJALANAN jika tidak sedang DALAM_SERVIS / NONAKTIF
      if (
        trip.kendaraan.status === "TERSEDIA" ||
        trip.kendaraan.status === "PERLU_SERVIS"
      ) {
        await tx.kendaraan.update({
          where: { id: trip.kendaraanId },
          data: { status: "DALAM_PERJALANAN" },
        });
      }
    });
  } catch (e) {
    if (e instanceof VerifError) return { error: e.message };
    return { error: pesanErrorPrisma(e, "mengirim permintaan revisi") };
  }

  revalidatePath("/verifikasi");
  revalidatePath("/perjalanan");
  revalidatePath("/kendaraan");
  revalidatePath("/dashboard");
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
  let ctx;
  try {
    ctx = await requirePermission("verifikasi");
  } catch {
    return { error: "Akses ditolak." };
  }

  const tripId = String(formData.get("tripId") ?? "");
  const fallbackCabangId = await getDefaultCabangId();

  try {
    await prisma.$transaction(
      async (tx) => {
        const trip = await tx.perjalanan.findFirst({
          where: { id: tripId, status: "MENUNGGU_VERIFIKASI" },
          include: {
            cabang: { select: { nama: true } },
            laporan: { include: { biaya: true } },
            tujuan: true,
            kendaraan: true,
            driver: { select: { nama: true } },
          },
        });

        if (!trip?.laporan || trip.laporan.status !== "SUBMITTED" || trip.kmAkhir === null) {
          throw new VerifError("Trip tidak valid untuk settlement / sudah diproses.");
        }
        try {
          assertCabangAccess(ctx, trip.cabangId);
        } catch (err) {
          throw new VerifError((err as Error).message);
        }

        const tripCabangId = trip.cabangId ?? fallbackCabangId;
        const cabangLabel = trip.cabang?.nama ?? "Bekasi";

        // 1. Otomatis ubah tujuan yang masih menggantung (MENUNGGU) menjadi GAGAL (Batal Kirim)
        const adaTujuanMenggantung = trip.tujuan.some((t) => t.statusDrop === "MENUNGGU");
        if (adaTujuanMenggantung) {
          await tx.tujuanPerjalanan.updateMany({
            where: { perjalananId: trip.id, statusDrop: "MENUNGGU" },
            data: { statusDrop: "GAGAL" },
          });
        }

        const tujuanFinal = trip.tujuan.map((t) => ({
          ...t,
          statusDrop: t.statusDrop === "MENUNGGU" ? ("GAGAL" as const) : t.statusDrop,
        }));

        // 2. Kalkulasi rekonsiliasi bersih menggunakan pure helper tunggal
        const rekon = hitungRekonsiliasiTrip(
          trip.uangJalan,
          tujuanFinal,
          trip.laporan.biaya
        );

        // 3. Pastikan saldo dompet CABANG TERKAIT mencukupi agar Buku Kas cabang tidak pernah minus
        const metodeKas = trip.metodeUangJalan;
        const labelDompet =
          metodeKas === "REKENING" ? "Dompet Rekening" : "Dompet Tunai";
        const saldoAwal = await ambilSaldoTerakhirTx(tx, tripCabangId, metodeKas);
        const kebutuhanMaks = Math.max(rekon.totalTunaiDibawa, rekon.totalRealisasi);
        if (saldoAwal < kebutuhanMaks) {
          throw new VerifError(
            `Saldo ${labelDompet} Cabang ${cabangLabel} tidak mencukupi untuk settlement (${formatRupiah(saldoAwal)}). ` +
              `Dibutuhkan minimal ${formatRupiah(kebutuhanMaks)}. Catat pemasukan modal ke ${labelDompet} di Buku Kas ${cabangLabel} terlebih dahulu.`
          );
        }

        // Split tanggal sesuai alur kasir fisik:
        // - e1 (Uang Jalan + Drop KELUAR) → tanggal Surat Jalan (saat uang keluar dari laci/rekening).
        // - e2 (Pengembalian Sisa MASUK / Reimburse KELUAR) → tanggal Verifikasi (mengikuti dompet SJ).
        const tglSuratJalan = parseDateOnlyUTC(
          formatDateInputWIB(trip.tanggalBerangkat)
        );
        const tglVerifikasi = todayDateWIB();

        // 4. Catat e1 (Kasbon Keluar) HANYA JIKA ada uang yang dibawa (> 0)
        if (rekon.totalTunaiDibawa > 0) {
          await catatMutasiKasTx(tx, {
            cabangId: tripCabangId,
            tanggal: tglSuratJalan,
            tipe: "KELUAR",
            metodeKas,
            kategori: "SETTLEMENT_TRIP",
            nominal: rekon.totalTunaiDibawa,
            keterangan: `Total ${metodeKas === "REKENING" ? "transfer" : "tunai"} ${trip.nomorSj} (uang jalan ${rekon.uangJalan.toLocaleString("id-ID")} + uang drop ${rekon.komitmenDibawa.toLocaleString("id-ID")}) — realisasi ${rekon.totalRealisasi.toLocaleString("id-ID")}`,
            pemberi: "Kas Perusahaan",
            penerima: trip.driver.nama,
            perjalananId: trip.id,
            dibuatOleh: ctx.userId,
          });
        }

        // 5. Catat e2 (Selisih: Pengembalian Sisa Kasbon atau Reimburse Kekurangan) → tanggal Verifikasi
        if (rekon.selisih > 0) {
          await catatMutasiKasTx(tx, {
            cabangId: tripCabangId,
            tanggal: tglVerifikasi,
            tipe: "MASUK",
            metodeKas,
            kategori: "SETTLEMENT_TRIP",
            nominal: rekon.selisih,
            keterangan: `Pengembalian sisa uang jalan ${trip.nomorSj}`,
            pemberi: trip.driver.nama,
            penerima: "Kas Perusahaan",
            perjalananId: trip.id,
            dibuatOleh: ctx.userId,
          });
        } else if (rekon.selisih < 0) {
          const nominalReimburse = Math.abs(rekon.selisih);
          await catatMutasiKasTx(tx, {
            cabangId: tripCabangId,
            tanggal: tglVerifikasi,
            tipe: "KELUAR",
            metodeKas,
            kategori: "SETTLEMENT_TRIP",
            nominal: nominalReimburse,
            keterangan: `Penggantian kekurangan biaya (reimburse) ${trip.nomorSj}`,
            pemberi: "Kas Perusahaan",
            penerima: trip.driver.nama,
            perjalananId: trip.id,
            dibuatOleh: ctx.userId,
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
            verifiedBy: ctx.userId,
            verifiedAt: new Date(),
          },
        });

        // 7. Pastikan Odometer & Status Kendaraan tetap konsisten
        //    (Jika armada sudah dipakai di trip baru saat trip lama ini baru di-settle,
        //    jangan menimpa odometer yang lebih tinggi atau melepas status DALAM_PERJALANAN).
        const kendaraan = trip.kendaraan;
        const odometerBaru = Math.max(kendaraan.odometerSaatIni, trip.kmAkhir);
        const masihDipakaiTripLain = await tx.perjalanan.count({
          where: {
            kendaraanId: kendaraan.id,
            id: { not: trip.id },
            status: { in: ["DITUGASKAN", "BERJALAN"] },
          },
        });

        await tx.kendaraan.update({
          where: { id: kendaraan.id },
          data: {
            odometerSaatIni: odometerBaru,
            status:
              masihDipakaiTripLain > 0
                ? "DALAM_PERJALANAN"
                : statusArmadaBerdasarkanServis({
                    kmServisTerakhir: kendaraan.kmServisTerakhir,
                    intervalServisKm: kendaraan.intervalServisKm,
                    odometerSaatIni: odometerBaru,
                  }),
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
              tanggal: tglSuratJalan,
              jenis: "DARURAT_LAPANGAN",
              kmSaatServis: trip.kmAkhir,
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
    if (e instanceof VerifError || e instanceof KasError) return { error: e.message };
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
