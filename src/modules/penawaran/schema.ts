import { z } from "zod";
import { toMoney } from "@/lib/utils/date";

// =====================================================================
//  ZOD SCHEMA & PURE CALCULATOR: HPP & PENAWARAN KIMIA (B2B ERP Trading)
// =====================================================================

// 0. Master Supplier (Procurement / Supply Chain)
export const SupplierSchema = z.object({
  id: z.string().optional(),
  namaPt: z
    .string()
    .trim()
    .min(2, "Nama PT Supplier minimal 2 karakter")
    .max(150, "Nama PT Supplier maksimal 150 karakter"),
  pic: z.string().trim().optional(),
  kontak: z.string().trim().optional(),
  alamat: z.string().trim().optional(),
});

export type SupplierInput = z.infer<typeof SupplierSchema>;

// 1. Bahan Murni (Katalog Supplier)
export const BahanMurniSchema = z.object({
  id: z.string().optional(),
  kodeBahan: z
    .string()
    .trim()
    .min(2, "Kode bahan minimal 2 karakter")
    .max(30, "Kode bahan maksimal 30 karakter")
    .transform((s) => s.toUpperCase()),
  nama: z.string().trim().min(2, "Nama bahan murni minimal 2 karakter"),
  satuan: z.string().trim().min(1, "Satuan wajib diisi (mis. KG, Liter, Drum)"),
  hargaSupplier: z
    .number({ invalid_type_error: "Harga supplier wajib berupa angka" })
    .positive("Harga supplier harus lebih dari Rp 0"),
  supplierId: z.string().optional(),
});

// Alias untuk kompatibilitas mundur
export const BahanMentahSchema = BahanMurniSchema;

// 2. Komponen Mixing & Produk Mixing (Dapur Racikan)
export const KomponenMixingSchema = z.object({
  bahanId: z.string().trim().min(1, "Bahan murni wajib dipilih"),
  takaran: z
    .number({ invalid_type_error: "Takaran wajib berupa angka" })
    .min(0.001, "Takaran harus lebih dari 0"),
});

export const ProdukMixingSchema = z
  .object({
    id: z.string().optional(),
    kodeProduk: z
      .string()
      .trim()
      .min(2, "Kode produk minimal 2 karakter")
      .max(30, "Kode produk maksimal 30 karakter")
      .transform((s) => s.toUpperCase()),
    namaProduk: z.string().trim().min(2, "Nama produk minimal 2 karakter"),
    targetVolume: z
      .number({ invalid_type_error: "Target volume wajib berupa angka" })
      .min(0.1, "Target volume minimal 0.1 (mencegah Division by Zero)"),
    satuanTarget: z
      .string()
      .trim()
      .min(1, "Satuan target wajib diisi (mis. Liter, KG, Pail)"),
    komponen: z
      .array(KomponenMixingSchema)
      .min(1, "Produk mixing minimal memiliki 1 komponen bahan murni"),
  })
  .superRefine((data, ctx) => {
    // Guard Clause anti Division by Zero
    if (
      typeof data.targetVolume !== "number" ||
      Number.isNaN(data.targetVolume) ||
      data.targetVolume < 0.1
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Target volume wajib minimal 0.1 untuk mencegah pembagian nol.",
        path: ["targetVolume"],
      });
    }

    // Pastikan tidak ada bahan murni ganda di dalam 1 resep (sesuai @@unique([produkId, bahanId]))
    const seen = new Set<string>();
    data.komponen.forEach((k, idx) => {
      const id = k.bahanId?.trim();
      if (!id) return;
      if (seen.has(id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Bahan murni ini sudah dipilih di baris lain. Gabungkan takarannya.",
          path: ["komponen", idx, "bahanId"],
        });
      }
      seen.add(id);
    });
  });

export type BahanMurniInput = z.infer<typeof BahanMurniSchema>;
export type BahanMentahInput = BahanMurniInput;
export type ProdukMixingInput = z.infer<typeof ProdukMixingSchema>;

// 3. Item Penawaran (XOR ProdukMixing vs BahanMurni + Multi-Kemasan + CRN + Mode Nego Supplier)
export const PenawaranItemSchema = z
  .object({
    qty: z
      .number({ invalid_type_error: "Qty wajib berupa angka" })
      .min(0.1, "Minimal beli 0.1 satuan"),
    markupPersen: z.number({ invalid_type_error: "Markup wajib berupa angka" }),
    hargaNegoSatuan: z
      .number({ invalid_type_error: "Harga nego wajib berupa angka" })
      .min(0, "Harga nego tidak boleh negatif")
      .optional(),
    crnPerUnit: z
      .number({ invalid_type_error: "CRN wajib berupa angka" })
      .min(0, "CRN tidak boleh negatif"),
    kemasanDariKita: z.boolean(),
    namaKemasan: z.string().optional(),
    biayaKemasan: z
      .number({ invalid_type_error: "Harga satuan kemasan wajib berupa angka" })
      .min(0, "Harga kemasan tidak boleh negatif"),
    qtyKemasan: z
      .number({ invalid_type_error: "Qty kemasan wajib berupa angka" })
      .int("Qty kemasan harus bilangan bulat")
      .min(1, "Minimal 1 kemasan"),

    produkId: z.string().optional(),
    bahanMurniId: z.string().optional(),
    namaAlias: z.string().trim().max(150, "Nama alias maksimal 150 karakter").optional(),
  })
  .superRefine((data, ctx) => {
    const hasProduk = Boolean(data.produkId && data.produkId.trim() !== "");
    const hasBahan = Boolean(
      data.bahanMurniId && data.bahanMurniId.trim() !== ""
    );

    if (hasProduk && hasBahan) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Data tumpang tindih! Cuma boleh pilih salah satu: Produk Racikan ATAU Bahan Murni.",
        path: ["produkId"],
      });
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Data tumpang tindih! Hapus pilihan di kotak atas kalau mau milih bahan murni.",
        path: ["bahanMurniId"],
      });
    }

    if (!hasProduk && !hasBahan) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Wajib pilih barang! (Pilih produk racikan ATAU bahan murni)",
        path: ["produkId"],
      });
    }

    // Validasi Multi-Kemasan jika kemasan disediakan dari kita
    if (data.kemasanDariKita) {
      if (!data.namaKemasan || data.namaKemasan.trim() === "") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Nama kemasan wajib diisi (cth: Drum 100L, Jerigen 20L)",
          path: ["namaKemasan"],
        });
      }
      if (
        typeof data.biayaKemasan !== "number" ||
        Number.isNaN(data.biayaKemasan) ||
        data.biayaKemasan <= 0
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Harga satuan kemasan wajib lebih dari Rp 0",
          path: ["biayaKemasan"],
        });
      }
      if (
        typeof data.qtyKemasan !== "number" ||
        Number.isNaN(data.qtyKemasan) ||
        data.qtyKemasan < 1
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Qty kemasan wajib minimal 1",
          path: ["qtyKemasan"],
        });
      }
    }
  });

// 4. Surat Penawaran (Header + Sales & PIC + Status + Items)
export const SuratPenawaranSchema = z
  .object({
    id: z.string().optional(),
    cabangHargaId: z.string().optional(),
    sumberPerusahaan: z.enum(["CUSTOMER", "SUPPLIER"]).optional(),
    namaCustomer: z.string().trim().min(2, "Nama perusahaan wajib dipilih"),
    namaSales: z.string().optional(),
    picCustomer: z.string().optional(),
    pajakPersen: z
      .number({ invalid_type_error: "Pajak wajib berupa angka" })
      .min(0, "Pajak tidak boleh negatif")
      .max(100, "Pajak maksimal 100%"),
    tanggal: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
      .optional(),
    status: z.enum(["DRAFT", "DEAL", "BATAL"]),
    catatan: z.string().optional(),
    lemparKeSales: z
      .object({
        salesId: z.string().trim().min(1, "Akun Sales wajib dipilih"),
        tanggalJadwal: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal jadwal sales wajib diisi"),
        catatanJadwal: z.string().trim().max(1000).optional(),
      })
      .optional(),
    items: z
      .array(PenawaranItemSchema)
      .min(1, "Surat penawaran wajib memiliki minimal 1 item barang"),
  })
  .superRefine((data, ctx) => {
    const isSupplier = data.sumberPerusahaan === "SUPPLIER";
    data.items.forEach((it, idx) => {
      if (isSupplier) {
        if (!it.bahanMurniId || it.bahanMurniId.trim() === "") {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Penawaran ke Supplier wajib memilih Bahan Murni.",
            path: ["items", idx, "bahanMurniId"],
          });
        }
        if (
          typeof it.hargaNegoSatuan !== "number" ||
          Number.isNaN(it.hargaNegoSatuan) ||
          it.hargaNegoSatuan <= 0
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Harga nego per satuan wajib lebih dari Rp 0.",
            path: ["items", idx, "hargaNegoSatuan"],
          });
        }
      } else {
        if (typeof it.markupPersen === "number" && it.markupPersen < 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Markup gak boleh minus, minimal 0",
            path: ["items", idx, "markupPersen"],
          });
        }
      }
    });
  });

export type SuratPenawaranInput = z.infer<typeof SuratPenawaranSchema>;
export type PenawaranItemInput = z.infer<typeof PenawaranItemSchema>;

// =====================================================================
//  PURE HELPER KALKULASI HPP & HARGA JUAL (Dipakai Server & Client UI)
// =====================================================================

/**
 * Menghitung HPP per satuan target dari komposisi resep ProdukMixing.
 * Total biaya seluruh bahan murni dalam resep dibagi targetVolume.
 */
export function hitungHppProdukMixing(
  targetVolume: number,
  komponen: { takaran: number; hargaSupplier: number }[]
): number {
  const totalBiayaBatch = komponen.reduce(
    (sum, k) => sum + Number(k.takaran) * Number(k.hargaSupplier),
    0
  );
  const volume = Number(targetVolume) > 0 ? Number(targetVolume) : 1;
  return toMoney(totalBiayaBatch / volume);
}

/**
 * Menghitung harga jual final per baris item penawaran (sebelum pajak surat).
 * Rumus Multi-Kemasan + CRN (Uang Titipan / Cashback Rahasia):
 *   hargaSatuanSetelahMarkup = hppSnapshot * (1 + markupPersen / 100)
 *   totalBiayaKemasan        = kemasanDariKita ? (biayaKemasan * qtyKemasan) : 0
 *   totalCrn                 = crnPerUnit * qty
 *   hargaJualFinal           = (hargaSatuanSetelahMarkup * qty) + totalBiayaKemasan + totalCrn
 */
export function hitungHargaJualItem(args: {
  hppSnapshot: number;
  qty: number;
  markupPersen: number;
  ongkirPerSatuan?: number;
  crnPerUnit?: number;
  kemasanDariKita: boolean;
  biayaKemasan: number;
  qtyKemasan: number;
}): {
  hppSnapshot: number;
  ongkirPerSatuanEfektif: number;
  totalOngkir: number;
  hargaSatuanSetelahMarkup: number;
  crnPerUnitEfektif: number;
  totalCrn: number;
  biayaKemasanSatuan: number;
  qtyKemasanEfektif: number;
  totalBiayaKemasan: number;
  hargaJualFinal: number;
  hargaSatuanMelebur: number;
} {
  const hppSnapshot = toMoney(Math.max(0, Number(args.hppSnapshot) || 0));
  const qty = Math.max(0, Number(args.qty) || 0);
  const markup = Math.max(0, Number(args.markupPersen) || 0);
  const ongkirPerSatuanEfektif = toMoney(
    Math.max(0, Number(args.ongkirPerSatuan) || 0)
  );
  const crnPerUnitEfektif = toMoney(Math.max(0, Number(args.crnPerUnit) || 0));

  const hargaSatuanSetelahMarkup = toMoney(
    hppSnapshot * (1 + markup / 100) + ongkirPerSatuanEfektif
  );
  const totalOngkir = toMoney(ongkirPerSatuanEfektif * qty);
  const totalCrn = toMoney(crnPerUnitEfektif * qty);

  const biayaKemasanSatuan = args.kemasanDariKita
    ? toMoney(Math.max(0, Number(args.biayaKemasan) || 0))
    : 0;
  const qtyKemasanEfektif = args.kemasanDariKita
    ? Math.max(1, Math.trunc(Number(args.qtyKemasan) || 1))
    : 1;
  const totalBiayaKemasan = args.kemasanDariKita
    ? toMoney(biayaKemasanSatuan * qtyKemasanEfektif)
    : 0;

  const hargaJualFinal = toMoney(
    hargaSatuanSetelahMarkup * qty + totalBiayaKemasan + totalCrn
  );
  const hargaSatuanMelebur = qty > 0 ? toMoney(hargaJualFinal / qty) : 0;

  return {
    hppSnapshot,
    ongkirPerSatuanEfektif,
    totalOngkir,
    hargaSatuanSetelahMarkup,
    crnPerUnitEfektif,
    totalCrn,
    biayaKemasanSatuan,
    qtyKemasanEfektif,
    totalBiayaKemasan,
    hargaJualFinal,
    hargaSatuanMelebur,
  };
}
