import jsQR from "jsqr";

const MAX_DECODE_DIM = 1400;

function decodeCanvasImageData(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  sourceWidth: number,
  sourceHeight: number,
  draw: (w: number, h: number) => void,
): string | null {
  const scale = Math.min(1, MAX_DECODE_DIM / Math.max(sourceWidth, sourceHeight, 1));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  canvas.width = width;
  canvas.height = height;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);
  draw(width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const result = jsQR(imageData.data, width, height, {
    inversionAttempts: "attemptBoth",
  });
  return result?.data?.trim() || null;
}

export async function decodeQrFromBlob(blob: Blob): Promise<string | null> {
  if (blob.type && !blob.type.startsWith("image/")) {
    return null;
  }
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image load failed"));
      el.src = objectUrl;
    });

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;

    // Try full image first, then a slight upscale for very small QR PNGs.
    const first = decodeCanvasImageData(
      canvas,
      ctx,
      img.naturalWidth,
      img.naturalHeight,
      (w, h) => ctx.drawImage(img, 0, 0, w, h),
    );
    if (first) return first;

    if (Math.max(img.naturalWidth, img.naturalHeight) < 400) {
      const upScale = 2;
      return decodeCanvasImageData(
        canvas,
        ctx,
        img.naturalWidth * upScale,
        img.naturalHeight * upScale,
        (w, h) => {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(img, 0, 0, w, h);
        },
      );
    }
    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function decodeQrFromVideo(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): string | null {
  if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
    return null;
  }
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) return null;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  return decodeCanvasImageData(canvas, ctx, width, height, (w, h) =>
    ctx.drawImage(video, 0, 0, w, h),
  );
}
