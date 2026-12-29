import type { Worker } from "tesseract.js";
import type { Language, OcrProgress, OcrResult } from "./types";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export const ALLOWED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/bmp",
] as const;

export const MIN_OCR_CONFIDENCE = 45;

export const DEFAULT_OCR_LANGUAGE_SPEC = "eng+hin+ori";

const ALLOWED_IMAGE_EXTENSIONS = [
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".bmp",
] as const;

const MAX_OCR_DIMENSION = 2200;
const MIN_OCR_UPSCALE_THRESHOLD = 900;
const MAX_UPSCALE_FACTOR = 2;
const DARK_BG_LUMINANCE_THRESHOLD = 120;
const QUIET_ZONE_PX = 16;
const MAX_CONTRAST_GAIN = 2.5;
const MIN_CONTRAST_SPAN = 10;

export function validateImageFile(file: {
  type: string;
  size: number;
  name?: string;
}): { ok: true } | { ok: false; reason: "invalid_file" | "too_large" } {
  const mime = file.type.trim().toLowerCase();

  if (mime.length > 0) {
    const isAllowedMime = (ALLOWED_IMAGE_TYPES as readonly string[]).includes(
      mime,
    );
    if (!isAllowedMime) {
      return { ok: false, reason: "invalid_file" };
    }
  } else {
    const lowerName = (file.name ?? "").trim().toLowerCase();
    const hasAllowedExt = ALLOWED_IMAGE_EXTENSIONS.some((ext) =>
      lowerName.endsWith(ext),
    );
    if (!hasAllowedExt) {
      return { ok: false, reason: "invalid_file" };
    }
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, reason: "invalid_file" };
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, reason: "too_large" };
  }

  return { ok: true };
}

export function getOcrLanguageSpec(mode: Language | "auto" = "auto"): string {
  switch (mode) {
    case "en":
      return "eng";
    case "hi":
      return "hin+eng";
    case "or":
      return "ori+eng";
    case "auto":
    default:
      return DEFAULT_OCR_LANGUAGE_SPEC;
  }
}

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

async function decodeImage(blob: Blob): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(blob);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => {
        bitmap.close();
      },
    };
  }

  if (typeof Image === "undefined" || typeof URL === "undefined") {
    throw new Error("Image decoding is unavailable in this environment");
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Failed to decode image"));
      element.src = objectUrl;
    });

    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      cleanup: () => {
        URL.revokeObjectURL(objectUrl);
      },
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

function findPercentile(
  histogram: Uint32Array,
  totalPixels: number,
  fraction: number,
): number {
  const target = totalPixels * fraction;
  let cumulative = 0;
  for (let i = 0; i < 256; i += 1) {
    cumulative += histogram[i];
    if (cumulative >= target) {
      return i;
    }
  }
  return 255;
}

async function preprocessImageForOcr(blob: Blob): Promise<Blob> {
  if (typeof document === "undefined") {
    return blob;
  }

  let decoded: DecodedImage | null = null;
  try {
    decoded = await decodeImage(blob);
    const { width, height, source } = decoded;
    if (width <= 0 || height <= 0) {
      return blob;
    }

    const maxDim = Math.max(width, height);
    let scale = 1;
    if (maxDim > MAX_OCR_DIMENSION) {
      scale = MAX_OCR_DIMENSION / maxDim;
    } else if (maxDim < MIN_OCR_UPSCALE_THRESHOLD) {
      const desired = MIN_OCR_UPSCALE_THRESHOLD / maxDim;
      scale = Math.min(desired, MAX_UPSCALE_FACTOR, MAX_OCR_DIMENSION / maxDim);
    }

    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = targetW + QUIET_ZONE_PX * 2;
    canvas.height = targetH + QUIET_ZONE_PX * 2;

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      return blob;
    }

    // White quiet-zone border improves Tesseract page segmentation near edges.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, QUIET_ZONE_PX, QUIET_ZONE_PX, targetW, targetH);

    // Inspect inner region only so the quiet-zone border does not bias luminance.
    const imageData = ctx.getImageData(
      QUIET_ZONE_PX,
      QUIET_ZONE_PX,
      targetW,
      targetH,
    );
    const pixels = imageData.data;
    const pixelCount = targetW * targetH;
    const luminance = new Float32Array(pixelCount);
    const histogram = new Uint32Array(256);

    let sumLuminance = 0;
    for (let i = 0, p = 0; i < pixelCount; i += 1, p += 4) {
      const lum = 0.299 * pixels[p] + 0.587 * pixels[p + 1] + 0.114 * pixels[p + 2];
      luminance[i] = lum;
      sumLuminance += lum;
      const bin = Math.max(0, Math.min(255, Math.round(lum)));
      histogram[bin] += 1;
    }

    const meanLuminance = sumLuminance / pixelCount;
    const shouldInvert = meanLuminance < DARK_BG_LUMINANCE_THRESHOLD;

    const pLow = findPercentile(histogram, pixelCount, 0.01);
    const pHigh = findPercentile(histogram, pixelCount, 0.99);
    const low = shouldInvert ? 255 - pHigh : pLow;
    const high = shouldInvert ? 255 - pLow : pHigh;
    const span = high - low;
    const shouldStretch = span > MIN_CONTRAST_SPAN;
    const gain = shouldStretch ? Math.min(255 / span, MAX_CONTRAST_GAIN) : 1;

    // Gentle grayscale contrast stretch without hard binarization so Hindi/Odia
    // matras and thin URL punctuation stay intact.
    for (let i = 0, p = 0; i < pixelCount; i += 1, p += 4) {
      const base = shouldInvert ? 255 - luminance[i] : luminance[i];
      const stretched = shouldStretch ? (base - low) * gain : base;
      const value = Math.max(0, Math.min(255, Math.round(stretched)));
      pixels[p] = value;
      pixels[p + 1] = value;
      pixels[p + 2] = value;
      pixels[p + 3] = 255;
    }

    ctx.putImageData(imageData, QUIET_ZONE_PX, QUIET_ZONE_PX);

    const processedBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((out) => resolve(out), "image/png");
    });

    return processedBlob ?? blob;
  } catch {
    return blob;
  } finally {
    decoded?.cleanup();
  }
}

async function safeTerminate(worker: Worker | null): Promise<void> {
  if (!worker) {
    return;
  }
  try {
    await worker.terminate();
  } catch {
    // Ignore errors during forced termination.
  }
}

function getElapsedMs(startTime: number): number {
  return Math.max(0, Math.round(performance.now() - startTime));
}

export async function extractTextFromImage(
  blob: Blob,
  options: {
    language?: Language | "auto";
    signal?: AbortSignal;
    onProgress?: (p: OcrProgress) => void;
  } = {},
): Promise<OcrResult> {
  if (options.signal?.aborted) {
    return { ok: false, reason: "cancelled", elapsedMs: 0 };
  }

  const startTime = performance.now();
  const fileName =
    "name" in blob && typeof blob.name === "string" ? blob.name : undefined;
  const validation = validateImageFile({
    type: blob.type,
    size: blob.size,
    name: fileName,
  });

  if (!validation.ok) {
    return {
      ok: false,
      reason: validation.reason,
      elapsedMs: getElapsedMs(startTime),
    };
  }

  if (typeof window === "undefined" || !window.location?.origin) {
    return { ok: false, reason: "failed", elapsedMs: getElapsedMs(startTime) };
  }

  const origin = window.location.origin;
  const langSpec = getOcrLanguageSpec(options.language ?? "auto");

  let worker: Worker | null = null;
  let cancelled = false;
  let settled = false;
  let rejectAbort: ((reason: Error) => void) | null = null;
  let rejectWorkerError: ((reason: Error) => void) | null = null;

  const abortPromise = new Promise<never>((_resolve, reject) => {
    rejectAbort = reject;
  });
  const workerErrorPromise = new Promise<never>((_resolve, reject) => {
    rejectWorkerError = reject;
  });
  // Prevent unhandled rejection warnings when neither race branch wins.
  abortPromise.catch(() => {});
  workerErrorPromise.catch(() => {});

  const onAbort = () => {
    cancelled = true;
    void safeTerminate(worker);
    rejectAbort?.(new Error("OCR cancelled"));
  };

  options.signal?.addEventListener("abort", onAbort, { once: true });

  try {
    const processedBlob = await preprocessImageForOcr(blob);
    if (cancelled || options.signal?.aborted) {
      return {
        ok: false,
        reason: "cancelled",
        elapsedMs: getElapsedMs(startTime),
      };
    }

    const tesseract = await import("tesseract.js");
    if (cancelled || options.signal?.aborted) {
      return {
        ok: false,
        reason: "cancelled",
        elapsedMs: getElapsedMs(startTime),
      };
    }

    const createWorkerPromise = tesseract.createWorker(
      langSpec,
      tesseract.OEM.LSTM_ONLY,
      {
        workerPath: `${origin}/ocr/worker.min.js`,
        corePath: `${origin}/ocr/core`,
        langPath: `${origin}/ocr/lang`,
        gzip: true,
        workerBlobURL: false,
        logger: (message) => {
          if (cancelled || options.signal?.aborted) {
            return;
          }
          options.onProgress?.({
            status: message.status,
            progress: message.progress,
          });
        },
        errorHandler: (err: unknown) => {
          if (cancelled || options.signal?.aborted) {
            return;
          }
          const detail = err instanceof Error ? err : new Error(String(err));
          rejectWorkerError?.(detail);
        },
      },
    );

    // Ensure a late-resolving worker is still terminated if abort/error won the race.
    createWorkerPromise.then(
      (created) => {
        if (settled || cancelled || options.signal?.aborted) {
          void safeTerminate(created);
        }
      },
      () => {},
    );

    worker = await Promise.race([
      createWorkerPromise,
      abortPromise,
      workerErrorPromise,
    ]);

    if (cancelled || options.signal?.aborted) {
      return {
        ok: false,
        reason: "cancelled",
        elapsedMs: getElapsedMs(startTime),
      };
    }

    const recognizeResult = await Promise.race([
      worker.recognize(processedBlob),
      abortPromise,
      workerErrorPromise,
    ]);

    if (cancelled || options.signal?.aborted) {
      return {
        ok: false,
        reason: "cancelled",
        elapsedMs: getElapsedMs(startTime),
      };
    }

    // Preserve exact OCR characters (URLs, letters, digits, UPI IDs).
    // Only trim leading/trailing whitespace.
    const trimmed = recognizeResult.data.text.trim();
    const rawConfidence = recognizeResult.data.confidence;
    const confidence = Number.isFinite(rawConfidence) ? rawConfidence : 0;
    const elapsedMs = getElapsedMs(startTime);

    if (!trimmed) {
      return { ok: false, reason: "empty", confidence, elapsedMs };
    }

    if (confidence < MIN_OCR_CONFIDENCE) {
      return { ok: false, reason: "low_confidence", confidence, elapsedMs };
    }

    return {
      ok: true,
      text: trimmed,
      confidence,
      elapsedMs,
      language: langSpec,
    };
  } catch {
    if (cancelled || options.signal?.aborted) {
      return {
        ok: false,
        reason: "cancelled",
        elapsedMs: getElapsedMs(startTime),
      };
    }
    return {
      ok: false,
      reason: "failed",
      elapsedMs: getElapsedMs(startTime),
    };
  } finally {
    settled = true;
    options.signal?.removeEventListener("abort", onAbort);
    const activeWorker = worker;
    worker = null;
    await safeTerminate(activeWorker);
  }
}
