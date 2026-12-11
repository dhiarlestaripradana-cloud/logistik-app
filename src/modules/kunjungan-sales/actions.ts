"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  requireAdmin,
  requireSales,
  requireSuperAdmin,
} from "@/lib/auth-guard";
import { simpanFotoBukti } from "@/lib/upload";
import { parseDateOnlyUTC, todayDateWIB, toMoney } from "@/lib/utils/date";
import { generateNomor } from "@/lib/utils/nomor";
import {
  ajukanBatalKunjunganSchema,
  buatJadwalSalesBatchSchema,
  buatJadwalSalesSchema,
  buatKunjunganDadakanBatchSchema,
  buatKunjunganDadakanSchema,
  submitKunjunganSalesSchema,
  verifikasiBatalSalesSchema,
  verifikasiCustomerBaruSchema,
  verifikasiNegoSalesSchema,
} from "./schema";

export type KunjunganResult =
  | {
      success: true;
      id?: string;
      ids?: string[];
      nomorKunjungan?: string;
      count?: number;
      hasPendingCustomer?: boolean;
    }
  | { success?: false; error: string };

function revalidateSalesPaths(id?: string) {
  revalidatePath("/kunjungan-sales");
  revalidatePath("/sales");
  revalidatePath("/sales/riwayat");
  if (id) revalidatePath(`/sales/${id}`);
  revalidatePath("/customer");
  revalidatePath("/penawaran", "layout");
  revalidatePath("/dashboard");
}

async function generateKodeCustomerTx(
  tx: Prisma.TransactionClient
): Promise<string> {
  const existing = await tx.customer.findMany({
    where: { kodeCustomer: { startsWith: "CUST-" } },
    select: { kodeCustomer: true },
  });
  let maxNum = existing.length;
  for (const row of existing) {
    const m = /^CUST-(\d+)$/i.exec(row.kodeCustomer.trim());
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  let urut = maxNum + 1;
  for (let i = 0; i < 100; i++) {
    const kandidat = `CUST-${String(urut).padStart(4, "0")}`;
    const dipakai = await tx.customer.count({
      where: { kodeCustomer: kandidat },
    });
    if (!dipakai) return kandidat;
    urut += 1;
  }
  return `CUST-${Date.now().toString().slice(-6)}`;
}

// ---------------------------------------------------------------------
//  1. UPLOAD FOTO REALTIME SALES (Kamera HP + Watermark)
// ---------------------------------------------------------------------
export async function uploadFotoKunjunganSales(
  formData: FormData
): Promise<{ success: true; url: string } | { success?: false; error: string }> {
  try {
    await requireSales();
  } catch {
    return { error: "Akses ditolak: khusus akun Sales." };
  }

  const file = formData.get("file");
  const jenis = String(formData.get("jenis") ?? "lokasi").slice(0, 20);
  if (!(file instanceof File)) {
    return { error: "File foto tidak ditemukan." };
  }

  try {
    const url = await simpanFotoBukti(file, `sales-${jenis}`);
    return { success: true, url };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Gagal mengunggah foto kunjungan.",
    };
  }
}

// ---------------------------------------------------------------------
//  2. BUAT JADWAL KUNJUNGAN DARI KANTOR (Super Admin / Admin berizin)
// ---------------------------------------------------------------------
export async function buatJadwalSales(input: unknown): Promise<KunjunganResult> {
  let ctx;
  try {
    ({ ctx } = await requireAdmin("kunjungan_sales"));
  } catch {
    return { error: "Akses ditolak." };
  }

  const parsed = buatJadwalSalesSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Data jadwal tidak valid." };
  }
  const d = parsed.data;

  try {
    const created = await prisma.$transaction(
      async (tx) => {
        const [sales, customer] = await Promise.all([
          tx.user.findUnique({
            where: { id: d.salesId },
            select: { id: true, role: true, isActive: true },
          }),
          tx.customer.findUnique({
            where: { id: d.customerId },
            select: { id: true, nama: true, isActive: true },
          }),
        ]);

        if (!sales || sales.role !== "SALES" || !sales.isActive) {
          throw new Error("Akun Sales tidak valid atau sedang nonaktif.");
        }
        if (!customer || !customer.isActive) {
          throw new Error("Customer tidak valid atau sedang nonaktif.");
        }

        let penawaranId: string | null = null;
        if (d.kategori === "PENAWARAN") {
          const sph = await tx.suratPenawaran.findUnique({
            where: { id: d.penawaranId! },
            select: { id: true, nomorSurat: true, namaCustomer: true, status: true },
          });
          if (!sph) {
            throw new Error("Surat Penawaran (SPH) tidak ditemukan.");
          }
          if (sph.status !== "DRAFT") {
            throw new Error(
              `SPH ${sph.nomorSurat} berstatus ${sph.status} (bukan DRAFT) sehingga tidak bisa dijadwalkan lagi.`
            );
          }
          if (
            sph.namaCustomer.trim().toLowerCase() !==
            customer.nama.trim().toLowerCase()
          ) {
            throw new Error(
              "Surat Penawaran yang dipilih bukan milik customer tersebut."
            );
          }
          const activeUsage = await tx.kunjunganSales.findFirst({
            where: {
              penawaranId: sph.id,
              status: {
                in: [
                  "TERJADWAL",
                  "MENUNGGU_VERIFIKASI_NEGO",
                  "MENUNGGU_VERIFIKASI_BATAL",
                ],
              },
            },
            select: { nomorKunjungan: true },
          });
          if (activeUsage) {
            throw new Error(
              `SPH ${sph.nomorSurat} sedang aktif digunakan pada jadwal ${activeUsage.nomorKunjungan}.`
            );
          }
          penawaranId = sph.id;
        }

        const nomorKunjungan = await generateNomor(tx, "KJS");
        return tx.kunjunganSales.create({
          data: {
            nomorKunjungan,
            salesId: sales.id,
            customerId: customer.id,
            dibuatOleh: ctx.userId,
            sumber: "KANTOR",
            kategori: d.kategori,
            tanggalJadwal: parseDateOnlyUTC(d.tanggalJadwal),
            catatanJadwal: d.catatanJadwal || null,
            penawaranId,
            status: "TERJADWAL",
          },
          select: { id: true, nomorKunjungan: true },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidateSalesPaths(created.id);
    return {
      success: true,
      id: created.id,
      nomorKunjungan: created.nomorKunjungan,
    };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Gagal membuat jadwal kunjungan sales.",
    };
  }
}

async function resolveTrialItemsTx(
  tx: Prisma.TransactionClient,
  trialItems: Array<{ barangKey: string; qty: number }>
) {
  const resolvedItems: Array<{
    produkId: string | null;
    bahanMurniId: string | null;
    namaBarang: string;
    satuan: string;
    qty: number;
  }> = [];

  for (const ti of trialItems) {
    if (ti.barangKey.startsWith("PRODUK:")) {
      const pid = ti.barangKey.slice("PRODUK:".length);
      const p = await tx.produkMixing.findUnique({
        where: { id: pid },
        select: { id: true, namaProduk: true, satuanTarget: true },
      });
      if (!p) throw new Error("Salah satu barang trial tidak ditemukan.");
      resolvedItems.push({
        produkId: p.id,
        bahanMurniId: null,
        namaBarang: p.namaProduk,
        satuan: p.satuanTarget,
        qty: ti.qty,
      });
    } else if (ti.barangKey.startsWith("BAHAN:")) {
      const bid = ti.barangKey.slice("BAHAN:".length);
      const b = await tx.bahanMurni.findUnique({
        where: { id: bid },
        select: { id: true, nama: true, satuan: true },
      });
      if (!b) throw new Error("Salah satu barang trial tidak ditemukan.");
      resolvedItems.push({
        produkId: null,
        bahanMurniId: b.id,
        namaBarang: b.nama,
        satuan: b.satuan,
        qty: ti.qty,
      });
    } else {
      throw new Error("Format pilihan barang trial tidak valid.");
    }
  }
  return resolvedItems;
}

// ---------------------------------------------------------------------
//  2B. BUAT JADWAL KUNJUNGAN MULTI-CUSTOMER (1 Sales, Banyak Customer)
// ---------------------------------------------------------------------
export async function buatJadwalSalesBatch(
  input: unknown
): Promise<KunjunganResult> {
  let ctx;
  try {
    ({ ctx } = await requireAdmin("kunjungan_sales"));
  } catch {
    return { error: "Akses ditolak." };
  }

  const parsed = buatJadwalSalesBatchSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "Data jadwal tidak valid.",
    };
  }
  const d = parsed.data;

  try {
    const createdList = await prisma.$transaction(
      async (tx) => {
        const sales = await tx.user.findUnique({
          where: { id: d.salesId },
          select: { id: true, role: true, isActive: true },
        });
        if (!sales || sales.role !== "SALES" || !sales.isActive) {
          throw new Error("Akun Sales tidak valid atau sedang nonaktif.");
        }

        const tanggal = parseDateOnlyUTC(d.tanggalJadwal);
        const results: Array<{ id: string; nomorKunjungan: string }> = [];
        const usedSphIdsInBatch = new Set<string>();

        for (let idx = 0; idx < d.tujuan.length; idx++) {
          const item = d.tujuan[idx]!;
          const customer = await tx.customer.findUnique({
            where: { id: item.customerId },
            select: { id: true, nama: true, isActive: true },
          });
          if (!customer || !customer.isActive) {
            throw new Error(
              `Customer pada tujuan #${idx + 1} tidak valid atau nonaktif.`
            );
          }

          let penawaranId: string | null = null;
          if (item.kategori === "PENAWARAN") {
            const sph = await tx.suratPenawaran.findUnique({
              where: { id: item.penawaranId! },
              select: { id: true, nomorSurat: true, namaCustomer: true, status: true },
            });
            if (!sph) {
              throw new Error(
                `Surat Penawaran (SPH) pada tujuan #${idx + 1} tidak ditemukan.`
              );
            }
            if (sph.status !== "DRAFT") {
              throw new Error(
                `SPH ${sph.nomorSurat} pada tujuan #${idx + 1} berstatus ${sph.status} (bukan DRAFT) sehingga tidak bisa dijadwalkan lagi.`
              );
            }
            if (
              sph.namaCustomer.trim().toLowerCase() !==
              customer.nama.trim().toLowerCase()
            ) {
              throw new Error(
                `Surat Penawaran pada tujuan #${idx + 1} bukan milik ${customer.nama}.`
              );
            }
            if (usedSphIdsInBatch.has(sph.id)) {
              throw new Error(
                `SPH ${sph.nomorSurat} dipilih lebih dari sekali dalam jadwal ini.`
              );
            }
            const activeUsage = await tx.kunjunganSales.findFirst({
              where: {
                penawaranId: sph.id,
                status: {
                  in: [
                    "TERJADWAL",
                    "MENUNGGU_VERIFIKASI_NEGO",
                    "MENUNGGU_VERIFIKASI_BATAL",
                  ],
                },
              },
              select: { nomorKunjungan: true },
            });
            if (activeUsage) {
              throw new Error(
                `SPH ${sph.nomorSurat} sedang aktif digunakan pada jadwal ${activeUsage.nomorKunjungan}.`
              );
            }
            usedSphIdsInBatch.add(sph.id);
            penawaranId = sph.id;
          }

          const resolvedTrialItems =
            item.kategori === "TRIAL"
              ? await resolveTrialItemsTx(tx, item.trialItems ?? [])
              : [];

          const nomorKunjungan = await generateNomor(tx, "KJS");
          const created = await tx.kunjunganSales.create({
            data: {
              nomorKunjungan,
              salesId: sales.id,
              customerId: customer.id,
              dibuatOleh: ctx.userId,
              sumber: "KANTOR",
              kategori: item.kategori,
              tanggalJadwal: tanggal,
              catatanJadwal: item.catatanJadwal || null,
              penawaranId,
              status: "TERJADWAL",
              ...(resolvedTrialItems.length > 0
                ? { trialItems: { create: resolvedTrialItems } }
                : {}),
            },
            select: { id: true, nomorKunjungan: true },
          });
          results.push(created);
        }

        return results;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidateSalesPaths(createdList[0]?.id);
    return {
      success: true,
      id: createdList[0]?.id,
      ids: createdList.map((r) => r.id),
      nomorKunjungan: createdList[0]?.nomorKunjungan,
      count: createdList.length,
    };
  } catch (e) {
    return {
      error:
        e instanceof Error ? e.message : "Gagal membuat jadwal kunjungan sales.",
    };
  }
}

// ---------------------------------------------------------------------
//  3B. BUAT KUNJUNGAN DADAKAN MULTI-CUSTOMER OLEH SALES DI HP
// ---------------------------------------------------------------------
export async function buatKunjunganDadakanBatch(
  input: unknown
): Promise<KunjunganResult> {
  let session;
  try {
    session = await requireSales();
  } catch {
    return { error: "Akses ditolak: khusus akun Sales." };
  }

  const parsed = buatKunjunganDadakanBatchSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "Input kunjungan tidak valid.",
    };
  }
  const d = parsed.data;

  try {
    const createdList = await prisma.$transaction(
      async (tx) => {
        const tanggal = todayDateWIB();
        const results: Array<{
          id: string;
          nomorKunjungan: string;
          isPendingCustomer: boolean;
        }> = [];

        for (let idx = 0; idx < d.tujuan.length; idx++) {
          const item = d.tujuan[idx]!;
          let targetCustomerId = "";
          let isPendingCustomer = false;

          if (item.mode === "BARU" && item.customerBaru) {
            const cb = item.customerBaru;
            const kodeCustomer = await generateKodeCustomerTx(tx);
            const newCustomer = await tx.customer.create({
              data: {
                kodeCustomer,
                nama: cb.nama,
                wilayah: cb.wilayah,
                alamat: cb.alamat,
                pic: cb.pic,
                telepon: cb.telepon,
                sales: session.user.nama,
                defaultUangSatpam: 0,
                defaultUangGudang: 0,
                isActive: false,
                statusVerifikasi: "MENUNGGU_VERIFIKASI",
                diajukanOlehId: session.user.id,
              },
              select: { id: true },
            });
            targetCustomerId = newCustomer.id;
            isPendingCustomer = true;
          } else {
            const customer = await tx.customer.findUnique({
              where: { id: item.customerId },
              select: {
                id: true,
                nama: true,
                isActive: true,
                statusVerifikasi: true,
              },
            });
            if (
              !customer ||
              !customer.isActive ||
              customer.statusVerifikasi !== "DISETUJUI"
            ) {
              throw new Error(
                `Customer pada tujuan #${idx + 1} tidak ditemukan, belum terverifikasi, atau nonaktif.`
              );
            }
            targetCustomerId = customer.id;
          }

          // Kunjungan dadakan dari HP Sales KHUSUS kategori VISIT saja (Trial & Penawaran hanya dari kantor/Super Admin)
          // Bila Customer Baru → status MENUNGGU_VERIFIKASI_CUSTOMER (terbuka untuk absen setelah di-ACC Super Admin)
          const nomorKunjungan = await generateNomor(tx, "KJS");
          const created = await tx.kunjunganSales.create({
            data: {
              nomorKunjungan,
              salesId: session.user.id,
              customerId: targetCustomerId,
              dibuatOleh: session.user.id,
              sumber: "DADAKAN",
              kategori: "VISIT",
              tanggalJadwal: tanggal,
              catatanJadwal: item.catatanJadwal || null,
              penawaranId: null,
              status: isPendingCustomer
                ? "MENUNGGU_VERIFIKASI_CUSTOMER"
                : "TERJADWAL",
            },
            select: { id: true, nomorKunjungan: true },
          });
          results.push({ ...created, isPendingCustomer });
        }

        return results;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidateSalesPaths(createdList[0]?.id);
    return {
      success: true,
      id: createdList[0]?.id,
      ids: createdList.map((r) => r.id),
      nomorKunjungan: createdList[0]?.nomorKunjungan,
      count: createdList.length,
      hasPendingCustomer: createdList.some((r) => r.isPendingCustomer),
    };
  } catch (e) {
    return {
      error:
        e instanceof Error ? e.message : "Gagal membuat kunjungan dadakan.",
    };
  }
}

// ---------------------------------------------------------------------
//  3C. VERIFIKASI CUSTOMER BARU DARI SALES (KHUSUS SUPER ADMIN)
//  - SETUJUI (OK): aktifkan customer di Master Customer & ubah kunjungan
//    MENUNGGU_VERIFIKASI_CUSTOMER -> TERJADWAL agar sales langsung bisa absen.
//  - TOLAK: tandai customer DITOLAK & batalkan kunjungan dengan catatan alasan.
// ---------------------------------------------------------------------
export async function verifikasiCustomerBaruSales(
  input: unknown
): Promise<KunjunganResult> {
  let ctx;
  try {
    ctx = await requireSuperAdmin();
  } catch {
    return {
      error: "Akses ditolak: hanya Super Admin yang berhak memverifikasi customer baru.",
    };
  }

  const parsed = verifikasiCustomerBaruSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "Data verifikasi tidak valid.",
    };
  }
  const d = parsed.data;

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const customer = await tx.customer.findUnique({
          where: { id: d.customerId },
          include: {
            kunjunganSales: {
              where: { status: "MENUNGGU_VERIFIKASI_CUSTOMER" },
              select: { id: true },
            },
          },
        });
        if (!customer) {
          throw new Error("Data pengajuan customer baru tidak ditemukan.");
        }
        if (customer.statusVerifikasi !== "MENUNGGU_VERIFIKASI") {
          throw new Error("Pengajuan customer baru ini sudah diproses sebelumnya.");
        }

        const now = new Date();
        if (d.keputusan === "SETUJUI") {
          const nextKode = (d.kodeCustomer ?? customer.kodeCustomer).toUpperCase();
          if (nextKode !== customer.kodeCustomer) {
            const bentrok = await tx.customer.count({
              where: { kodeCustomer: nextKode, id: { not: customer.id } },
            });
            if (bentrok > 0) {
              throw new Error(`Kode customer "${nextKode}" sudah dipakai customer lain.`);
            }
          }

          await tx.customer.update({
            where: { id: customer.id },
            data: {
              kodeCustomer: nextKode,
              nama: d.nama ?? customer.nama,
              wilayah: d.wilayah ?? customer.wilayah,
              alamat: d.alamat ?? customer.alamat,
              pic: d.pic ?? customer.pic,
              telepon: d.telepon ?? customer.telepon,
              defaultUangSatpam:
                d.defaultUangSatpam !== undefined
                  ? toMoney(d.defaultUangSatpam)
                  : customer.defaultUangSatpam,
              defaultUangGudang:
                d.defaultUangGudang !== undefined
                  ? toMoney(d.defaultUangGudang)
                  : customer.defaultUangGudang,
              isActive: true,
              statusVerifikasi: "DISETUJUI",
              verifiedBy: ctx.userId,
              verifiedAt: now,
              catatanVerifikasi: d.catatanVerifikasi || null,
            },
          });

          if (customer.kunjunganSales.length > 0) {
            await tx.kunjunganSales.updateMany({
              where: {
                customerId: customer.id,
                status: "MENUNGGU_VERIFIKASI_CUSTOMER",
              },
              data: {
                status: "TERJADWAL",
                verifiedBy: ctx.userId,
                verifiedAt: now,
                catatanVerifikasi:
                  d.catatanVerifikasi ||
                  "Customer baru disetujui Super Admin — silakan langsung lakukan absen kunjungan.",
              },
            });
          }
        } else {
          await tx.customer.update({
            where: { id: customer.id },
            data: {
              isActive: false,
              statusVerifikasi: "DITOLAK",
              verifiedBy: ctx.userId,
              verifiedAt: now,
              catatanVerifikasi: d.catatanVerifikasi!,
            },
          });

          if (customer.kunjunganSales.length > 0) {
            await tx.kunjunganSales.updateMany({
              where: {
                customerId: customer.id,
                status: "MENUNGGU_VERIFIKASI_CUSTOMER",
              },
              data: {
                status: "DIBATALKAN",
                verifiedBy: ctx.userId,
                verifiedAt: now,
                catatanVerifikasi: `Pengajuan customer baru ditolak Super Admin: ${d.catatanVerifikasi}`,
              },
            });
          }
        }

        return { firstKunjId: customer.kunjunganSales[0]?.id };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidateSalesPaths(result.firstKunjId);
    revalidatePath("/perjalanan");
    return { success: true };
  } catch (e) {
    return {
      error:
        e instanceof Error
          ? e.message
          : "Gagal memproses verifikasi customer baru.",
    };
  }
}

export async function batalkanJadwalSales(id: string): Promise<KunjunganResult> {
  try {
    await requireAdmin("kunjungan_sales");
  } catch {
    return { error: "Akses ditolak." };
  }

  const row = await prisma.kunjunganSales.findUnique({
    where: { id },
    select: { status: true },
  });
  if (!row) return { error: "Jadwal tidak ditemukan." };
  if (row.status !== "TERJADWAL") {
    return { error: "Hanya jadwal berstatus Terjadwal yang bisa dibatalkan." };
  }

  await prisma.kunjunganSales.update({
    where: { id },
    data: { status: "DIBATALKAN" },
  });
  revalidateSalesPaths(id);
  return { success: true };
}

// ---------------------------------------------------------------------
//  3. BUAT KUNJUNGAN DADAKAN OLEH SALES DI HP (Hybrid — Auto Badge DADAKAN)
// ---------------------------------------------------------------------
export async function buatKunjunganDadakanSales(
  input: unknown
): Promise<KunjunganResult> {
  let session;
  try {
    session = await requireSales();
  } catch {
    return { error: "Akses ditolak: khusus akun Sales." };
  }

  const parsed = buatKunjunganDadakanSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Input tidak valid." };
  }
  const d = parsed.data;

  try {
    const created = await prisma.$transaction(
      async (tx) => {
        const customer = await tx.customer.findUnique({
          where: { id: d.customerId },
          select: { id: true, nama: true, isActive: true },
        });
        if (!customer || !customer.isActive) {
          throw new Error("Customer tidak ditemukan atau nonaktif.");
        }

        // Kunjungan dadakan dari HP Sales KHUSUS kategori VISIT saja (Trial & Penawaran hanya dari kantor/Super Admin)
        const nomorKunjungan = await generateNomor(tx, "KJS");
        return tx.kunjunganSales.create({
          data: {
            nomorKunjungan,
            salesId: session.user.id,
            customerId: customer.id,
            dibuatOleh: session.user.id,
            sumber: "DADAKAN",
            kategori: "VISIT",
            tanggalJadwal: todayDateWIB(),
            catatanJadwal: d.catatanJadwal || null,
            penawaranId: null,
            status: "TERJADWAL",
          },
          select: { id: true, nomorKunjungan: true },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidateSalesPaths(created.id);
    return {
      success: true,
      id: created.id,
      nomorKunjungan: created.nomorKunjungan,
    };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Gagal membuat kunjungan dadakan.",
    };
  }
}

// ---------------------------------------------------------------------
//  4. SUBMIT LAPORAN KUNJUNGAN SALES (Immutable, Server Timestamp, GPS & Foto)
// ---------------------------------------------------------------------
export async function submitKunjunganSales(
  input: unknown
): Promise<KunjunganResult> {
  let session;
  try {
    session = await requireSales();
  } catch {
    return { error: "Akses ditolak: khusus akun Sales." };
  }

  const parsed = submitKunjunganSalesSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Form laporan belum lengkap." };
  }
  const d = parsed.data;

  try {
    await prisma.$transaction(
      async (tx) => {
        const kunj = await tx.kunjunganSales.findUnique({
          where: { id: d.kunjunganId },
          include: {
            trialItems: { select: { id: true } },
            penawaran: {
              include: {
                items: {
                  include: {
                    produk: { select: { namaProduk: true, satuanTarget: true } },
                    bahanMurni: { select: { nama: true, satuan: true } },
                  },
                },
              },
            },
          },
        });

        if (!kunj || kunj.salesId !== session.user.id) {
          throw new Error("Data kunjungan tidak ditemukan.");
        }
        if (kunj.status !== "TERJADWAL") {
          throw new Error(
            "Laporan kunjungan ini sudah dikirim sebelumnya dan tidak dapat diubah."
          );
        }

        const serverNow = new Date();

        if (kunj.kategori === "VISIT") {
          await tx.kunjunganSales.update({
            where: { id: kunj.id },
            data: {
              checkinAt: serverNow,
              latitude: d.latitude,
              longitude: d.longitude,
              akurasiMeter: d.akurasiMeter ?? null,
              fotoLokasiUrl: d.fotoLokasiUrl,
              keteranganHasil: d.keteranganHasil,
              status: "SELESAI",
            },
          });
          return;
        }

        if (kunj.kategori === "TRIAL") {
          if (!d.fotoHasilTrialUrl) {
            throw new Error("Foto hasil trial wajib diunggah.");
          }

          // Jika Admin sudah mengisi daftar barang trial saat penjadwalan, pertahankan daftar dari Admin.
          // Jika belum ada (misal Kunjungan Dadakan dari HP Sales), wajib diisi oleh Sales.
          const hasAdminTrialItems = kunj.trialItems.length > 0;
          let resolvedItems: Array<{
            produkId: string | null;
            bahanMurniId: string | null;
            namaBarang: string;
            satuan: string;
            qty: number;
          }> = [];

          if (!hasAdminTrialItems) {
            const trialItems = d.trialItems ?? [];
            if (trialItems.length === 0) {
              throw new Error("Minimal 1 barang yang dibawa untuk Trial wajib diisi.");
            }
            resolvedItems = await resolveTrialItemsTx(tx, trialItems);
          }

          await tx.kunjunganSales.update({
            where: { id: kunj.id },
            data: {
              checkinAt: serverNow,
              latitude: d.latitude,
              longitude: d.longitude,
              akurasiMeter: d.akurasiMeter ?? null,
              fotoLokasiUrl: d.fotoLokasiUrl,
              fotoHasilTrialUrl: d.fotoHasilTrialUrl,
              keteranganHasil: d.keteranganHasil,
              status: "SELESAI",
              ...(!hasAdminTrialItems
                ? {
                    trialItems: {
                      deleteMany: {},
                      create: resolvedItems,
                    },
                  }
                : {}),
            },
          });
          return;
        }

        // Kategori PENAWARAN
        if (!kunj.penawaranId || !kunj.penawaran) {
          throw new Error("Kunjungan ini belum tertaut ke Surat Penawaran (SPH).");
        }
        if (!d.hasilPenawaran) {
          throw new Error("Pilih hasil penawaran: Langsung ACC atau Ada Negosiasi.");
        }
        if (!d.fotoPenawaranUrl) {
          throw new Error("Foto bukti penawaran / pertemuan wajib diambil.");
        }

        if (d.hasilPenawaran === "LANGSUNG_ACC") {
          await tx.kunjunganSales.update({
            where: { id: kunj.id },
            data: {
              checkinAt: serverNow,
              latitude: d.latitude,
              longitude: d.longitude,
              akurasiMeter: d.akurasiMeter ?? null,
              fotoLokasiUrl: d.fotoLokasiUrl,
              fotoPenawaranUrl: d.fotoPenawaranUrl,
              keteranganHasil: d.keteranganHasil,
              hasilPenawaran: "LANGSUNG_ACC",
              status: "SELESAI",
            },
          });
          // Otomatis update status HANYA 1 Surat Penawaran tersebut menjadi DEAL (tidak sentuh Katalog!)
          await tx.suratPenawaran.update({
            where: { id: kunj.penawaranId },
            data: { status: "DEAL" },
          });
          return;
        }

        // ADA_NEGO -> wajib verifikasi Super Admin!
        const negoInputs = d.negoItems ?? [];
        if (negoInputs.length === 0) {
          throw new Error(
            "Isi minimal 1 harga negosiasi customer pada item penawaran."
          );
        }

        const itemMap = new Map(kunj.penawaran.items.map((it) => [it.id, it]));
        const ppnRate = Number(kunj.penawaran.pajakPersen ?? 0);
        const ppnMult = ppnRate > 0 ? 1 + ppnRate / 100 : 1;
        const negoRows: Array<{
          penawaranItemId: string;
          namaBarang: string;
          satuan: string;
          qty: number;
          hargaAwalPerSatuan: number;
          hargaNegoPerSatuan: number;
          crnAwalPerUnit: number;
        }> = [];

        for (const ni of negoInputs) {
          const pi = itemMap.get(ni.penawaranItemId);
          if (!pi) {
            throw new Error("Item negosiasi tidak cocok dengan Surat Penawaran.");
          }
          const qty = Number(pi.qty) || 1;
          const namaAsli =
            pi.produk?.namaProduk ?? pi.bahanMurni?.nama ?? "Barang";
          const namaBarang =
            pi.namaAlias && pi.namaAlias.trim() !== ""
              ? pi.namaAlias.trim()
              : namaAsli;
          const satuan =
            pi.produk?.satuanTarget ?? pi.bahanMurni?.satuan ?? "Satuan";
          // Harga awal mengikuti tampilan PDF (Include PPN jika pajakPersen > 0)
          const totalBarisPdf = toMoney(Number(pi.hargaJualFinal) * ppnMult);
          const hargaAwalPerSatuan = toMoney(totalBarisPdf / qty);

          negoRows.push({
            penawaranItemId: pi.id,
            namaBarang,
            satuan,
            qty,
            hargaAwalPerSatuan,
            hargaNegoPerSatuan: toMoney(ni.hargaNegoPerSatuan),
            crnAwalPerUnit: toMoney(Number(pi.crnPerUnit ?? 0)),
          });
        }

        await tx.kunjunganSales.update({
          where: { id: kunj.id },
          data: {
            checkinAt: serverNow,
            latitude: d.latitude,
            longitude: d.longitude,
            akurasiMeter: d.akurasiMeter ?? null,
            fotoLokasiUrl: d.fotoLokasiUrl,
            fotoPenawaranUrl: d.fotoPenawaranUrl,
            keteranganHasil: d.keteranganHasil,
            hasilPenawaran: "ADA_NEGO",
            catatanNego: d.catatanNego || null,
            status: "MENUNGGU_VERIFIKASI_NEGO",
            negoItems: {
              deleteMany: {},
              create: negoRows,
            },
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidateSalesPaths(d.kunjunganId);
    return { success: true, id: d.kunjunganId };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Gagal mengirim laporan kunjungan.",
    };
  }
}

// ---------------------------------------------------------------------
//  5. VERIFIKASI NEGOSIASI HARGA OLEH SUPER ADMIN (Eksklusif SUPER_ADMIN)
//     Jika SETUJUI: otomatis update HANYA 1 SPH tersebut (harga & DEAL),
//     TIDAK PERNAH mengubah Master Katalog Harga / Bahan Murni / Mixing!
// ---------------------------------------------------------------------
export async function verifikasiNegoSales(
  input: unknown
): Promise<KunjunganResult> {
  let ctx;
  try {
    ctx = await requireSuperAdmin();
  } catch {
    return {
      error: "Akses ditolak: hanya Super Admin yang boleh memverifikasi negosiasi harga.",
    };
  }

  const parsed = verifikasiNegoSalesSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Input verifikasi tidak valid." };
  }
  const d = parsed.data;

  try {
    await prisma.$transaction(
      async (tx) => {
        const kunj = await tx.kunjunganSales.findUnique({
          where: { id: d.kunjunganId },
          include: {
            trialItems: { select: { id: true } },
            penawaran: { select: { pajakPersen: true } },
            negoItems: {
              include: { penawaranItem: true },
            },
          },
        });

        if (!kunj) throw new Error("Data kunjungan tidak ditemukan.");
        if (kunj.status !== "MENUNGGU_VERIFIKASI_NEGO") {
          throw new Error("Pengajuan negosiasi ini sudah diproses sebelumnya.");
        }

        if (d.keputusan === "TOLAK") {
          if (kunj.penawaranId) {
            await tx.suratPenawaran.update({
              where: { id: kunj.penawaranId },
              data: { status: "BATAL" },
            });
          }
          await tx.kunjunganSales.update({
            where: { id: kunj.id },
            data: {
              status: "NEGO_DITOLAK",
              verifiedBy: ctx.userId,
              verifiedAt: new Date(),
              catatanVerifikasi:
                d.catatanVerifikasi?.trim() ||
                "Negosiasi harga ditolak — Surat Penawaran otomatis dibatalkan (BATAL).",
            },
          });
          return;
        }

        // SETUJUI -> update HANYA 1 SuratPenawaran & PenawaranItem terkait menjadi DEAL
        const ppnRate = Number(kunj.penawaran?.pajakPersen ?? 0);
        const ppnMult = ppnRate > 0 ? 1 + ppnRate / 100 : 1;
        const overrideMap = new Map(
          (d.itemsDisetujui ?? []).map((x) => [
            x.negoItemId,
            {
              hargaDisetujuiSatuan: toMoney(x.hargaDisetujuiSatuan),
              crnDisetujuiPerUnit:
                x.crnDisetujuiPerUnit !== undefined
                  ? toMoney(x.crnDisetujuiPerUnit)
                  : undefined,
            },
          ])
        );

        for (const ni of kunj.negoItems) {
          const override = overrideMap.get(ni.id);
          const hargaFinalSatuan =
            override?.hargaDisetujuiSatuan ??
            toMoney(Number(ni.hargaNegoPerSatuan));

          const pi = ni.penawaranItem;
          const qty = Number(pi.qty) || 1;
          const crnLama = toMoney(Number(pi.crnPerUnit ?? 0));
          const crnBaru =
            override?.crnDisetujuiPerUnit !== undefined
              ? override.crnDisetujuiPerUnit
              : crnLama;

          const hargaPdfSebelum = toMoney(Number(ni.hargaAwalPerSatuan));
          const hargaNonCrnSebelum = Math.max(
            0,
            toMoney(hargaPdfSebelum / ppnMult - crnLama)
          );
          const hargaNonCrnSesudah = Math.max(
            0,
            toMoney(hargaFinalSatuan / ppnMult - crnBaru)
          );
          const markupLama = Number(pi.markupPersen ?? 0);

          await tx.negoPenawaranItem.update({
            where: { id: ni.id },
            data: {
              hargaDisetujuiSatuan: hargaFinalSatuan,
              crnDisetujuiPerUnit: crnBaru,
            },
          });

          // Jika SPH Include PPN, konversi harga disetujui (basis PDF) kembali ke DPP (Exclude PPN)
          // agar saat PDF dicetak ulang nominalnya tepat sama dengan harga yang disetujui Super Admin
          const hargaJualFinalBaru = toMoney((hargaFinalSatuan / ppnMult) * qty);

          // Hitung ulang markupPersen efektif dengan CRN baru secara konsisten
          const hppSnap = Number(pi.hppSnapshot) || 0;
          const totalKemasan = pi.kemasanDariKita
            ? Number(pi.biayaKemasan ?? 0) * Math.max(1, Number(pi.qtyKemasan ?? 1))
            : 0;
          const totalCrn = toMoney(crnBaru * qty);
          const totalOngkir = Number(pi.ongkirPerSatuan ?? 0) * qty;
          const netBarangPerSatuan =
            (hargaJualFinalBaru - totalKemasan - totalCrn - totalOngkir) / qty;
          const markupBaru =
            hppSnap > 0
              ? Number((((netBarangPerSatuan - hppSnap) / hppSnap) * 100).toFixed(6))
              : 0;

          await tx.penawaranItem.update({
            where: { id: pi.id },
            data: {
              hargaJualFinal: hargaJualFinalBaru,
              crnPerUnit: crnBaru,
              markupPersen: markupBaru,
            },
          });

          if (kunj.penawaranId) {
            await tx.riwayatPerubahanPenawaran.create({
              data: {
                penawaranId: kunj.penawaranId,
                sumber: "VERIFIKASI_NEGO",
                nomorKunjungan: kunj.nomorKunjungan,
                namaBarang: ni.namaBarang,
                satuan: ni.satuan,
                qty,
                hargaPdfSebelum,
                hargaPdfSesudah: hargaFinalSatuan,
                hargaNonCrnSebelum,
                hargaNonCrnSesudah,
                crnSebelum: crnLama,
                crnSesudah: crnBaru,
                markupPersenSebelum: markupLama,
                markupPersenSesudah: markupBaru,
                diubahOlehNama: ctx.nama || "Super Admin",
                catatan:
                  d.catatanVerifikasi?.trim() ||
                  `Verifikasi negosiasi ${kunj.nomorKunjungan} (ajuan cust ${ni.hargaNegoPerSatuan.toString()})`,
              },
            });
          }
        }

        if (kunj.penawaranId) {
          await tx.suratPenawaran.update({
            where: { id: kunj.penawaranId },
            data: { status: "DEAL" },
          });
        }

        await tx.kunjunganSales.update({
          where: { id: kunj.id },
          data: {
            status: "NEGO_DISETUJUI",
            verifiedBy: ctx.userId,
            verifiedAt: new Date(),
            catatanVerifikasi:
              d.catatanVerifikasi?.trim() || "Negosiasi disetujui — SPH otomatis DEAL.",
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidateSalesPaths(d.kunjunganId);
    return { success: true, id: d.kunjunganId };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Gagal memverifikasi negosiasi sales.",
    };
  }
}

// ---------------------------------------------------------------------
//  6. PENGAJUAN BATAL KUNJUNGAN OLEH SALES (Visit / Trial / Penawaran)
//     Wajib alasan + foto bukti; menunggu verifikasi Super Admin.
// ---------------------------------------------------------------------
export async function ajukanBatalKunjunganSales(
  input: unknown
): Promise<KunjunganResult> {
  let session;
  try {
    session = await requireSales();
  } catch {
    return { error: "Akses ditolak: khusus akun Sales." };
  }

  const parsed = ajukanBatalKunjunganSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.errors[0]?.message ?? "Data pengajuan batal tidak valid.",
    };
  }
  const d = parsed.data;

  try {
    await prisma.$transaction(
      async (tx) => {
        const kunj = await tx.kunjunganSales.findUnique({
          where: { id: d.kunjunganId },
          select: { id: true, salesId: true, status: true },
        });
        if (!kunj || kunj.salesId !== session.user.id) {
          throw new Error("Data kunjungan tidak ditemukan.");
        }
        if (kunj.status !== "TERJADWAL") {
          throw new Error(
            "Hanya jadwal berstatus Terjadwal yang bisa diajukan pembatalannya."
          );
        }

        await tx.kunjunganSales.update({
          where: { id: kunj.id },
          data: {
            status: "MENUNGGU_VERIFIKASI_BATAL",
            alasanBatal: d.alasanBatal,
            fotoBuktiBatalUrl: d.fotoBuktiBatalUrl,
            diajukanBatalAt: new Date(),
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidateSalesPaths(d.kunjunganId);
    return { success: true, id: d.kunjunganId };
  } catch (e) {
    return {
      error:
        e instanceof Error
          ? e.message
          : "Gagal mengirim pengajuan batal kunjungan.",
    };
  }
}

// ---------------------------------------------------------------------
//  7. VERIFIKASI PENGAJUAN BATAL KUNJUNGAN (Super Admin & Admin Kunjungan Sales)
//     - SETUJUI_BATAL: status -> DIBATALKAN (SPH default tetap DRAFT agar
//       siap dijadwalkan ulang, kecuali dicentang batalkanSph)
//     - TOLAK_BATAL  : status kembali -> TERJADWAL di HP Sales + catatan arahan
//     Catatan: Verifikasi NEGO HARGA tetap 100% eksklusif SUPER_ADMIN!
// ---------------------------------------------------------------------
export async function verifikasiBatalSales(
  input: unknown
): Promise<KunjunganResult> {
  let ctx;
  try {
    ({ ctx } = await requireAdmin("kunjungan_sales"));
  } catch {
    return {
      error:
        "Akses ditolak: Anda tidak berwenang memverifikasi pembatalan kunjungan sales.",
    };
  }

  const parsed = verifikasiBatalSalesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.errors[0]?.message ?? "Input verifikasi batal tidak valid.",
    };
  }
  const d = parsed.data;

  try {
    await prisma.$transaction(
      async (tx) => {
        const kunj = await tx.kunjunganSales.findUnique({
          where: { id: d.kunjunganId },
          select: { id: true, status: true, penawaranId: true },
        });
        if (!kunj) throw new Error("Data kunjungan tidak ditemukan.");
        if (kunj.status !== "MENUNGGU_VERIFIKASI_BATAL") {
          throw new Error("Pengajuan pembatalan ini sudah diproses sebelumnya.");
        }

        if (d.keputusan === "SETUJUI_BATAL") {
          if (d.batalkanSph && kunj.penawaranId) {
            await tx.suratPenawaran.update({
              where: { id: kunj.penawaranId },
              data: { status: "BATAL" },
            });
          }
          await tx.kunjunganSales.update({
            where: { id: kunj.id },
            data: {
              status: "DIBATALKAN",
              verifiedBy: ctx.userId,
              verifiedAt: new Date(),
              catatanVerifikasi:
                d.catatanVerifikasi?.trim() ||
                (d.batalkanSph && kunj.penawaranId
                  ? "Pembatalan kunjungan & SPH disetujui."
                  : "Pembatalan kunjungan disetujui."),
            },
          });
          return;
        }

        // TOLAK_BATAL -> kembalikan kunjungan ke status TERJADWAL di HP Sales
        await tx.kunjunganSales.update({
          where: { id: kunj.id },
          data: {
            status: "TERJADWAL",
            diajukanBatalAt: null,
            verifiedBy: ctx.userId,
            verifiedAt: new Date(),
            catatanVerifikasi:
              d.catatanVerifikasi?.trim() ||
              "Pengajuan batal ditolak — lanjutkan kunjungan sesuai jadwal.",
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidateSalesPaths(d.kunjunganId);
    return { success: true, id: d.kunjunganId };
  } catch (e) {
    return {
      error:
        e instanceof Error
          ? e.message
          : "Gagal memverifikasi pengajuan batal kunjungan.",
    };
  }
}
