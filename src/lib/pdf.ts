import fs from "node:fs";
import path from "node:path";
import puppeteer, { type Browser } from "puppeteer";
import { requireAdmin, type ActiveAdminContext } from "@/lib/auth-guard";
import type { PermissionKey } from "@/lib/permissions";

export function escapeHtml(s: string | null | undefined): string {
  return (s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

let cachedLogoDataUri: string | null = null;

export function getLogoDataUri(): string {
  if (cachedLogoDataUri !== null) return cachedLogoDataUri;
  try {
    const logoPath = path.join(process.cwd(), "public", "logo.png");
    const buf = fs.readFileSync(logoPath);
    cachedLogoDataUri = `data:image/png;base64,${buf.toString("base64")}`;
    return cachedLogoDataUri;
  } catch {
    return "";
  }
}

const ARGS_CHROMIUM = [
  "--no-sandbox",
  "--disable-setuid-sandbox",
  "--disable-dev-shm-usage",
  "--disable-gpu",
  "--no-zygote",
  "--disable-extensions",
  "--disable-background-networking",
  "--font-render-hinting=none",
  "--js-flags=--max-old-space-size=256", 
];

const IDLE_MS = 5 * 60_000; 
const MAKS_RENDER = 50;     
const MAKS_ANTRE = 6;       
const BATAS_CLOSE_MS = 5_000;

type StatePdf = {
  browserPromise: Promise<Browser> | null;
  idleTimer: NodeJS.Timeout | null;
  jumlahRender: number;
  antre: number;
  rantai: Promise<unknown>;
};

const g = globalThis as unknown as { __pdfState?: StatePdf };
const S: StatePdf = (g.__pdfState ??= {
  browserPromise: null,
  idleTimer: null,
  jumlahRender: 0,
  antre: 0,
  rantai: Promise.resolve(),
});

const jeda = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function ambilBrowser(): Promise<Browser> {
  if (S.browserPromise) {
    const b = await S.browserPromise.catch(() => null);
    if (b?.connected) return b;
    S.browserPromise = null; 
  }

  S.browserPromise = puppeteer
    .launch({
      headless: true,
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
      args: ARGS_CHROMIUM,
      protocolTimeout: 120_000,
    })
    .then((b) => {
      S.jumlahRender = 0;
      b.on("disconnected", () => { S.browserPromise = null; });
      return b;
    })
    .catch((e) => {
      S.browserPromise = null;
      throw e;
    });

  return S.browserPromise;
}

async function tutupBrowser(): Promise<void> {
  const p = S.browserPromise;
  S.browserPromise = null;
  if (!p) return;

  let browser: Browser;
  try {
    browser = await p;
  } catch {
    return; 
  }

  const proc = browser.process();
  const penutupan = browser.close();
  penutupan.catch(() => {}); 

  try {
    await Promise.race([
      penutupan,
      jeda(BATAS_CLOSE_MS).then(() => {
        throw new Error(`browser.close() melebihi ${BATAS_CLOSE_MS}ms`);
      }),
    ]);
  } catch (e) {
    console.error("[pdf] penutupan bermasalah — kill paksa:", e);
    if (proc && proc.exitCode === null && !proc.killed) {
      try { proc.kill("SIGKILL"); } catch { }
    }
  }
}

function jadwalkanIdle() {
  if (S.idleTimer) clearTimeout(S.idleTimer);
  S.idleTimer = setTimeout(() => {
    if (S.antre === 0) void tutupBrowser();
  }, IDLE_MS);
  S.idleTimer.unref?.(); 
}

async function render(html: string, landscape: boolean): Promise<Uint8Array> {
  const browser = await ambilBrowser();
  let page = null;
  try {
    page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load", timeout: 45_000 });
    return await page.pdf({
      format: "A4",
      landscape,
      printBackground: true,
      margin: { top: "10mm", bottom: "12mm", left: "10mm", right: "10mm" },
    });
  } finally {
    if (page) await page.close().catch(() => {});
    if (++S.jumlahRender >= MAKS_RENDER) await tutupBrowser();
  }
}

export async function htmlToPdf(
  html: string,
  opts: { landscape?: boolean } = {}
): Promise<Uint8Array> {
  if (S.antre >= MAKS_ANTRE) {
    throw new Error("Antrean cetak penuh — tunggu beberapa detik lalu coba lagi.");
  }

  S.antre++;
  const giliran = S.rantai.then(() => render(html, opts.landscape ?? false));
  S.rantai = giliran.catch(() => {}); 

  try {
    return await giliran;
  } finally {
    S.antre--;
    jadwalkanIdle();
  }
}

export type PdfRenderResult =
  | string
  | { html: string; filename?: string }
  | Response;

export function slugifyFilenamePart(raw: string | null | undefined): string {
  return (raw ?? "")
    .trim()
    .replace(/[\/\\:*?"<>|]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/[^A-Za-z0-9._()-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function buildFilterPdfFilename(
  prefix: string,
  filterParts: Array<string | null | undefined>,
  periode?: { dari?: string | null; sampai?: string | null }
): string {
  const cleanFilters = filterParts
    .map((p) => slugifyFilenamePart(p))
    .filter(Boolean);

  const chunks: string[] = [slugifyFilenamePart(prefix) || "Laporan"];
  if (cleanFilters.length > 0) {
    chunks.push(cleanFilters.join("_"));
  }

  const dari = slugifyFilenamePart(periode?.dari);
  const sampai = slugifyFilenamePart(periode?.sampai);
  if (dari && sampai) {
    chunks.push(dari === sampai ? dari : `${dari}_sd_${sampai}`);
  } else if (dari) {
    chunks.push(`dari_${dari}`);
  } else if (sampai) {
    chunks.push(`sd_${sampai}`);
  }

  return `${chunks.join("_")}.pdf`;
}

function normalizePdfFilename(name: string): string {
  const trimmed = name.trim().replace(/[\/\\:*?"<>|\r\n]+/g, "-");
  const base = trimmed.toLowerCase().endsWith(".pdf")
    ? trimmed.slice(0, -4)
    : trimmed;
  const safeBase =
    base.replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") ||
    "dokumen";
  return `${safeBase}.pdf`;
}

export async function servePdfResponse(opts: {
  filename: string;
  landscape?: boolean;
  permission?: PermissionKey;
  superAdminOnly?: boolean;
  renderHtml: (
    ctx: ActiveAdminContext
  ) => Promise<PdfRenderResult> | PdfRenderResult;
}): Promise<Response> {
  let ctx: ActiveAdminContext;
  try {
    const authRes = await requireAdmin(opts.permission);
    ctx = authRes.ctx;
  } catch {
    return new Response("Tidak berwenang.", { status: 401 });
  }

  if (opts.superAdminOnly && !ctx.isSuperAdmin) {
    return new Response("Tidak berwenang.", { status: 403 });
  }

  try {
    const rendered = await opts.renderHtml(ctx);
    if (rendered instanceof Response) return rendered;

    const rawHtml = typeof rendered === "string" ? rendered : rendered.html;
    const chosenName =
      typeof rendered === "object" && rendered.filename
        ? rendered.filename
        : opts.filename;
    const finalFilename = normalizePdfFilename(chosenName);
    const titleWithoutExt = finalFilename.replace(/\.pdf$/i, "");

    // Sinkronkan <title> dokumen HTML dengan nama file dinamis agar judul tab browser
    // dan default Save As di PDF viewer sama-sama mengikuti nama hasil filter.
    const htmlWithTitle = /<title>[\s\S]*?<\/title>/i.test(rawHtml)
      ? rawHtml.replace(
          /<title>[\s\S]*?<\/title>/i,
          `<title>${escapeHtml(titleWithoutExt)}</title>`
        )
      : rawHtml;

    const pdf = await htmlToPdf(htmlWithTitle, { landscape: opts.landscape });
    return new Response(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${finalFilename}"; filename*=UTF-8''${encodeURIComponent(
          finalFilename
        )}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error(`[pdf] Gagal merender ${opts.filename}:`, e);
    return new Response("Gagal merender PDF.", { status: 500 });
  }
}

export async function serveHtmlPreviewResponse(
  renderHtml: (ctx: ActiveAdminContext) => Promise<string | Response> | string | Response,
  permission?: PermissionKey
): Promise<Response> {
  let ctx: ActiveAdminContext;
  try {
    const authRes = await requireAdmin(permission);
    ctx = authRes.ctx;
  } catch {
    return new Response("Tidak berwenang.", { status: 401 });
  }

  const htmlOrRes = await renderHtml(ctx);
  if (htmlOrRes instanceof Response) return htmlOrRes;

  return new Response(htmlOrRes, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}