"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Download,
  Loader2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  AlertCircle,
} from "lucide-react";

const A4_WIDTH_PX = 794;
const A4_MIN_HEIGHT_PX = 1123;

/**
 * Viewer Dokumen SPH In-App khusus PWA Mobile Sales:
 * - Menampilkan layout resmi SPH 100% identik dengan PDF di dalam aplikasi PWA.
 * - Menggunakan `history.pushState` + `popstate` sehingga tombol Back HP Android/iOS
 *   HANYA menutup preview ini dan TIDAK keluar dari aplikasi PWA.
 * - Tombol "Unduh PDF" mengambil file PDF lewat Blob sehingga tidak membuka tab/viewer
 *   eksternal yang memutus navigasi PWA.
 */
export function SalesSphPreviewModal({
  open,
  penawaranId,
  nomorPenawaran,
  onClose,
}: {
  open: boolean;
  penawaranId: string | null;
  nomorPenawaran?: string | null;
  onClose: () => void;
}) {
  const [html, setHtml] = useState<string | null>(null);
  const [filename, setFilename] = useState<string>("Surat-Penawaran.pdf");
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [docHeight, setDocHeight] = useState(A4_MIN_HEIGHT_PX);
  const [fitScale, setFitScale] = useState(0.45);
  const [zoomMult, setZoomMult] = useState(1);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const pushedHistoryRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Hitung skala otomatis agar lebar A4 pas penuh di layar HP
  const recalcFitScale = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const avail = Math.max(280, el.clientWidth - 20);
    setFitScale(Math.min(1, avail / A4_WIDTH_PX));
  }, []);

  useEffect(() => {
    if (!open) return;
    recalcFitScale();
    window.addEventListener("resize", recalcFitScale);
    return () => window.removeEventListener("resize", recalcFitScale);
  }, [open, recalcFitScale]);

  // Kunci tombol Back HP agar menutup modal (tidak keluar dari PWA)
  useEffect(() => {
    if (!open) return;

    window.history.pushState({ salesSphPreview: true }, "");
    pushedHistoryRef.current = true;

    const handlePopState = () => {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        onCloseRef.current();
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [open]);

  const handleBackClick = useCallback(() => {
    if (pushedHistoryRef.current) {
      pushedHistoryRef.current = false;
      window.history.back();
      onClose();
    } else {
      onClose();
    }
  }, [onClose]);

  const loadHtml = useCallback(async () => {
    if (!penawaranId) return;
    setLoading(true);
    setError(null);
    setDocHeight(A4_MIN_HEIGHT_PX);
    setZoomMult(1);
    try {
      const res = await fetch(
        `/api/penawaran/${encodeURIComponent(penawaranId)}/pdf?format=html`,
        { credentials: "include", cache: "no-store" }
      );
      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        throw new Error(msg || "Gagal memuat dokumen Surat Penawaran.");
      }
      const headerName = res.headers.get("X-Sph-Filename");
      if (headerName) {
        setFilename(decodeURIComponent(headerName));
      } else if (nomorPenawaran) {
        setFilename(`${nomorPenawaran.replaceAll("/", "-")}.pdf`);
      }
      const text = await res.text();
      setHtml(text);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Gagal memuat preview dokumen SPH."
      );
    } finally {
      setLoading(false);
    }
  }, [penawaranId, nomorPenawaran]);

  useEffect(() => {
    if (open && penawaranId) {
      void loadHtml();
    } else if (!open) {
      setHtml(null);
      setError(null);
    }
  }, [open, penawaranId, loadHtml]);

  const handleDownloadPdf = async () => {
    if (!penawaranId || downloading) return;
    setDownloading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/penawaran/${encodeURIComponent(penawaranId)}/pdf?download=1`,
        { credentials: "include", cache: "no-store" }
      );
      if (!res.ok) {
        throw new Error("Gagal mengunduh file PDF.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengunduh PDF.");
    } finally {
      setDownloading(false);
    }
  };

  if (!open || !penawaranId) return null;

  const scale = Math.max(0.3, Math.min(2, fitScale * zoomMult));

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-200">
      {/* Sticky Top Header (tetap di dalam PWA) */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-300 bg-slate-900 px-3 py-2.5 text-white shadow-sm">
        <button
          type="button"
          onClick={handleBackClick}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-bold text-white active:scale-95"
        >
          <ArrowLeft size={15} /> Kembali
        </button>

        <div className="min-w-0 flex-1 text-center">
          <div className="truncate font-mono text-xs font-bold text-white">
            {nomorPenawaran || "Surat Penawaran"}
          </div>
          <div className="text-[10px] text-slate-300">
            Preview Dokumen SPH ({Math.round(scale * 100)}%)
          </div>
        </div>

        <button
          type="button"
          disabled={downloading}
          onClick={handleDownloadPdf}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white active:scale-95 disabled:opacity-60"
        >
          {downloading ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Download size={14} />
          )}
          <span>{downloading ? "Unduh..." : "Unduh PDF"}</span>
        </button>
      </div>

      {/* Toolbar Zoom Ringkas */}
      <div className="flex shrink-0 items-center justify-center gap-2 border-b border-slate-300 bg-white px-3 py-1.5">
        <button
          type="button"
          onClick={() => setZoomMult((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 active:bg-slate-100"
        >
          <ZoomOut size={13} /> Perkecil
        </button>
        <button
          type="button"
          onClick={() => setZoomMult(1)}
          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 active:bg-slate-100"
        >
          Pas Layar
        </button>
        <button
          type="button"
          onClick={() => setZoomMult((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 active:bg-slate-100"
        >
          <ZoomIn size={13} /> Perbesar
        </button>
      </div>

      {/* Area Dokumen Scrollable */}
      <div
        ref={viewportRef}
        className="flex-1 overflow-auto p-2.5"
      >
        {loading ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-600">
            <Loader2 size={28} className="animate-spin text-emerald-700" />
            <div className="text-xs font-semibold">
              Memuat dokumen Surat Penawaran...
            </div>
          </div>
        ) : error ? (
          <div className="mx-auto mt-10 max-w-sm rounded-2xl border border-red-200 bg-white p-5 text-center shadow-sm">
            <AlertCircle size={28} className="mx-auto text-red-600" />
            <div className="mt-2 text-sm font-bold text-slate-900">
              Dokumen Gagal Dimuat
            </div>
            <p className="mt-1 text-xs text-slate-600">{error}</p>
            <button
              type="button"
              onClick={() => void loadHtml()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
            >
              <RotateCcw size={13} /> Coba Lagi
            </button>
          </div>
        ) : html ? (
          <div
            className="mx-auto overflow-hidden rounded-lg bg-white shadow-md"
            style={{
              width: `${Math.round(A4_WIDTH_PX * scale)}px`,
              height: `${Math.round(docHeight * scale)}px`,
            }}
          >
            <iframe
              ref={iframeRef}
              title={nomorPenawaran || "Preview SPH"}
              srcDoc={html}
              onLoad={() => {
                try {
                  const body = iframeRef.current?.contentDocument?.body;
                  if (body) {
                    const h = Math.max(A4_MIN_HEIGHT_PX, body.scrollHeight + 24);
                    setDocHeight(h);
                  }
                } catch {
                  // abaikan bila pengukuran tinggi tidak tersedia
                }
              }}
              style={{
                width: `${A4_WIDTH_PX}px`,
                height: `${docHeight}px`,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
                border: "none",
                background: "#ffffff",
              }}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
