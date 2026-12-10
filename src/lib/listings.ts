import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/lib/firebase";
import { extractCloudinaryPublicId } from "@/lib/cloudinary";
import { ComponentCondition, ListingItem } from "@/data/listings";
import {
  createNotification,
  notifyListingFavouriters,
} from "@/lib/notifications";

export interface CreateListingInput {
  title: string;
  category: string;
  condition: ComponentCondition;
  price: number;
  description: string;
  images: string[];
  imagePublicIds?: string[];
  sellerId: string;
  sellerEmail: string | null | undefined;
}

/**
 * Formats an @agu.edu.tr email address into a concise display name (e.g. "Ali Y.").
 */
export function formatSellerName(email: string | null | undefined): string {
  if (!email) {
    return "AGU Student";
  }

  const localPart = email.split("@")[0]?.trim();
  if (!localPart) {
    return "AGU Student";
  }

  const segments = localPart
    .split(/[._-]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (segments.length === 0) {
    return "AGU Student";
  }

  const capitalize = (word: string) =>
    word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

  if (segments.length === 1) {
    return capitalize(segments[0]);
  }

  const first = capitalize(segments[0]);
  const lastInitial = segments[segments.length - 1].charAt(0).toUpperCase();
  return `${first} ${lastInitial}.`;
}

/**
 * Persists a new component listing document to Firestore.
 */
export async function createListing(
  input: CreateListingInput
): Promise<string> {
  if (!isFirebaseConfigured || !db) {
    throw new Error(
      "Firebase is not configured. Add your NEXT_PUBLIC_FIREBASE_* variables to .env.local."
    );
  }

  if (input.images.length === 0) {
    throw new Error("At least one image URL is required.");
  }

  const docRef = await addDoc(collection(db, "listings"), {
    title: input.title.trim(),
    category: input.category,
    condition: input.condition,
    price: input.price,
    currency: "TL",
    description: input.description.trim(),
    images: input.images,
    imagePublicIds: input.imagePublicIds ?? [],
    image: input.images[0],
    ownershipConfirmed: true,
    sellerId: input.sellerId,
    sellerEmail: input.sellerEmail ?? null,
    seller: formatSellerName(input.sellerEmail),
    grade: "AGU Student",
    status: "active",
    buyerId: null,
    createdAt: serverTimestamp(),
  });

  return docRef.id;
}

/**
 * Updates a Firestore listing's status between active and sold, optionally recording the buyerId.
 */
export async function updateListingStatus(
  listingId: string,
  status: "active" | "sold",
  buyerId?: string | null,
  listingTitle?: string,
  sellerId?: string
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error(
      "Firebase is not configured. Add your NEXT_PUBLIC_FIREBASE_* variables to .env.local."
    );
  }

  await updateDoc(doc(db, "listings", listingId), {
    status,
    buyerId: status === "sold" ? (buyerId ?? null) : null,
  });

  if (status === "sold") {
    try {
      await notifyListingFavouriters({
        listingId,
        type: "fav_sold",
        title: "Favourited item sold",
        body: listingTitle
          ? `"${listingTitle}" has been sold.`
          : "A component in your favourites has been sold.",
        href: `/marketplace/${encodeURIComponent(listingId)}`,
        excludeUserIds: [sellerId, buyerId],
      });
    } catch {
      // Non-blocking notification failure.
    }

    if (buyerId) {
      try {
        await createNotification({
          userId: buyerId,
          type: "leave_review",
          title: "Are you satisfied with your purchase?",
          body: listingTitle
            ? `Leave a review for "${listingTitle}" and rate the seller & Electrade.`
            : "Leave a review for your purchase and rate the seller & Electrade.",
          href: `/review/${encodeURIComponent(listingId)}`,
        });
      } catch {
        // Non-blocking notification failure.
      }
    }
  }
}

/**
 * Updates a listing's price and notifies users who favourited it if the price dropped.
 */
export async function updateListingPrice(params: {
  listingId: string;
  newPrice: number;
  oldPrice: number;
  listingTitle: string;
  currency?: "TL" | "USD";
  sellerId?: string;
}): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error(
      "Firebase is not configured. Add your NEXT_PUBLIC_FIREBASE_* variables to .env.local."
    );
  }

  const { listingId, newPrice, oldPrice, listingTitle, currency, sellerId } =
    params;

  await updateDoc(doc(db, "listings", listingId), {
    price: newPrice,
  });

  if (newPrice < oldPrice) {
    const symbol = currency === "USD" ? "$" : "₺";
    try {
      await notifyListingFavouriters({
        listingId,
        type: "price_drop",
        title: "Price drop on a favourite!",
        body: `"${listingTitle}" dropped from ${symbol}${oldPrice} to ${symbol}${newPrice}.`,
        href: `/marketplace/${encodeURIComponent(listingId)}`,
        excludeUserIds: [sellerId],
      });
    } catch {
      // Non-blocking notification failure.
    }
  }
}

/**
 * Deletes a listing's assets from Cloudinary (via server route) and removes its Firestore document.
 */
export async function deleteListing(
  item: ListingItem,
  idToken: string
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error(
      "Firebase is not configured. Add your NEXT_PUBLIC_FIREBASE_* variables to .env.local."
    );
  }

  const publicIdSet = new Set<string>();
  for (const id of item.imagePublicIds ?? []) {
    if (typeof id === "string" && id.startsWith("electrade/") && !id.includes("..")) {
      publicIdSet.add(id);
    }
  }

  const imageUrls =
    item.images && item.images.length > 0 ? item.images : [item.image];
  for (const url of imageUrls) {
    const extracted = extractCloudinaryPublicId(url);
    if (extracted) {
      publicIdSet.add(extracted);
    }
  }

  const publicIds = Array.from(publicIdSet);
  if (publicIds.length > 0) {
    const response = await fetch("/api/cloudinary/delete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ publicIds }),
    });

    if (!response.ok) {
      let message = `Failed to delete images from Cloudinary (status ${response.status}).`;
      try {
        const data = (await response.json()) as { error?: string };
        if (data.error) {
          message = data.error;
        }
      } catch {
        // Keep fallback error message.
      }
      throw new Error(message);
    }
  }

  await deleteDoc(doc(db, "listings", String(item.id)));
}

function parseListingDocument(
  id: string,
  data: Record<string, unknown>
): ListingItem | null {
  const images = Array.isArray(data.images)
    ? data.images.filter((url): url is string => typeof url === "string")
    : [];
  const imagePublicIds = Array.isArray(data.imagePublicIds)
    ? data.imagePublicIds.filter((pid): pid is string => typeof pid === "string")
    : undefined;
  const primaryImage =
    typeof data.image === "string" && data.image ? data.image : images[0] || "";

  if (
    typeof data.title !== "string" ||
    typeof data.category !== "string" ||
    typeof data.price !== "number" ||
    !primaryImage
  ) {
    return null;
  }

  let createdAtMs: number | undefined;
  if (data.createdAt instanceof Timestamp) {
    createdAtMs = data.createdAt.toMillis();
  } else if (typeof data.createdAt === "number") {
    createdAtMs = data.createdAt;
  }

  return {
    id,
    title: data.title,
    category: data.category,
    price: data.price,
    currency: data.currency === "USD" ? "USD" : "TL",
    condition:
      typeof data.condition === "string"
        ? (data.condition as ComponentCondition)
        : "Used - Good",
    description:
      typeof data.description === "string" ? data.description : undefined,
    seller:
      typeof data.seller === "string" && data.seller
        ? data.seller
        : "AGU Student",
    sellerId: typeof data.sellerId === "string" ? data.sellerId : undefined,
    sellerEmail:
      typeof data.sellerEmail === "string" ? data.sellerEmail : null,
    grade:
      typeof data.grade === "string" && data.grade ? data.grade : "AGU Student",
    image: primaryImage,
    images: images.length > 0 ? images : [primaryImage],
    imagePublicIds,
    ownershipConfirmed: Boolean(data.ownershipConfirmed),
    status: data.status === "sold" ? "sold" : "active",
    buyerId: typeof data.buyerId === "string" ? data.buyerId : null,
    createdAt: createdAtMs,
  };
}

/**
 * Subscribes to live component listings stored in Firestore ordered newest first.
 */
export function subscribeToListings(
  onChange: (items: ListingItem[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!isFirebaseConfigured || !db) {
    return () => {};
  }

  const listingsQuery = query(
    collection(db, "listings"),
    orderBy("createdAt", "desc")
  );

  return onSnapshot(
    listingsQuery,
    (snapshot) => {
      const items: ListingItem[] = [];

      snapshot.forEach((docSnap) => {
        const parsed = parseListingDocument(docSnap.id, docSnap.data());
        if (parsed) {
          items.push(parsed);
        }
      });

      onChange(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      }
    }
  );
}

/**
 * Subscribes to a single component listing document in Firestore by ID.
 */
export function subscribeToListing(
  listingId: string,
  onChange: (item: ListingItem | null) => void,
  onError?: (err: Error) => void
): () => void {
  if (!isFirebaseConfigured || !db || !listingId) {
    onChange(null);
    return () => {};
  }

  return onSnapshot(
    doc(db, "listings", listingId),
    (docSnap) => {
      if (!docSnap.exists()) {
        onChange(null);
        return;
      }

      onChange(parseListingDocument(docSnap.id, docSnap.data()));
    },
    (error) => {
      if (onError) {
        onError(error);
      }
    }
  );
}
