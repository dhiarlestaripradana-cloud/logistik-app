"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth-guard";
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
  | { success: true; id: string; nomorSurat: string }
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
  isSupplierMode = false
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

    const kalkulasi = hitungHargaJualItem({
      hppSnapshot,
      qty: item.qty,
      markupPersen: item.markupPersen,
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
  try {
    await requireAdmin();
  } catch {
    return { error: "Akses ditolak: hanya Super Admin / Owner yang berwenang." };
  }

  const parsed = SuratPenawaranSchema.safeParse(rawData);
  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Data form tidak valid." };
  }

  const data = parsed.data;
  const isSupplierMode = data.sumberPerusahaan === "SUPPLIER";

  try {
    const hasil = await prisma.$transaction(
      async (tx) => {
        const itemsToCreate = await buildValidatedPenawaranItemsTx(
          tx,
          data.items,
          undefined,
          isSupplierMode
        );

        const nomorSurat = await generateNomor(tx, "SPH");
        const tanggalSurat = data.tanggal
          ? parseDateOnlyUTC(data.tanggal)
          : todayDateWIB();

        const created = await tx.suratPenawaran.create({
          data: {
            nomorSurat,
            namaCustomer: data.namaCustomer.trim(),
            namaSales: isSupplierMode ? null : data.namaSales?.trim() || null,
            picCustomer: data.picCustomer?.trim() || null,
            pajakPersen: Number(data.pajakPersen ?? 0),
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

        if ((data.status ?? "DRAFT") === "DEAL") {
          await syncHargaBahanSupplierSaatDealTx(tx, created.id);
        }

        return created;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidateModulPenawaran();
    return {
      success: true,
      id: hasil.id,
      nomorSurat: hasil.nomorSurat,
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
  try {
    await requireAdmin();
  } catch {
    return { error: "Akses ditolak: hanya Super Admin / Owner yang berwenang." };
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

  try {
    const hasil = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.suratPenawaran.findUnique({
          where: { id },
          select: {
            id: true,
            nomorSurat: true,
            items: {
              select: {
                produkId: true,
                bahanMurniId: true,
                hppSnapshot: true,
              },
            },
          },
        });
        if (!existing) {
          throw new PenawaranError("Surat Penawaran tidak ditemukan.");
        }

        const existingHppByBarangKey = new Map<string, number>();
        for (const oldItem of existing.items) {
          if (oldItem.produkId) {
            existingHppByBarangKey.set(
              `PRODUK:${oldItem.produkId}`,
              toMoney(Number(oldItem.hppSnapshot))
            );
          } else if (oldItem.bahanMurniId) {
            existingHppByBarangKey.set(
              `BAHAN:${oldItem.bahanMurniId}`,
              toMoney(Number(oldItem.hppSnapshot))
            );
          }
        }

        const itemsToCreate = await buildValidatedPenawaranItemsTx(
          tx,
          data.items,
          existingHppByBarangKey,
          isSupplierMode
        );
        const tanggalSurat = data.tanggal
          ? parseDateOnlyUTC(data.tanggal)
          : todayDateWIB();

        const updated = await tx.suratPenawaran.update({
          where: { id },
          data: {
            namaCustomer: data.namaCustomer.trim(),
            namaSales: isSupplierMode ? null : data.namaSales?.trim() || null,
            picCustomer: data.picCustomer?.trim() || null,
            pajakPersen: Number(data.pajakPersen ?? 0),
            tanggal: tanggalSurat,
            status: data.status ?? "DRAFT",
            catatan: data.catatan?.trim() || null,
            items: {
              deleteMany: {},
            },
          },
          select: { id: true, nomorSurat: true },
        });

        for (const entry of itemsToCreate) {
          const itemCreated = await tx.penawaranItem.create({
            data: {
              penawaranId: updated.id,
              ...entry.data,
            },
            select: { id: true },
          });
          if (entry.namaAlias) {
            await tx.$executeRaw`UPDATE penawaran_item SET nama_alias = ${entry.namaAlias} WHERE id = ${itemCreated.id}`;
          }
        }

        if ((data.status ?? "DRAFT") === "DEAL") {
          await syncHargaBahanSupplierSaatDealTx(tx, updated.id);
        }

        return updated;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidateModulPenawaran();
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

export async function updatePenawaranQuickMeta(
  id: string,
  meta: {
    status: "DRAFT" | "DEAL";
    namaSales?: string;
    picCustomer?: string;
  }
): Promise<CrudResult> {
  try {
    await requireAdmin();
  } catch {
    return { error: "Akses ditolak: hanya Super Admin yang berwenang." };
  }

  if (!id || id.trim() === "") {
    return { error: "ID Surat Penawaran tidak valid." };
  }

  if (meta.status !== "DRAFT" && meta.status !== "DEAL") {
    return { error: "Status penawaran harus DRAFT atau DEAL." };
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        await tx.suratPenawaran.update({
          where: { id },
          data: {
            status: meta.status,
            namaSales: meta.namaSales?.trim() || null,
            picCustomer: meta.picCustomer?.trim() || null,
          },
        });

        if (meta.status === "DEAL") {
          await syncHargaBahanSupplierSaatDealTx(tx, id);
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (e) {
    return { error: pesanErrorPrisma(e, "memperbarui status Surat Penawaran") };
  }

  revalidateModulPenawaran();
  return { success: true };
}

// =====================================================================
//  SERVER ACTIONS CRUD: MASTER SUPPLIER (/master/supplier)
// =====================================================================

export async function saveSupplier(
  rawData: z.infer<typeof SupplierSchema>
): Promise<CrudResult> {
  try {
    await requireAdmin();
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
    await requireAdmin();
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
          },
        },
      },
    });

    if (!existing) {
      return { error: "Data supplier tidak ditemukan." };
    }

    if (
      existing._count.bahanMurni > 0 ||
      existing._count.riwayatHargaLama > 0
    ) {
      return {
        error: `Supplier "${existing.namaPt}" tidak dapat dihapus karena masih tertaut pada ${existing._count.bahanMurni} Bahan Murni dan ${existing._count.riwayatHargaLama} catatan Riwayat Harga (Price Ledger).`,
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
    await requireAdmin();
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
    await requireAdmin();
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
    await requireAdmin();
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
    await requireAdmin();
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
