"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin, requireSuperAdmin } from "@/lib/auth-guard";
import { pesanErrorPrisma } from "@/lib/prisma-error";
import { parseDateOnlyUTC, todayDateWIB, toMoney } from "@/lib/utils/date";
import { generateNomor } from "@/lib/utils/nomor";
import {
  BahanMurniSchema,
  ProdukMixingSchema,
  SupplierSchema,
  SuratPenawaranSchema,
  hitungHargaJualItem,
  hitungHppProdukMixing,
} from "./schema";

class PenawaranError extends Error {}

export type CreatePenawaranResult =
  | { success: true; id: string; nomorSurat: string; nomorKunjungan?: string }
  | { success?: false; error: string };

export type CrudResult = { success: true } | { success?: false; error: string };

function revalidateModulPenawaran() {
  revalidatePath("/penawaran");
  revalidatePath("/penawaran/buat-baru");
  revalidatePath("/master/supplier");
  revalidatePath("/master/bahan-mentah");
  revalidatePath("/master/bahan-murni");
  revalidatePath("/master/produk-mixing");
  revalidatePath("/master/katalog-harga");
}

// =====================================================================
//  SERVER ACTION: CREATE & UPDATE SURAT PENAWARAN (Multi-Kemasan + CRN)
//  Prinsip Keamanan Mutlak:
//  - Otorisasi khusus SUPER_ADMIN (Owner).
//  - Klien TIDAK PERNAH dipercaya untuk angka HPP maupun hargaJualFinal.
//  - Server mengambil hppSnapshot segar langsung dari master BahanMurni /
//    resep ProdukMixing di dalam transaksi Serializable, menghitung ulang:
//      totalBiayaKemasan = kemasanDariKita ? (biayaKemasan * qtyKemasan) : 0
//      hargaJualFinal    = (hppSnapshot * (1 + markupPersen / 100) * qty) + totalBiayaKemasan + (crnPerUnit * qty)
//    lalu menyimpan via nested create items.
// =====================================================================
async function buildValidatedPenawaranItemsTx(
  tx: Prisma.TransactionClient,
  items: z.infer<typeof SuratPenawaranSchema>["items"],
  existingHppByBarangKey?: Map<string, number>,
  isSupplierMode = false,
  ongkirPerSatuan = 0,
  existingOngkirByBarangKey?: Map<string, number>
) {
  const produkIds = [
    ...new Set(
      items
        .map((it) => it.produkId?.trim())
        .filter((v): v is string => Boolean(v))
    ),
  ];
  const bahanIds = [
    ...new Set(
      items
        .map((it) => it.bahanMurniId?.trim())
        .filter((v): v is string => Boolean(v))
    ),
  ];

  const [produkRows, bahanRows] = await Promise.all([
    produkIds.length > 0
      ? tx.produkMixing.findMany({
          where: { id: { in: produkIds } },
          include: {
            komponen: {
              include: {
                bahan: { select: { hargaSupplier: true } },
              },
            },
          },
        })
      : Promise.resolve([]),
    bahanIds.length > 0
      ? tx.bahanMurni.findMany({
          where: { id: { in: bahanIds } },
        })
      : Promise.resolve([]),
  ]);

  const hppProdukMap = new Map<string, number>();
  for (const p of produkRows) {
    if (p.komponen.length === 0) {
      throw new PenawaranError(
        `Produk racikan "${p.namaProduk}" (${p.kodeProduk}) belum memiliki resep komponen.`
      );
    }
    const hpp = hitungHppProdukMixing(
      p.targetVolume,
      p.komponen.map((k) => ({
        takaran: k.takaran,
        hargaSupplier: Number(k.bahan.hargaSupplier),
      }))
    );
    hppProdukMap.set(p.id, hpp);
  }

  const hppBahanMap = new Map<string, number>();
  for (const b of bahanRows) {
    hppBahanMap.set(b.id, toMoney(Number(b.hargaSupplier)));
  }

  return items.map((item, idx) => {
    const produkId = isSupplierMode ? null : item.produkId?.trim() || null;
    const bahanMurniId = item.bahanMurniId?.trim() || null;
    const namaAlias = item.namaAlias?.trim() || null;

    let hppSnapshot: number;
    if (produkId) {
      const hppTerbaru = hppProdukMap.get(produkId);
      if (hppTerbaru === undefined) {
        throw new PenawaranError(
          `Baris #${idx + 1}: Produk racikan tidak ditemukan di database.`
        );
      }
      // Pertahankan hppSnapshot historis jika item produk ini sudah ada di penawaran sebelumnya
      hppSnapshot =
        existingHppByBarangKey?.get(`PRODUK:${produkId}`) ?? hppTerbaru;
    } else if (bahanMurniId) {
      const hppTerbaru = hppBahanMap.get(bahanMurniId);
      if (hppTerbaru === undefined) {
        throw new PenawaranError(
          `Baris #${idx + 1}: Bahan murni tidak ditemukan di database.`
        );
      }
      // Pertahankan hppSnapshot historis jika item bahan ini sudah ada di penawaran sebelumnya
      hppSnapshot =
        existingHppByBarangKey?.get(`BAHAN:${bahanMurniId}`) ?? hppTerbaru;
    } else {
      throw new PenawaranError(
        `Baris #${idx + 1}: Wajib memilih Produk Racikan atau Bahan Murni.`
      );
    }

    if (isSupplierMode) {
      const qty = Math.max(0.1, Number(item.qty) || 0.1);
      const hargaNegoSatuan = toMoney(
        Math.max(0, Number(item.hargaNegoSatuan) || 0)
      );
      if (hargaNegoSatuan <= 0) {
        throw new PenawaranError(
          `Baris #${idx + 1}: Harga nego per satuan wajib lebih dari Rp 0.`
        );
      }
      const hargaJualFinal = toMoney(hargaNegoSatuan * qty);
      const selisihPersen =
        hppSnapshot > 0
          ? Number(
              (((hargaNegoSatuan - hppSnapshot) / hppSnapshot) * 100).toFixed(2)
            )
          : 0;

      return {
        data: {
          produkId: null,
          bahanMurniId,
          qty,
          hppSnapshot: toMoney(hppSnapshot),
          markupPersen: selisihPersen,
          crnPerUnit: 0,
          kemasanDariKita: false,
          namaKemasan: null,
          biayaKemasan: 0,
          qtyKemasan: 1,
          hargaJualFinal,
        },
        namaAlias,
      };
    }

    const barangKey = produkId
      ? `PRODUK:${produkId}`
      : bahanMurniId
        ? `BAHAN:${bahanMurniId}`
        : "";
    const ongkirEfektifItem =
      existingOngkirByBarangKey?.get(barangKey) ?? ongkirPerSatuan;

    const kalkulasi = hitungHargaJualItem({
      hppSnapshot,
      qty: item.qty,
      markupPersen: item.markupPersen,
      ongkirPerSatuan: ongkirEfektifItem,
      crnPerUnit: item.crnPerUnit,
      kemasanDariKita: item.kemasanDariKita,
      biayaKemasan: item.biayaKemasan,
      qtyKemasan: item.qtyKemasan,
    });

    return {
      data: {
        produkId,
        bahanMurniId,
        qty: Number(item.qty),
        hppSnapshot: kalkulasi.hppSnapshot,
        markupPersen: Number(item.markupPersen),
        ongkirPerSatuan: kalkulasi.ongkirPerSatuanEfektif,
        crnPerUnit: kalkulasi.crnPerUnitEfektif,
        kemasanDariKita: Boolean(item.kemasanDariKita),
        namaKemasan: item.kemasanDariKita
          ? item.namaKemasan?.trim() || null
          : null,
        biayaKemasan: kalkulasi.biayaKemasanSatuan,
        qtyKemasan: item.kemasanDariKita ? kalkulasi.qtyKemasanEfektif : 1,
        hargaJualFinal: kalkulasi.hargaJualFinal,
      },
      namaAlias,
    };
  });
}

/**
 * Jika Surat Penawaran ke Supplier berstatus DEAL, otomatis update hargaSupplier
 * di Master Bahan Murni ke Harga Nego yang disepakati, dan catat harga sebelumnya
 * ke tabel RiwayatHargaBahan (Price Ledger). Idempotent: hanya mencatat jika harga berubah.
 */
async function syncHargaBahanSupplierSaatDealTx(
  tx: Prisma.TransactionClient,
  penawaranId: string
) {
  const penawaran = await tx.suratPenawaran.findUnique({
    where: { id: penawaranId },
    include: {
      items: true,
    },
  });

  if (!penawaran || penawaran.status !== "DEAL") return;
  // Penawaran Supplier ditandai dengan tanpa namaSales & namaCustomer cocok di Master Supplier
  if (penawaran.namaSales && penawaran.namaSales.trim() !== "") return;

  const supplier = await tx.supplier.findFirst({
    where: {
      namaPt: {
        equals: penawaran.namaCustomer.trim(),
        mode: "insensitive",
      },
    },
    select: { id: true },
  });

  if (!supplier) return;

  for (const item of penawaran.items) {
    if (!item.bahanMurniId) continue;
    const qty = Number(item.qty) || 0;
    if (qty <= 0) continue;

    const hargaNegoBaru = toMoney(Number(item.hargaJualFinal) / qty);
    if (hargaNegoBaru <= 0) continue;

    const bahan = await tx.bahanMurni.findUnique({
      where: { id: item.bahanMurniId },
      select: {
        id: true,
        hargaSupplier: true,
        supplierId: true,
      },
    });
    if (!bahan) continue;

    const hargaLama = toMoney(Number(bahan.hargaSupplier));
    const supplierIdTarget = bahan.supplierId ?? supplier.id;
    const isHargaBerubah = hargaLama !== hargaNegoBaru;
    const isSupplierBerubah = (bahan.supplierId ?? null) !== supplierIdTarget;

    if (isHargaBerubah || isSupplierBerubah) {
      await tx.riwayatHargaBahan.create({
        data: {
          bahanMurniId: bahan.id,
          hargaLama: bahan.hargaSupplier,
          supplierIdLama: bahan.supplierId ?? null,
        },
      });

      await tx.bahanMurni.update({
        where: { id: bahan.id },
        data: {
          hargaSupplier: hargaNegoBaru,
          supplierId: supplierIdTarget,
        },
      });
    }
  }
}

export async function createPenawaran(
  rawData: z.infer<typeof SuratPenawaranSchema>
): Promise<CreatePenawaranResult> {
  let ctx;
  try {
    ({ ctx } = await requireAdmin("penawaran"));
  } catch {
    return { error: "Akses ditolak: Anda tidak berwenang membuat Surat Penawaran." };
  }

  const parsed = SuratPenawaranSchema.safeParse(rawData);
  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Data form tidak valid." };
  }

  const data = parsed.data;
  const isSupplierMode = data.sumberPerusahaan === "SUPPLIER";

  if (!ctx.isSuperAdmin && isSupplierMode) {
    return {
      error: "Akses ditolak: mode negosiasi Supplier khusus untuk Super Admin.",
    };
  }

  try {
    const hasil = await prisma.$transaction(
      async (tx) => {
        let effectiveItems = data.items;
        let effectivePajakPersen = Number(data.pajakPersen ?? 0);

        // Resolve cabang harga (untuk ongkir per satuan — 0 pada mode Nego Supplier)
        let resolvedCabangHargaId: string | null = null;
        let ongkirPerSatuan = 0;
        if (!isSupplierMode) {
          const requestedCabangId =
            ctx.cabangId ?? data.cabangHargaId?.trim() ?? null;
          const cabangHarga = requestedCabangId
            ? await tx.cabang.findUnique({
                where: { id: requestedCabangId },
                select: { id: true, tambahanOngkirPerSatuan: true },
              })
            : await tx.cabang.findFirst({
                where: { isActive: true },
                orderBy: { createdAt: "asc" },
                select: { id: true, tambahanOngkirPerSatuan: true },
              });
          if (cabangHarga) {
            resolvedCabangHargaId = cabangHarga.id;
            ongkirPerSatuan = toMoney(
              Math.max(0, Number(cabangHarga.tambahanOngkirPerSatuan))
            );
          }
        }

        // Non-SuperAdmin: Margin & PPN 100% dikunci dari pengaturan katalog Super Admin
        if (!ctx.isSuperAdmin) {
          const cfg = await tx.pengaturanKatalog.findUnique({
            where: { id: "default" },
          });
          const lockedMargin = Math.max(0, Number(cfg?.globalMarginPersen ?? 10));
          const lockedPpn = Math.max(0, Number(cfg?.ppnPersen ?? 11));
          effectiveItems = data.items.map((it) => ({
            ...it,
            markupPersen: lockedMargin,
          }));
          effectivePajakPersen = effectivePajakPersen > 0 ? lockedPpn : 0;
        }

        const itemsToCreate = await buildValidatedPenawaranItemsTx(
          tx,
          effectiveItems,
          undefined,
          isSupplierMode,
          ongkirPerSatuan
        );

        const nomorSurat = await generateNomor(tx, "SPH");
        const tanggalSurat = data.tanggal
          ? parseDateOnlyUTC(data.tanggal)
          : todayDateWIB();

        const shouldLemparSales =
          !isSupplierMode &&
          (data.status ?? "DRAFT") === "DRAFT" &&
          Boolean(data.lemparKeSales?.salesId);

        let targetSales: { id: string; nama: string } | null = null;
        let targetCustomer: { id: string; nama: string } | null = null;
        if (shouldLemparSales && data.lemparKeSales) {
          const [salesRow, custRow] = await Promise.all([
            tx.user.findUnique({
              where: { id: data.lemparKeSales.salesId },
              select: { id: true, nama: true, role: true, isActive: true },
            }),
            tx.customer.findFirst({
              where: {
                nama: { equals: data.namaCustomer.trim(), mode: "insensitive" },
                isActive: true,
              },
              select: { id: true, nama: true },
            }),
          ]);
          if (!salesRow || salesRow.role !== "SALES" || !salesRow.isActive) {
            throw new PenawaranError(
              "Akun Sales yang dipilih tidak valid atau sedang nonaktif."
            );
          }
          if (!custRow) {
            throw new PenawaranError(
              `Customer "${data.namaCustomer.trim()}" tidak ditemukan di Master Customer aktif sehingga belum bisa dijadwalkan ke Sales.`
            );
          }
          targetSales = { id: salesRow.id, nama: salesRow.nama };
          targetCustomer = custRow;
        }

        const created = await tx.suratPenawaran.create({
          data: {
            nomorSurat,
            cabangHargaId: resolvedCabangHargaId,
            namaCustomer: data.namaCustomer.trim(),
            namaSales: isSupplierMode
              ? null
              : targetSales
                ? targetSales.nama
                : data.namaSales?.trim() || null,
            picCustomer: data.picCustomer?.trim() || null,
            pajakPersen: effectivePajakPersen,
            tanggal: tanggalSurat,
            status: data.status ?? "DRAFT",
            catatan: data.catatan?.trim() || null,
          },
          select: { id: true, nomorSurat: true },
        });

        for (const entry of itemsToCreate) {
          const itemCreated = await tx.penawaranItem.create({
            data: {
              penawaranId: created.id,
              ...entry.data,
            },
            select: { id: true },
          });
          if (entry.namaAlias) {
            await tx.$executeRaw`UPDATE penawaran_item SET nama_alias = ${entry.namaAlias} WHERE id = ${itemCreated.id}`;
          }
        }

        if (ctx.isSuperAdmin && (data.status ?? "DRAFT") === "DEAL") {
          await syncHargaBahanSupplierSaatDealTx(tx, created.id);
        }

        let nomorKunjungan: string | undefined;
        if (shouldLemparSales && data.lemparKeSales && targetSales && targetCustomer) {
          nomorKunjungan = await generateNomor(tx, "KJS");
          await tx.kunjunganSales.create({
            data: {
              nomorKunjungan,
              salesId: targetSales.id,
              customerId: targetCustomer.id,
              dibuatOleh: ctx.userId,
              sumber: "KANTOR",
              kategori: "PENAWARAN",
              tanggalJadwal: parseDateOnlyUTC(data.lemparKeSales.tanggalJadwal),
              catatanJadwal: data.lemparKeSales.catatanJadwal?.trim() || null,
              penawaranId: created.id,
              status: "TERJADWAL",
            },
          });
        }

        return { ...created, nomorKunjungan };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidateModulPenawaran();
    if (hasil.nomorKunjungan) {
      revalidatePath("/kunjungan-sales");
      revalidatePath("/sales");
      revalidatePath("/dashboard");
    }
    return {
      success: true,
      id: hasil.id,
      nomorSurat: hasil.nomorSurat,
      nomorKunjungan: hasil.nomorKunjungan,
    };
  } catch (e) {
    if (e instanceof PenawaranError) {
      return { error: e.message };
    }
    return { error: pesanErrorPrisma(e, "menyimpan Surat Penawaran") };
  }
}

export async function updatePenawaran(
  id: string,
  rawData: z.infer<typeof SuratPenawaranSchema>
): Promise<CreatePenawaranResult> {
  let ctx;
  try {
    ({ ctx } = await requireAdmin("penawaran"));
  } catch {
    return { error: "Akses ditolak: Anda tidak berwenang mengubah Surat Penawaran." };
  }

  if (!id || id.trim() === "") {
    return { error: "ID Surat Penawaran tidak valid." };
  }

  const parsed = SuratPenawaranSchema.safeParse(rawData);
  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Data form tidak valid." };
  }

  const data = parsed.data;
  const isSupplierMode = data.sumberPerusahaan === "SUPPLIER";

  if (!ctx.isSuperAdmin && isSupplierMode) {
    return {
      error: "Akses ditolak: mode negosiasi Supplier khusus untuk Super Admin.",
    };
  }

  try {
    const hasil = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.suratPenawaran.findUnique({
          where: { id },
          select: {
            id: true,
            nomorSurat: true,
            cabangHargaId: true,
            pajakPersen: true,
            namaCustomer: true,
            namaSales: true,
            items: {
              select: {
                id: true,
                produkId: true,
                bahanMurniId: true,
                namaAlias: true,
                qty: true,
                hppSnapshot: true,
                markupPersen: true,
                ongkirPerSatuan: true,
                crnPerUnit: true,
                hargaJualFinal: true,
                produk: { select: { namaProduk: true, satuanTarget: true } },
                bahanMurni: { select: { nama: true, satuan: true } },
                _count: { select: { negoItems: true } },
              },
            },
          },
        });
        if (!existing) {
          throw new PenawaranError("Surat Penawaran tidak ditemukan.");
        }

        const activeKunjungan = await tx.kunjunganSales.findFirst({
          where: {
            penawaranId: id,
            status: {
              in: [
                "TERJADWAL",
                "MENUNGGU_VERIFIKASI_NEGO",
                "MENUNGGU_VERIFIKASI_BATAL",
              ],
            },
          },
          select: { nomorKunjungan: true, status: true },
        });
        if (activeKunjungan) {
          throw new PenawaranError(
            activeKunjungan.status === "MENUNGGU_VERIFIKASI_NEGO"
              ? `SPH ${existing.nomorSurat} sedang menunggu keputusan Verifikasi Negosiasi Sales (${activeKunjungan.nomorKunjungan}). Selesaikan di menu Kunjungan Sales terlebih dahulu.`
              : `SPH ${existing.nomorSurat} sedang aktif dipegang Sales pada jadwal ${activeKunjungan.nomorKunjungan}. Batalkan jadwal terlebih dahulu sebelum mengubah isi SPH.`
          );
        }

        // Cegah Admin non-SuperAdmin mengedit surat penawaran khusus Nego Supplier
        if (!ctx.isSuperAdmin && !existing.namaSales) {
          const [matchSupp, matchCust] = await Promise.all([
            tx.supplier.findFirst({
              where: {
                namaPt: { equals: existing.namaCustomer.trim(), mode: "insensitive" },
              },
              select: { id: true },
            }),
            tx.customer.findFirst({
              where: {
                nama: { equals: existing.namaCustomer.trim(), mode: "insensitive" },
              },
              select: { id: true },
            }),
          ]);
          if (matchSupp && !matchCust) {
            throw new PenawaranError(
              "Akses ditolak: penawaran negosiasi Supplier hanya dapat diubah oleh Super Admin."
            );
          }
        }

        const existingHppByBarangKey = new Map<string, number>();
        const existingMarkupByBarangKey = new Map<string, number>();
        const existingOngkirByBarangKey = new Map<string, number>();
        for (const oldItem of existing.items) {
          const key = oldItem.produkId
            ? `PRODUK:${oldItem.produkId}`
            : oldItem.bahanMurniId
              ? `BAHAN:${oldItem.bahanMurniId}`
              : "";
          if (!key) continue;
          existingHppByBarangKey.set(key, toMoney(Number(oldItem.hppSnapshot)));
          existingMarkupByBarangKey.set(key, Number(oldItem.markupPersen) || 0);
          existingOngkirByBarangKey.set(
            key,
            toMoney(Number(oldItem.ongkirPerSatuan ?? 0))
          );
        }

        let effectiveItems = data.items;
        let effectivePajakPersen = Number(data.pajakPersen ?? 0);

        let resolvedCabangHargaId: string | null = null;
        let ongkirPerSatuan = 0;
        if (!isSupplierMode) {
          const requestedCabangId =
            ctx.cabangId ?? data.cabangHargaId?.trim() ?? null;
          const cabangHarga = requestedCabangId
            ? await tx.cabang.findUnique({
                where: { id: requestedCabangId },
                select: { id: true, tambahanOngkirPerSatuan: true },
              })
            : await tx.cabang.findFirst({
                where: { isActive: true },
                orderBy: { createdAt: "asc" },
                select: { id: true, tambahanOngkirPerSatuan: true },
              });
          if (cabangHarga) {
            resolvedCabangHargaId = cabangHarga.id;
            ongkirPerSatuan = toMoney(
              Math.max(0, Number(cabangHarga.tambahanOngkirPerSatuan))
            );
          }
        }

        const cabangBerubah =
          (existing.cabangHargaId ?? null) !== (resolvedCabangHargaId ?? null);

        if (!ctx.isSuperAdmin) {
          const cfg = await tx.pengaturanKatalog.findUnique({
            where: { id: "default" },
          });
          const lockedMargin = Math.max(0, Number(cfg?.globalMarginPersen ?? 10));
          const lockedPpn = Math.max(0, Number(cfg?.ppnPersen ?? 11));
          // Pertahankan markup asli untuk item yang sudah ada pada SPH ini (jika cabang harga tidak diubah),
          // dan gunakan lockedMargin Katalog hanya untuk item baru yang ditambahkan oleh Admin Penawaran.
          effectiveItems = data.items.map((it) => {
            const key = it.produkId?.trim()
              ? `PRODUK:${it.produkId.trim()}`
              : it.bahanMurniId?.trim()
                ? `BAHAN:${it.bahanMurniId.trim()}`
                : "";
            const preservedMarkup =
              !cabangBerubah && key && existingMarkupByBarangKey.has(key)
                ? existingMarkupByBarangKey.get(key)!
                : lockedMargin;
            return {
              ...it,
              markupPersen: preservedMarkup,
            };
          });
          const savedPpn = Number(existing.pajakPersen ?? 0);
          effectivePajakPersen =
            effectivePajakPersen > 0
              ? savedPpn > 0
                ? savedPpn
                : lockedPpn
              : 0;
        }

        const itemsToCreate = await buildValidatedPenawaranItemsTx(
          tx,
          effectiveItems,
          existingHppByBarangKey,
          isSupplierMode,
          ongkirPerSatuan,
          !cabangBerubah ? existingOngkirByBarangKey : undefined
        );
        const tanggalSurat = data.tanggal
          ? parseDateOnlyUTC(data.tanggal)
          : todayDateWIB();

        const updated = await tx.suratPenawaran.update({
          where: { id },
          data: {
            cabangHargaId: resolvedCabangHargaId,
            namaCustomer: data.namaCustomer.trim(),
            namaSales: isSupplierMode ? null : data.namaSales?.trim() || null,
            picCustomer: data.picCustomer?.trim() || null,
            pajakPersen: effectivePajakPersen,
            tanggal: tanggalSurat,
            status: data.status ?? "DRAFT",
            catatan: data.catatan?.trim() || null,
          },
          select: { id: true, nomorSurat: true },
        });

        // Update in-place agar ID PenawaranItem lama tetap utuh (mencegah cascade delete
        // yang menghapus riwayat NegoPenawaranItem pada KunjunganSales).
        const oldPpnMult =
          Number(existing.pajakPersen ?? 0) > 0
            ? 1 + Number(existing.pajakPersen) / 100
            : 1;
        const newPpnMult =
          effectivePajakPersen > 0 ? 1 + effectivePajakPersen / 100 : 1;

        const remainingOld = [...existing.items];
        for (const entry of itemsToCreate) {
          const matchIdx = remainingOld.findIndex(
            (old) =>
              (entry.data.produkId && old.produkId === entry.data.produkId) ||
              (entry.data.bahanMurniId &&
                old.bahanMurniId === entry.data.bahanMurniId)
          );
          if (matchIdx >= 0) {
            const matched = remainingOld.splice(matchIdx, 1)[0]!;
            await tx.penawaranItem.update({
              where: { id: matched.id },
              data: {
                ...entry.data,
                namaAlias: entry.namaAlias ?? null,
              },
            });

            // Catat riwayat perubahan harga / markup / CRN bila ada perbedaan angka
            const oldQty = Number(matched.qty) || 1;
            const newQty = Number(entry.data.qty) || 1;
            const oldDppUnit = toMoney(Number(matched.hargaJualFinal) / oldQty);
            const newDppUnit = toMoney(
              Number(entry.data.hargaJualFinal) / newQty
            );
            const oldPdfUnit = toMoney(oldDppUnit * oldPpnMult);
            const newPdfUnit = toMoney(newDppUnit * newPpnMult);
            const oldCrn = toMoney(Number(matched.crnPerUnit ?? 0));
            const newCrn = toMoney(Number(entry.data.crnPerUnit ?? 0));
            const oldMarkup = Number(matched.markupPersen ?? 0);
            const newMarkup = Number(entry.data.markupPersen ?? 0);

            if (
              Math.abs(oldPdfUnit - newPdfUnit) >= 1 ||
              Math.abs(oldCrn - newCrn) >= 1 ||
              Math.abs(oldMarkup - newMarkup) >= 0.01
            ) {
              const namaAsli =
                matched.produk?.namaProduk ??
                matched.bahanMurni?.nama ??
                "Barang";
              const namaBarang =
                (entry.namaAlias ?? matched.namaAlias)?.trim() || namaAsli;
              const satuan =
                matched.produk?.satuanTarget ??
                matched.bahanMurni?.satuan ??
                "Satuan";
              await tx.riwayatPerubahanPenawaran.create({
                data: {
                  penawaranId: updated.id,
                  sumber: "EDIT_MANUAL",
                  nomorKunjungan: null,
                  namaBarang,
                  satuan,
                  qty: newQty,
                  hargaPdfSebelum: oldPdfUnit,
                  hargaPdfSesudah: newPdfUnit,
                  hargaNonCrnSebelum: Math.max(0, toMoney(oldDppUnit - oldCrn)),
                  hargaNonCrnSesudah: Math.max(0, toMoney(newDppUnit - newCrn)),
                  crnSebelum: oldCrn,
                  crnSesudah: newCrn,
                  markupPersenSebelum: oldMarkup,
                  markupPersenSesudah: newMarkup,
                  diubahOlehNama: ctx.nama || "Admin",
                  catatan: "Perubahan harga / CRN melalui Edit Surat Penawaran.",
                },
              });
            }
          } else {
            await tx.penawaranItem.create({
              data: {
                penawaranId: updated.id,
                ...entry.data,
                namaAlias: entry.namaAlias ?? null,
              },
            });
          }
        }

        for (const removedOld of remainingOld) {
          if (removedOld._count.negoItems > 0) {
            throw new PenawaranError(
              "Item yang sudah memiliki riwayat negosiasi Sales tidak dapat dihapus dari SPH ini (silakan buat SPH baru bila ingin mengganti jenis barang)."
            );
          }
          await tx.penawaranItem.delete({ where: { id: removedOld.id } });
        }

        if (ctx.isSuperAdmin && (data.status ?? "DRAFT") === "DEAL") {
          await syncHargaBahanSupplierSaatDealTx(tx, updated.id);
        }

        return updated;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidateModulPenawaran();
    revalidatePath(`/penawaran/${id}`);
    revalidatePath(`/penawaran/${id}/edit`);
    return {
      success: true,
      id: hasil.id,
      nomorSurat: hasil.nomorSurat,
    };
  } catch (e) {
    if (e instanceof PenawaranError) {
      return { error: e.message };
    }
    return { error: pesanErrorPrisma(e, "memperbarui Surat Penawaran") };
  }
}

export async function lemparSphKeSales(input: {
  penawaranId: string;
  salesId: string;
  tanggalJadwal: string;
  catatanJadwal?: string;
}): Promise<
  | { success: true; nomorKunjungan: string; salesNama: string }
  | { success?: false; error: string }
> {
  let ctx;
  try {
    ({ ctx } = await requireAdmin("penawaran"));
  } catch {
    return {
      error: "Akses ditolak: Anda tidak berwenang melempar Surat Penawaran ke Sales.",
    };
  }

  if (!input.penawaranId?.trim()) {
    return { error: "ID Surat Penawaran tidak valid." };
  }
  if (!input.salesId?.trim()) {
    return { error: "Pilih akun Sales terlebih dahulu." };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.tanggalJadwal ?? "")) {
    return { error: "Tanggal jadwal kunjungan wajib diisi (YYYY-MM-DD)." };
  }

  try {
    const hasil = await prisma.$transaction(
      async (tx) => {
        const [sph, sales] = await Promise.all([
          tx.suratPenawaran.findUnique({
            where: { id: input.penawaranId.trim() },
            select: { id: true, nomorSurat: true, namaCustomer: true, status: true },
          }),
          tx.user.findUnique({
            where: { id: input.salesId.trim() },
            select: { id: true, nama: true, role: true, isActive: true },
          }),
        ]);

        if (!sph) {
          throw new PenawaranError("Surat Penawaran tidak ditemukan.");
        }
        if (sph.status !== "DRAFT") {
          throw new PenawaranError(
            `SPH ${sph.nomorSurat} berstatus ${sph.status}. Hanya SPH berstatus DRAFT yang bisa dilempar ke Sales.`
          );
        }
        if (!sales || sales.role !== "SALES" || !sales.isActive) {
          throw new PenawaranError(
            "Akun Sales tidak valid atau sedang nonaktif."
          );
        }

        const customer = await tx.customer.findFirst({
          where: {
            nama: { equals: sph.namaCustomer.trim(), mode: "insensitive" },
            isActive: true,
          },
          select: { id: true, nama: true },
        });
        if (!customer) {
          throw new PenawaranError(
            `Perusahaan "${sph.namaCustomer}" tidak terdaftar di Master Customer aktif (tidak bisa dilempar ke Sales).`
          );
        }

        const existingActive = await tx.kunjunganSales.findFirst({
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
        if (existingActive) {
          throw new PenawaranError(
            `SPH ${sph.nomorSurat} sudah sedang dijadwalkan di ${existingActive.nomorKunjungan}.`
          );
        }

        // Sinkronkan nama sales di SPH agar cocok dengan sales yang turun ke lapangan
        await tx.suratPenawaran.update({
          where: { id: sph.id },
          data: { namaSales: sales.nama },
        });

        const nomorKunjungan = await generateNomor(tx, "KJS");
        await tx.kunjunganSales.create({
          data: {
            nomorKunjungan,
            salesId: sales.id,
            customerId: customer.id,
            dibuatOleh: ctx.userId,
            sumber: "KANTOR",
            kategori: "PENAWARAN",
            tanggalJadwal: parseDateOnlyUTC(input.tanggalJadwal),
            catatanJadwal: input.catatanJadwal?.trim() || null,
            penawaranId: sph.id,
            status: "TERJADWAL",
          },
        });

        return { nomorKunjungan, salesNama: sales.nama };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidateModulPenawaran();
    revalidatePath("/kunjungan-sales");
    revalidatePath("/sales");
    revalidatePath("/dashboard");
    return {
      success: true,
      nomorKunjungan: hasil.nomorKunjungan,
      salesNama: hasil.salesNama,
    };
  } catch (e) {
    if (e instanceof PenawaranError) {
      return { error: e.message };
    }
    return { error: pesanErrorPrisma(e, "melempar Surat Penawaran ke Sales") };
  }
}

export async function updatePenawaranQuickMeta(
  id: string,
  meta: {
    status: "DRAFT" | "DEAL" | "BATAL";
    namaSales?: string;
    picCustomer?: string;
  }
): Promise<CrudResult> {
  let ctx;
  try {
    ({ ctx } = await requireAdmin("penawaran"));
  } catch {
    return { error: "Akses ditolak: Anda tidak berwenang mengubah Surat Penawaran." };
  }

  if (!id || id.trim() === "") {
    return { error: "ID Surat Penawaran tidak valid." };
  }

  if (meta.status !== "DRAFT" && meta.status !== "DEAL" && meta.status !== "BATAL") {
    return { error: "Status penawaran harus DRAFT, DEAL, atau BATAL." };
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const activeKunjungan = await tx.kunjunganSales.findFirst({
          where: {
            penawaranId: id,
            status: {
              in: [
                "TERJADWAL",
                "MENUNGGU_VERIFIKASI_NEGO",
                "MENUNGGU_VERIFIKASI_BATAL",
              ],
            },
          },
          select: { nomorKunjungan: true, status: true },
        });
        if (activeKunjungan) {
          throw new PenawaranError(
            activeKunjungan.status === "MENUNGGU_VERIFIKASI_NEGO"
              ? `SPH ini sedang menunggu keputusan Verifikasi Negosiasi Sales (${activeKunjungan.nomorKunjungan}). Selesaikan di menu Kunjungan Sales terlebih dahulu.`
              : `SPH ini sedang aktif dipegang Sales pada jadwal ${activeKunjungan.nomorKunjungan}. Batalkan jadwal terlebih dahulu sebelum mengubah status SPH.`
          );
        }

        await tx.suratPenawaran.update({
          where: { id },
          data: {
            status: meta.status,
            namaSales: meta.namaSales?.trim() || null,
            picCustomer: meta.picCustomer?.trim() || null,
          },
        });

        if (ctx.isSuperAdmin && meta.status === "DEAL") {
          await syncHargaBahanSupplierSaatDealTx(tx, id);
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (e) {
    if (e instanceof PenawaranError) {
      return { error: e.message };
    }
    return { error: pesanErrorPrisma(e, "memperbarui status Surat Penawaran") };
  }

  revalidateModulPenawaran();
  revalidatePath("/kunjungan-sales");
  return { success: true };
}

// =====================================================================
//  SERVER ACTIONS CRUD: MASTER SUPPLIER (/master/supplier)
// =====================================================================

export async function saveSupplier(
  rawData: z.infer<typeof SupplierSchema>
): Promise<CrudResult> {
  try {
    await requireAdmin("supplier");
  } catch {
    return { error: "Akses ditolak: hanya Super Admin yang berwenang." };
  }

  const parsed = SupplierSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "Data supplier tidak valid.",
    };
  }

  const { id, namaPt, pic, kontak, alamat } = parsed.data;
  const namaPtClean = namaPt.trim();
  const payload = {
    namaPt: namaPtClean,
    pic: pic?.trim() || null,
    kontak: kontak?.trim() || null,
    alamat: alamat?.trim() || null,
  };

  try {
    const duplikat = await prisma.supplier.findFirst({
      where: {
        namaPt: { equals: namaPtClean, mode: "insensitive" },
        ...(id && id.trim() !== "" ? { id: { not: id.trim() } } : {}),
      },
      select: { id: true, namaPt: true },
    });

    if (duplikat) {
      return {
        error: `Supplier "${duplikat.namaPt}" sudah terdaftar di Master Supplier.`,
      };
    }

    if (id && id.trim() !== "") {
      await prisma.supplier.update({
        where: { id: id.trim() },
        data: payload,
      });
    } else {
      await prisma.supplier.create({
        data: payload,
      });
    }
  } catch (e) {
    return { error: pesanErrorPrisma(e, "menyimpan data supplier") };
  }

  revalidateModulPenawaran();
  return { success: true };
}

export async function deleteSupplier(id: string): Promise<CrudResult> {
  try {
    await requireAdmin("supplier");
  } catch {
    return { error: "Akses ditolak: hanya Super Admin yang berwenang." };
  }

  if (!id || id.trim() === "") {
    return { error: "ID supplier tidak valid." };
  }

  try {
    const existing = await prisma.supplier.findUnique({
      where: { id: id.trim() },
      select: {
        id: true,
        namaPt: true,
        _count: {
          select: {
            bahanMurni: true,
            riwayatHargaLama: true,
            tujuanPerjalanan: true,
          },
        },
      },
    });

    if (!existing) {
      return { error: "Data supplier tidak ditemukan." };
    }

    if (
      existing._count.bahanMurni > 0 ||
      existing._count.riwayatHargaLama > 0 ||
      existing._count.tujuanPerjalanan > 0
    ) {
      return {
        error: `Supplier "${existing.namaPt}" tidak dapat dihapus karena masih tertaut pada ${existing._count.bahanMurni} Bahan Murni, ${existing._count.riwayatHargaLama} Riwayat Harga, atau ${existing._count.tujuanPerjalanan} tujuan Surat Jalan.`,
      };
    }

    await prisma.supplier.delete({
      where: { id: id.trim() },
    });
  } catch (e) {
    return { error: pesanErrorPrisma(e, "menghapus supplier") };
  }

  revalidateModulPenawaran();
  return { success: true };
}

// =====================================================================
//  SERVER ACTIONS CRUD + SOFT DELETE + PRICE LEDGER: MASTER BAHAN MURNI
// =====================================================================

export async function saveBahanMurni(
  rawData: z.infer<typeof BahanMurniSchema>
): Promise<CrudResult> {
  try {
    await requireAdmin("bahan_murni");
  } catch {
    return { error: "Akses ditolak: hanya Super Admin yang berwenang." };
  }

  const parsed = BahanMurniSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "Data bahan murni tidak valid.",
    };
  }

  const { id, kodeBahan, nama, satuan, hargaSupplier, supplierId } =
    parsed.data;
  const hargaBaru = toMoney(hargaSupplier);
  const supplierIdBaru =
    supplierId && supplierId.trim() !== "" ? supplierId.trim() : null;

  const payload = {
    kodeBahan,
    nama,
    satuan,
    hargaSupplier: hargaBaru,
    supplierId: supplierIdBaru,
    isActive: true,
  };

  try {
    if (id && id.trim() !== "") {
      await prisma.$transaction(async (tx) => {
        const existing = await tx.bahanMurni.findUnique({
          where: { id: id.trim() },
          select: {
            id: true,
            hargaSupplier: true,
            supplierId: true,
          },
        });

        if (!existing) {
          throw new PenawaranError("Data bahan murni tidak ditemukan.");
        }

        const hargaLama = toMoney(Number(existing.hargaSupplier));
        const supplierIdLama = existing.supplierId ?? null;

        // Logic Cerdas Price Ledger: catat riwayat jika harga atau supplier berubah
        if (hargaBaru !== hargaLama || supplierIdBaru !== supplierIdLama) {
          await tx.riwayatHargaBahan.create({
            data: {
              bahanMurniId: existing.id,
              hargaLama: existing.hargaSupplier,
              supplierIdLama,
            },
          });
        }

        await tx.bahanMurni.update({
          where: { id: existing.id },
          data: payload,
        });
      });
    } else {
      await prisma.bahanMurni.create({
        data: payload,
      });
    }
  } catch (e) {
    if (e instanceof PenawaranError) {
      return { error: e.message };
    }
    if ((e as { code?: string })?.code === "P2002") {
      return { error: `Kode bahan "${kodeBahan}" sudah terdaftar.` };
    }
    return { error: pesanErrorPrisma(e, "menyimpan bahan murni") };
  }

  revalidateModulPenawaran();
  return { success: true };
}

export const saveBahanMentah = saveBahanMurni;

/**
 * Soft Delete BahanMurni:
 * Mengubah isActive menjadi false dan membebaskan constraint @unique kodeBahan
 * dengan menambahkan suffix `_archived_${Date.now()}`.
 */
export async function deleteBahanMurni(id: string): Promise<CrudResult> {
  try {
    await requireAdmin("bahan_murni");
  } catch {
    return { error: "Akses ditolak: hanya Super Admin yang berwenang." };
  }

  if (!id || id.trim() === "") {
    return { error: "ID bahan murni tidak valid." };
  }

  try {
    const existing = await prisma.bahanMurni.findUnique({
      where: { id },
      select: { id: true, kodeBahan: true, isActive: true },
    });

    if (!existing) {
      return { error: "Data bahan murni tidak ditemukan." };
    }

    if (!existing.isActive) {
      return { error: "Bahan murni ini sudah berstatus Nonaktif (diarsipkan)." };
    }

    const archivedKode = existing.kodeBahan.includes("_archived_")
      ? existing.kodeBahan
      : `${existing.kodeBahan}_archived_${Date.now()}`;

    await prisma.bahanMurni.update({
      where: { id },
      data: {
        isActive: false,
        kodeBahan: archivedKode,
      },
    });
  } catch (e) {
    return { error: pesanErrorPrisma(e, "menonaktifkan bahan murni") };
  }

  revalidateModulPenawaran();
  return { success: true };
}

export const deleteBahanMentah = deleteBahanMurni;

// =====================================================================
//  SERVER ACTIONS CRUD + SOFT DELETE: DAPUR PRODUK MIXING
// =====================================================================

export async function saveProdukMixing(
  rawData: z.infer<typeof ProdukMixingSchema>
): Promise<CrudResult> {
  try {
    await requireAdmin("produk_mixing");
  } catch {
    return { error: "Akses ditolak: hanya Super Admin yang berwenang." };
  }

  // GUARD CLAUSE EKSPLISIT (Anti Division by Zero saat hitung HPP)
  if (
    typeof rawData?.targetVolume !== "number" ||
    Number.isNaN(rawData.targetVolume) ||
    rawData.targetVolume < 0.1
  ) {
    return {
      error:
        "Target volume wajib minimal 0.1 (tidak boleh <= 0 untuk mencegah Division by Zero saat menghitung HPP).",
    };
  }

  const parsed = ProdukMixingSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      error:
        parsed.error.errors[0]?.message ?? "Data resep produk mixing tidak valid.",
    };
  }

  const { id, kodeProduk, namaProduk, targetVolume, satuanTarget, komponen } =
    parsed.data;

  if (targetVolume <= 0) {
    return { error: "Target volume harus lebih besar dari 0 (minimal 0.1)." };
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const bahanIds = [...new Set(komponen.map((k) => k.bahanId))];
        const countBahan = await tx.bahanMurni.count({
          where: { id: { in: bahanIds } },
        });
        if (countBahan !== bahanIds.length) {
          throw new PenawaranError(
            "Ada komponen bahan murni yang tidak ditemukan di database."
          );
        }

        const komponenRows = komponen.map((k) => ({
          bahanId: k.bahanId,
          takaran: Number(k.takaran),
        }));

        if (id && id.trim() !== "") {
          await tx.produkMixing.update({
            where: { id },
            data: {
              kodeProduk,
              namaProduk,
              targetVolume: Number(targetVolume),
              satuanTarget,
              isActive: true,
              komponen: {
                deleteMany: {},
                create: komponenRows,
              },
            },
          });
        } else {
          await tx.produkMixing.create({
            data: {
              kodeProduk,
              namaProduk,
              targetVolume: Number(targetVolume),
              satuanTarget,
              isActive: true,
              komponen: {
                create: komponenRows,
              },
            },
          });
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (e) {
    if (e instanceof PenawaranError) {
      return { error: e.message };
    }
    if ((e as { code?: string })?.code === "P2002") {
      return { error: `Kode produk "${kodeProduk}" sudah terdaftar.` };
    }
    return { error: pesanErrorPrisma(e, "menyimpan resep produk mixing") };
  }

  revalidateModulPenawaran();
  return { success: true };
}

/**
 * Soft Delete ProdukMixing:
 * Mengubah isActive menjadi false dan membebaskan constraint @unique kodeProduk
 * dengan menambahkan suffix `_archived_${Date.now()}`.
 */
export async function deleteProdukMixing(id: string): Promise<CrudResult> {
  try {
    await requireAdmin("produk_mixing");
  } catch {
    return { error: "Akses ditolak: hanya Super Admin yang berwenang." };
  }

  if (!id || id.trim() === "") {
    return { error: "ID produk mixing tidak valid." };
  }

  try {
    const existing = await prisma.produkMixing.findUnique({
      where: { id },
      select: { id: true, kodeProduk: true, isActive: true },
    });

    if (!existing) {
      return { error: "Data produk mixing tidak ditemukan." };
    }

    if (!existing.isActive) {
      return { error: "Produk mixing ini sudah berstatus Nonaktif (diarsipkan)." };
    }

    const archivedKode = existing.kodeProduk.includes("_archived_")
      ? existing.kodeProduk
      : `${existing.kodeProduk}_archived_${Date.now()}`;

    await prisma.produkMixing.update({
      where: { id },
      data: {
        isActive: false,
        kodeProduk: archivedKode,
      },
    });
  } catch (e) {
    return { error: pesanErrorPrisma(e, "menonaktifkan produk mixing") };
  }

  revalidateModulPenawaran();
  return { success: true };
}

/**
 * Simpan & Kunci pengaturan Global Margin (%) dan PPN (%) untuk Katalog Harga
 * dan Surat Penawaran milik Admin non-SuperAdmin.
 * Eksklusif SUPER_ADMIN.
 */
export async function simpanPengaturanKatalog(input: {
  globalMarginPersen: number;
  ppnPersen: number;
  cabangId?: string;
  tambahanOngkirPerSatuan?: number;
}): Promise<CrudResult> {
  let ctx;
  try {
    ctx = await requireSuperAdmin();
  } catch {
    return {
      error: "Akses ditolak: hanya Super Admin yang boleh mengunci margin & PPN katalog.",
    };
  }

  const margin = Number(input.globalMarginPersen);
  const ppn = Number(input.ppnPersen);
  const ongkir =
    input.tambahanOngkirPerSatuan !== undefined
      ? toMoney(Number(input.tambahanOngkirPerSatuan))
      : undefined;

  if (!Number.isFinite(margin) || margin < 0 || margin > 500) {
    return { error: "Global Margin (%) harus berada di antara 0% sampai 500%." };
  }
  if (!Number.isFinite(ppn) || ppn < 0 || ppn > 100) {
    return { error: "PPN (%) harus berada di antara 0% sampai 100%." };
  }
  if (ongkir !== undefined && (!Number.isFinite(ongkir) || ongkir < 0)) {
    return { error: "Tambahan ongkir per satuan tidak boleh kurang dari Rp 0." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.pengaturanKatalog.upsert({
        where: { id: "default" },
        create: {
          id: "default",
          globalMarginPersen: margin,
          ppnPersen: ppn,
          updatedByNama: ctx.nama,
        },
        update: {
          globalMarginPersen: margin,
          ppnPersen: ppn,
          updatedByNama: ctx.nama,
        },
      });

      if (input.cabangId && ongkir !== undefined) {
        await tx.cabang.update({
          where: { id: input.cabangId },
          data: { tambahanOngkirPerSatuan: ongkir },
        });
      }
    });
  } catch (e) {
    return { error: pesanErrorPrisma(e, "menyimpan pengaturan katalog harga") };
  }

  revalidateModulPenawaran();
  revalidatePath("/master-cabang");
  return { success: true };
}
