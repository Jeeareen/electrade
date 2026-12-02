export interface CompressImageOptions {
  maxDimension?: number;
  quality?: number;
  maxSizeBytes?: number;
}

export interface CompressedImageResult {
  file: File;
  originalSize: number;
  compressedSize: number;
}

function loadHtmlImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Could not decode image "${file.name}".`));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

async function encodeCompressedBlob(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<{ blob: Blob; extension: string; mimeType: string }> {
  const webpBlob = await canvasToBlob(canvas, "image/webp", quality);
  if (webpBlob && webpBlob.type === "image/webp") {
    return { blob: webpBlob, extension: "webp", mimeType: "image/webp" };
  }

  const jpegBlob = await canvasToBlob(canvas, "image/jpeg", quality);
  if (jpegBlob) {
    return { blob: jpegBlob, extension: "jpg", mimeType: "image/jpeg" };
  }

  throw new Error("Failed to process image in this browser.");
}

function buildCompressedFilename(originalName: string, extension: string): string {
  const baseName = originalName.replace(/\.[^.]+$/, "") || "component";
  return `${baseName}.${extension}`;
}

/**
 * Compresses and downscales an image file on the client before uploading to Cloudinary.
 */
export async function compressImageFile(
  file: File,
  options: CompressImageOptions = {}
): Promise<CompressedImageResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error(`"${file.name}" is not a supported image file.`);
  }

  const maxDimension = options.maxDimension ?? 1600;
  const initialQuality = options.quality ?? 0.8;
  const maxSizeBytes = options.maxSizeBytes ?? 600 * 1024;

  let source: ImageBitmap | HTMLImageElement;
  let width: number;
  let height: number;
  let usingBitmap = false;

  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      source = bitmap;
      width = bitmap.width;
      height = bitmap.height;
      usingBitmap = true;
    } catch {
      const img = await loadHtmlImage(file);
      source = img;
      width = img.naturalWidth || img.width;
      height = img.naturalHeight || img.height;
    }
  } else {
    const img = await loadHtmlImage(file);
    source = img;
    width = img.naturalWidth || img.width;
    height = img.naturalHeight || img.height;
  }

  try {
    const largestSide = Math.max(width, height);
    const scale = largestSide > maxDimension ? maxDimension / largestSide : 1;
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context is unavailable.");
    }

    ctx.drawImage(source, 0, 0, targetWidth, targetHeight);

    let encoded = await encodeCompressedBlob(canvas, initialQuality);
    if (encoded.blob.size > maxSizeBytes) {
      encoded = await encodeCompressedBlob(canvas, 0.62);
    }

    const compressedFile = new File(
      [encoded.blob],
      buildCompressedFilename(file.name, encoded.extension),
      {
        type: encoded.mimeType,
        lastModified: Date.now(),
      }
    );

    return {
      file: compressedFile,
      originalSize: file.size,
      compressedSize: compressedFile.size,
    };
  } finally {
    if (usingBitmap && "close" in source) {
      source.close();
    }
  }
}
