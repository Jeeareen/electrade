import { createHash } from "crypto";

async function verifyFirebaseIdToken(idToken: string): Promise<boolean> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey) {
    return false;
  }

  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    }
  );

  if (!response.ok) {
    return false;
  }

  try {
    const data = (await response.json()) as {
      users?: Array<{ localId?: string }>;
    };
    return Boolean(data.users && data.users[0]?.localId);
  } catch {
    return false;
  }
}

async function destroyCloudinaryAsset(
  cloudName: string,
  apiKey: string,
  apiSecret: string,
  publicId: string,
  resourceType: "image" | "video"
): Promise<{ result?: string; errorMessage?: string; ok: boolean }> {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signatureBase = `invalidate=true&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = createHash("sha1").update(signatureBase).digest("hex");

  const form = new URLSearchParams();
  form.set("public_id", publicId);
  form.set("invalidate", "true");
  form.set("timestamp", timestamp);
  form.set("api_key", apiKey);
  form.set("signature", signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/destroy`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    }
  );

  let payload: { result?: string; error?: { message?: string } } = {};
  try {
    payload = (await response.json()) as typeof payload;
  } catch {
    // Fallback to HTTP status below.
  }

  if (!response.ok) {
    return {
      ok: false,
      result: payload.result,
      errorMessage:
        payload.error?.message ||
        `Cloudinary destroy failed with status ${response.status}.`,
    };
  }

  return {
    ok: true,
    result: payload.result,
    errorMessage: payload.error?.message,
  };
}

export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization") || "";
  const idToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!idToken || !(await verifyFirebaseIdToken(idToken))) {
    return Response.json(
      { error: "Unauthorized. Please sign in again." },
      { status: 401 }
    );
  }

  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return Response.json(
      {
        error:
          "Cloudinary server credentials are missing. Add CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET to .env.local and restart the dev server.",
      },
      { status: 500 }
    );
  }

  let body: { publicIds?: unknown };
  try {
    body = (await request.json()) as { publicIds?: unknown };
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!Array.isArray(body.publicIds)) {
    return Response.json(
      { error: "publicIds must be an array of strings." },
      { status: 400 }
    );
  }

  const publicIds: string[] = [];
  for (const item of body.publicIds) {
    if (
      typeof item !== "string" ||
      !item.startsWith("electrade/") ||
      item.includes("..")
    ) {
      return Response.json(
        {
          error:
            "Invalid Cloudinary publicId. Only assets inside the electrade/ folder can be deleted.",
        },
        { status: 400 }
      );
    }
    publicIds.push(item);
  }

  for (const publicId of publicIds) {
    let outcome = await destroyCloudinaryAsset(
      cloudName,
      apiKey,
      apiSecret,
      publicId,
      "image"
    );

    if (outcome.ok && outcome.result === "not found") {
      outcome = await destroyCloudinaryAsset(
        cloudName,
        apiKey,
        apiSecret,
        publicId,
        "video"
      );
    }

    if (
      !outcome.ok ||
      (outcome.result !== "ok" && outcome.result !== "not found")
    ) {
      return Response.json(
        {
          error:
            outcome.errorMessage ||
            `Failed to delete Cloudinary asset "${publicId}".`,
        },
        { status: 502 }
      );
    }
  }

  return Response.json({ deleted: publicIds });
}
