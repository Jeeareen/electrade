import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/lib/firebase";
import { createNotification } from "@/lib/notifications";

export interface ReviewItem {
  id: string;
  listingId: string;
  listingTitle: string;
  sellerId: string;
  sellerName: string;
  buyerId: string;
  buyerName: string;
  sellerRating: number;
  appRating: number;
  comment: string;
  createdAt: number;
}

function toMillis(value: unknown, fallback = Date.now()): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (typeof value === "number") {
    return value;
  }
  return fallback;
}

export function buildReviewId(listingId: string | number, buyerId: string): string {
  return `${String(listingId)}_${buyerId}`;
}

/**
 * Checks if a buyer has already reviewed a specific listing.
 */
export async function getReviewForListing(
  listingId: string | number,
  buyerId: string
): Promise<ReviewItem | null> {
  if (!isFirebaseConfigured || !db || !listingId || !buyerId) {
    return null;
  }

  const snap = await getDoc(doc(db, "reviews", buildReviewId(listingId, buyerId)));
  if (!snap.exists()) return null;

  const data = snap.data();
  return {
    id: snap.id,
    listingId: String(data.listingId ?? listingId),
    listingTitle:
      typeof data.listingTitle === "string" ? data.listingTitle : "Component",
    sellerId: typeof data.sellerId === "string" ? data.sellerId : "",
    sellerName:
      typeof data.sellerName === "string" ? data.sellerName : "AGU Student",
    buyerId: typeof data.buyerId === "string" ? data.buyerId : buyerId,
    buyerName:
      typeof data.buyerName === "string" ? data.buyerName : "AGU Student",
    sellerRating:
      typeof data.sellerRating === "number" ? data.sellerRating : 5,
    appRating: typeof data.appRating === "number" ? data.appRating : 5,
    comment: typeof data.comment === "string" ? data.comment : "",
    createdAt: toMillis(data.createdAt),
  };
}

/**
 * Saves a buyer's review for a seller + Electrade app and notifies the seller.
 */
export async function submitReview(input: {
  listingId: string;
  listingTitle: string;
  sellerId: string;
  sellerName: string;
  buyerId: string;
  buyerName: string;
  sellerRating: number;
  appRating: number;
  comment: string;
}): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error(
      "Firebase is not configured. Add your NEXT_PUBLIC_FIREBASE_* variables to .env.local."
    );
  }

  const reviewId = buildReviewId(input.listingId, input.buyerId);
  const trimmedComment = input.comment.trim();

  await setDoc(doc(db, "reviews", reviewId), {
    listingId: input.listingId,
    listingTitle: input.listingTitle,
    sellerId: input.sellerId,
    sellerName: input.sellerName,
    buyerId: input.buyerId,
    buyerName: input.buyerName,
    sellerRating: input.sellerRating,
    appRating: input.appRating,
    comment: trimmedComment,
    createdAt: serverTimestamp(),
  });

  if (input.sellerId && input.sellerId !== input.buyerId) {
    try {
      await createNotification({
        userId: input.sellerId,
        type: "new_review",
        title: `New ${input.sellerRating}★ review from ${input.buyerName}`,
        body: trimmedComment
          ? `"${input.listingTitle}" — ${trimmedComment}`
          : `Rated your "${input.listingTitle}" handoff ${input.sellerRating}/5 stars.`,
        href: "/profile?reviews=1",
      });
    } catch {
      // Non-blocking notification failure.
    }
  }
}

/**
 * Subscribes to all reviews received by a seller, ordered newest first.
 */
export function subscribeToSellerReviews(
  sellerId: string | undefined,
  onChange: (reviews: ReviewItem[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!isFirebaseConfigured || !db || !sellerId) {
    onChange([]);
    return () => {};
  }

  const reviewsQuery = query(
    collection(db, "reviews"),
    where("sellerId", "==", sellerId)
  );

  return onSnapshot(
    reviewsQuery,
    (snapshot) => {
      const list: ReviewItem[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (typeof data.sellerRating !== "number") return;
        list.push({
          id: docSnap.id,
          listingId: String(data.listingId ?? ""),
          listingTitle:
            typeof data.listingTitle === "string"
              ? data.listingTitle
              : "Component",
          sellerId: typeof data.sellerId === "string" ? data.sellerId : sellerId,
          sellerName:
            typeof data.sellerName === "string"
              ? data.sellerName
              : "AGU Student",
          buyerId: typeof data.buyerId === "string" ? data.buyerId : "",
          buyerName:
            typeof data.buyerName === "string" ? data.buyerName : "AGU Student",
          sellerRating: data.sellerRating,
          appRating: typeof data.appRating === "number" ? data.appRating : 5,
          comment: typeof data.comment === "string" ? data.comment : "",
          createdAt: toMillis(data.createdAt),
        });
      });

      list.sort((a, b) => b.createdAt - a.createdAt);
      onChange(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      }
    }
  );
}
