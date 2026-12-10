import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/lib/firebase";
import { ListingItem } from "@/data/listings";
import { formatSellerName } from "@/lib/listings";

export interface ChatConversation {
  id: string;
  listingId: string;
  listingTitle: string;
  listingImage: string;
  listingPrice: number;
  listingCurrency: "TL" | "USD";
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  participants: string[];
  lastMessage: string;
  lastSenderId: string | null;
  lastMessageAt: number;
  lastReadAt: Record<string, number>;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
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
 * Deterministic conversation ID per listing + buyer + seller pair.
 */
export function buildConversationId(
  listingId: string | number,
  buyerId: string,
  sellerId: string
): string {
  return `${String(listingId)}_${buyerId}_${sellerId}`;
}

/**
 * Creates a conversation between a buyer and seller for a listing if it does not exist yet,
 * and returns its conversation ID.
 */
export async function getOrCreateConversation(params: {
  listing: ListingItem;
  buyerId: string;
  buyerEmail: string | null | undefined;
}): Promise<string> {
  if (!isFirebaseConfigured || !db) {
    throw new Error(
      "Firebase is not configured. Add your NEXT_PUBLIC_FIREBASE_* variables to .env.local."
    );
  }

  const { listing, buyerId, buyerEmail } = params;
  const sellerId = listing.sellerId;
  if (!sellerId) {
    throw new Error("This listing does not have an associated seller account.");
  }
  if (sellerId === buyerId) {
    throw new Error("You cannot start a chat with yourself.");
  }

  const conversationId = buildConversationId(listing.id, buyerId, sellerId);
  const convRef = doc(db, "conversations", conversationId);
  const existing = await getDoc(convRef);

  if (!existing.exists()) {
    await setDoc(convRef, {
      listingId: String(listing.id),
      listingTitle: listing.title,
      listingImage: listing.image,
      listingPrice: listing.price,
      listingCurrency: listing.currency === "USD" ? "USD" : "TL",
      buyerId,
      buyerName: formatSellerName(buyerEmail),
      sellerId,
      sellerName: listing.seller,
      participants: [buyerId, sellerId],
      lastMessage: "",
      lastSenderId: null,
      lastMessageAt: serverTimestamp(),
      lastReadAt: {
        [buyerId]: serverTimestamp(),
      },
      createdAt: serverTimestamp(),
    });
  }

  return conversationId;
}

/**
 * Subscribes to all conversations where the user is a participant, sorted newest activity first.
 */
export function subscribeToUserConversations(
  userId: string,
  onChange: (conversations: ChatConversation[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!isFirebaseConfigured || !db || !userId) {
    onChange([]);
    return () => {};
  }

  const convQuery = query(
    collection(db, "conversations"),
    where("participants", "array-contains", userId)
  );

  return onSnapshot(
    convQuery,
    (snapshot) => {
      const list: ChatConversation[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (
          typeof data.listingId !== "string" ||
          typeof data.buyerId !== "string" ||
          typeof data.sellerId !== "string"
        ) {
          return;
        }

        const rawLastReadAt =
          data.lastReadAt && typeof data.lastReadAt === "object"
            ? (data.lastReadAt as Record<string, unknown>)
            : {};
        const lastReadAt: Record<string, number> = {};
        for (const [uid, ts] of Object.entries(rawLastReadAt)) {
          lastReadAt[uid] = toMillis(ts, 0);
        }

        list.push({
          id: docSnap.id,
          listingId: data.listingId,
          listingTitle:
            typeof data.listingTitle === "string"
              ? data.listingTitle
              : "Component",
          listingImage:
            typeof data.listingImage === "string" ? data.listingImage : "",
          listingPrice:
            typeof data.listingPrice === "number" ? data.listingPrice : 0,
          listingCurrency: data.listingCurrency === "USD" ? "USD" : "TL",
          buyerId: data.buyerId,
          buyerName:
            typeof data.buyerName === "string" ? data.buyerName : "AGU Student",
          sellerId: data.sellerId,
          sellerName:
            typeof data.sellerName === "string"
              ? data.sellerName
              : "AGU Student",
          participants: Array.isArray(data.participants)
            ? data.participants.filter((p): p is string => typeof p === "string")
            : [data.buyerId, data.sellerId],
          lastMessage:
            typeof data.lastMessage === "string" ? data.lastMessage : "",
          lastSenderId:
            typeof data.lastSenderId === "string" ? data.lastSenderId : null,
          lastMessageAt: toMillis(data.lastMessageAt, toMillis(data.createdAt)),
          lastReadAt,
          createdAt: toMillis(data.createdAt),
        });
      });

      list.sort((a, b) => b.lastMessageAt - a.lastMessageAt);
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
 * Subscribes to live messages inside a conversation ordered chronologically.
 */
export function subscribeToMessages(
  conversationId: string,
  onChange: (messages: ChatMessage[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!isFirebaseConfigured || !db || !conversationId) {
    onChange([]);
    return () => {};
  }

  const messagesQuery = query(
    collection(db, "conversations", conversationId, "messages"),
    orderBy("createdAt", "asc")
  );

  return onSnapshot(
    messagesQuery,
    (snapshot) => {
      const items: ChatMessage[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (
          typeof data.senderId !== "string" ||
          typeof data.text !== "string"
        ) {
          return;
        }
        items.push({
          id: docSnap.id,
          senderId: data.senderId,
          senderName:
            typeof data.senderName === "string"
              ? data.senderName
              : "AGU Student",
          text: data.text,
          createdAt: toMillis(data.createdAt),
        });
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
 * Returns true if a conversation has unread messages for the given user.
 */
export function isConversationUnread(
  conv: ChatConversation,
  userId: string | null | undefined
): boolean {
  if (!userId || !conv.lastMessage || !conv.lastSenderId) {
    return false;
  }
  if (conv.lastSenderId === userId) {
    return false;
  }
  const readAt = conv.lastReadAt[userId] ?? 0;
  return conv.lastMessageAt > readAt;
}

/**
 * Marks a conversation as read for the given user.
 */
export async function markConversationRead(
  conversationId: string,
  userId: string
): Promise<void> {
  if (!isFirebaseConfigured || !db || !conversationId || !userId) {
    return;
  }

  await updateDoc(doc(db, "conversations", conversationId), {
    [`lastReadAt.${userId}`]: serverTimestamp(),
  });
}

/**
 * Sends a text message in a conversation and updates the conversation's preview metadata.
 */
export async function sendMessage(params: {
  conversationId: string;
  senderId: string;
  senderEmail: string | null | undefined;
  text: string;
}): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error(
      "Firebase is not configured. Add your NEXT_PUBLIC_FIREBASE_* variables to .env.local."
    );
  }

  const trimmed = params.text.trim();
  if (!trimmed) return;

  const senderName = formatSellerName(params.senderEmail);
  const convRef = doc(db, "conversations", params.conversationId);

  await addDoc(collection(convRef, "messages"), {
    senderId: params.senderId,
    senderName,
    text: trimmed,
    createdAt: serverTimestamp(),
  });

  await updateDoc(convRef, {
    lastMessage: trimmed,
    lastSenderId: params.senderId,
    lastMessageAt: serverTimestamp(),
    [`lastReadAt.${params.senderId}`]: serverTimestamp(),
  });
}

export interface ListingBuyerCandidate {
  buyerId: string;
  buyerName: string;
  lastMessage: string;
  lastMessageAt: number;
}

/**
 * Fetches all buyers who started a conversation with the seller about a specific listing.
 */
export async function getListingBuyers(
  listingId: string | number,
  sellerId: string
): Promise<ListingBuyerCandidate[]> {
  if (!isFirebaseConfigured || !db || !listingId || !sellerId) {
    return [];
  }

  const convQuery = query(
    collection(db, "conversations"),
    where("participants", "array-contains", sellerId)
  );

  const snapshot = await getDocs(convQuery);
  const byBuyer = new Map<string, ListingBuyerCandidate>();
  const targetListingId = String(listingId);

  snapshot.forEach((docSnap) => {
    const data = docSnap.data();
    if (
      String(data.listingId ?? "") !== targetListingId ||
      data.sellerId !== sellerId ||
      typeof data.buyerId !== "string" ||
      data.buyerId === sellerId
    ) {
      return;
    }

    const candidate: ListingBuyerCandidate = {
      buyerId: data.buyerId,
      buyerName:
        typeof data.buyerName === "string" && data.buyerName
          ? data.buyerName
          : "AGU Student",
      lastMessage:
        typeof data.lastMessage === "string" ? data.lastMessage : "",
      lastMessageAt: toMillis(data.lastMessageAt, toMillis(data.createdAt)),
    };

    const existing = byBuyer.get(candidate.buyerId);
    if (!existing || candidate.lastMessageAt > existing.lastMessageAt) {
      byBuyer.set(candidate.buyerId, candidate);
    }
  });

  return Array.from(byBuyer.values()).sort(
    (a, b) => b.lastMessageAt - a.lastMessageAt
  );
}
