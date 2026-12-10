import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/lib/firebase";

export type NotificationType =
  | "price_drop"
  | "fav_sold"
  | "leave_review"
  | "new_review";

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  href: string;
  read: boolean;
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

/**
 * Creates a notification for a target user.
 */
export async function createNotification(input: {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  href: string;
}): Promise<void> {
  if (!isFirebaseConfigured || !db || !input.userId) {
    return;
  }

  await addDoc(collection(db, "notifications"), {
    userId: input.userId,
    type: input.type,
    title: input.title,
    body: input.body,
    href: input.href,
    read: false,
    createdAt: serverTimestamp(),
  });
}

/**
 * Notifies all users who have favourited a specific listing (excluding optional user IDs).
 */
export async function notifyListingFavouriters(params: {
  listingId: string | number;
  type: NotificationType;
  title: string;
  body: string;
  href: string;
  excludeUserIds?: Array<string | null | undefined>;
}): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    return;
  }

  const targetId = String(params.listingId);
  const excluded = new Set(
    (params.excludeUserIds ?? []).filter(
      (id): id is string => typeof id === "string" && id.length > 0
    )
  );

  const usersQuery = query(
    collection(db, "users"),
    where("favourites", "array-contains", targetId)
  );
  const snapshot = await getDocs(usersQuery);

  const promises: Promise<void>[] = [];
  snapshot.forEach((userSnap) => {
    if (excluded.has(userSnap.id)) return;
    promises.push(
      createNotification({
        userId: userSnap.id,
        type: params.type,
        title: params.title,
        body: params.body,
        href: params.href,
      })
    );
  });

  await Promise.all(promises);
}

/**
 * Subscribes to a user's notifications ordered newest first.
 */
export function subscribeToNotifications(
  userId: string,
  onChange: (items: AppNotification[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!isFirebaseConfigured || !db || !userId) {
    onChange([]);
    return () => {};
  }

  const notifQuery = query(
    collection(db, "notifications"),
    where("userId", "==", userId)
  );

  return onSnapshot(
    notifQuery,
    (snapshot) => {
      const list: AppNotification[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (typeof data.title !== "string" || typeof data.userId !== "string") {
          return;
        }
        if (
          data.type !== "price_drop" &&
          data.type !== "fav_sold" &&
          data.type !== "leave_review" &&
          data.type !== "new_review"
        ) {
          return;
        }
        list.push({
          id: docSnap.id,
          userId: data.userId,
          type: data.type,
          title: data.title,
          body: typeof data.body === "string" ? data.body : "",
          href: typeof data.href === "string" ? data.href : "/marketplace",
          read: Boolean(data.read),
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

/**
 * Marks a single notification as read.
 */
export async function markNotificationRead(
  notificationId: string
): Promise<void> {
  if (!isFirebaseConfigured || !db || !notificationId) {
    return;
  }

  await updateDoc(doc(db, "notifications", notificationId), {
    read: true,
  });
}

/**
 * Marks multiple notifications as read in a single batch.
 */
export async function markAllNotificationsRead(
  notificationIds: string[]
): Promise<void> {
  if (!isFirebaseConfigured || !db || notificationIds.length === 0) {
    return;
  }

  const batch = writeBatch(db);
  for (const id of notificationIds) {
    batch.update(doc(db, "notifications", id), { read: true });
  }
  await batch.commit();
}
