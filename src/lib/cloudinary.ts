function cleanEnv(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const cleaned = value.trim().replace(/^["']|["']$/g, "").trim();
  return cleaned || undefined;
}

const cloudName = cleanEnv(process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME);
const uploadPreset = cleanEnv(process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET);

function resolveElectradeFolder(raw?: string): string {
  const cleaned = (raw ?? "").trim().replace(/^\/+|\/+$/g, "");
  if (!cleaned || cleaned === "electrade") {
    return "electrade";
  }
  if (cleaned.startsWith("electrade/")) {
    return cleaned;
  }
  return `electrade/${cleaned}`;
}

export const CLOUDINARY_UPLOAD_FOLDER = resolveElectradeFolder(
  process.env.NEXT_PUBLIC_CLOUDINARY_FOLDER
);

export const isCloudinaryConfigured = Boolean(cloudName && uploadPreset);

export interface CloudinaryUploadResult {
  secureUrl: string;
  publicId: string;
}

/**
 * Extracts a Cloudinary public_id scoped to the `electrade/` folder from a delivery URL.
 */
export function extractCloudinaryPublicId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "res.cloudinary.com") {
      return null;
    }

    const uploadMarker = "/upload/";
    const markerIndex = parsed.pathname.indexOf(uploadMarker);
    if (markerIndex === -1) {
      return null;
    }

    const afterUpload = parsed.pathname.slice(markerIndex + uploadMarker.length);
    const segments = afterUpload.split("/").filter(Boolean);
    const electradeIndex = segments.indexOf("electrade");
    if (electradeIndex === -1 || electradeIndex === segments.length - 1) {
      return null;
    }

    const relativeSegments = segments.slice(electradeIndex);
    const lastIndex = relativeSegments.length - 1;
    relativeSegments[lastIndex] = relativeSegments[lastIndex].replace(
      /\.[^.]+$/,
      ""
    );

    const publicId = decodeURIComponent(relativeSegments.join("/"));
    if (!publicId.startsWith("electrade/") || publicId.includes("..")) {
      return null;
    }

    return publicId;
  } catch {
    return null;
  }
}

/**
 * Uploads an image or video file directly to Cloudinary inside the `electrade` folder
 * using an unsigned upload preset.
 */
export async function uploadImageToCloudinary(
  file: File
): Promise<CloudinaryUploadResult> {
  if (!isCloudinaryConfigured || !cloudName || !uploadPreset) {
    throw new Error(
      "Cloudinary is not configured. Add NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME and NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET to .env.local."
    );
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", uploadPreset);
  formData.append("folder", CLOUDINARY_UPLOAD_FOLDER);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/auto/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  let payload: {
    secure_url?: string;
    public_id?: string;
    error?: { message?: string };
  } = {};

  try {
    payload = await response.json();
  } catch {
    // Ignore JSON parse failure and fall back to status error below.
  }

  if (!response.ok || !payload.secure_url || !payload.public_id) {
    const message =
      payload.error?.message ||
      `Cloudinary upload failed with status ${response.status}.`;
    throw new Error(message);
  }

  return {
    secureUrl: payload.secure_url,
    publicId: payload.public_id,
  };
}
