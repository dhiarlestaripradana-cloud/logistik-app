"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { uploadFotoKunjunganSales } from "../actions";

async function compressAndWatermarkImage(
  file: File,
  watermarkLines: string[]
): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const maxWidth = 1200;
  const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak didukung di perangkat ini.");

  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  // Stempel watermark gelap di bagian bawah foto (hanya jika watermarkLines diisi)
  if (watermarkLines.length > 0) {
    const fontSize = Math.max(13, Math.round(w * 0.022));
    const lineH = Math.round(fontSize * 1.4);
    const pad = Math.round(fontSize * 0.8);
    const boxH = watermarkLines.length * lineH + pad * 2;

    ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
    ctx.fillRect(0, h - boxH, w, boxH);

    ctx.fillStyle = "#ffffff";
    ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
    watermarkLines.forEach((line, idx) => {
      ctx.fillText(line, pad, h - boxH + pad + fontSize + idx * lineH);
    });
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.82)
  );
  if (!blob) throw new Error("Gagal memproses gambar.");

  return new File([blob], `sales-${Date.now()}.jpg`, { type: "image/jpeg" });
}

export function SalesCameraPhoto({
  label,
  jenis,
  value,
  onChange,
  salesNama,
  customerNama,
  coords,
  requireFresh = true,
  allowGallery = false,
}: {
  label: string;
  jenis: "lokasi" | "trial" | "penawaran" | "batal";
  value: string;
  onChange: (uploadUrl: string) => void;
  salesNama: string;
  customerNama: string;
  coords: { lat: number; lng: number } | null;
  requireFresh?: boolean;
  allowGallery?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (localPreview) URL.revokeObjectURL(localPreview);
    };
  }, [localPreview]);

  const previewSrc =
    localPreview ??
    (value ? `/api/bukti/${value.replace(/^\/uploads\//, "")}` : null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError(null);

    // Pengecekan foto realtime (tolak foto lama dari galeri > 10 menit, kecuali mode bukti galeri/screenshot)
    if (!allowGallery && requireFresh && file.lastModified) {
      const ageMs = Date.now() - file.lastModified;
      if (ageMs > 10 * 60 * 1000) {
        setError(
          "Foto terdeteksi bukan foto baru dari kamera. Mohon ambil foto langsung (realtime) di lokasi."
        );
        return;
      }
    }

    setLoading(true);
    try {
      const watermarkLines = allowGallery
        ? []
        : (() => {
            const nowLabel = new Intl.DateTimeFormat("id-ID", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "Asia/Jakarta",
            }).format(new Date());

            const gpsLabel = coords
              ? `GPS: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`
              : "GPS: Mengambil koordinat...";

            return [
              `PT DHIAR LESTARI PRADANA · ${label.toUpperCase()}`,
              `${salesNama} · ${customerNama}`,
              `${nowLabel} WIB · ${gpsLabel}`,
            ];
          })();

      const stampedFile = await compressAndWatermarkImage(file, watermarkLines);

      const fd = new FormData();
      fd.append("file", stampedFile);
      fd.append("jenis", jenis);

      const res = await uploadFotoKunjunganSales(fd);
      if (!res.success) {
        setError(res.error ?? "Gagal mengunggah foto.");
        return;
      }
      const nextPreview = URL.createObjectURL(stampedFile);
      setLocalPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextPreview;
      });
      onChange(res.url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memproses foto dari kamera."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="text-xs font-semibold text-slate-700">{label} *</div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        {...(allowGallery ? {} : { capture: "environment" as const })}
        onChange={handleFile}
        className="hidden"
      />

      {previewSrc ? (
        <div className="overflow-hidden rounded-xl border border-emerald-200 bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewSrc}
            alt={label}
            className="h-48 w-full object-cover"
          />
          <div className="flex items-center justify-between bg-emerald-50 px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
              <CheckCircle2 size={14} />{" "}
              {allowGallery
                ? "Foto bukti terunggah"
                : "Foto terunggah (berstempel waktu & GPS)"}
            </span>
            <button
              type="button"
              disabled={loading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1 font-semibold text-slate-700 underline"
            >
              <RefreshCw size={12} /> {allowGallery ? "Ganti Foto" : "Ambil Ulang"}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={loading}
          onClick={() => inputRef.current?.click()}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition active:scale-[0.99] hover:border-emerald-500 hover:text-emerald-700 disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              Memproses &amp; Mengunggah Foto...
            </>
          ) : (
            <>
              <Camera size={18} />
              {allowGallery ? `Upload Foto / Screenshot — ${label}` : `Buka Kamera — ${label}`}
            </>
          )}
        </button>
      )}

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
