"use client";

import { FormEvent, Suspense, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AuthModal from "@/components/AuthModal";
import { useAuth } from "@/context/AuthContext";
import {
  ChatConversation,
  ChatMessage,
  isConversationUnread,
  markConversationRead,
  sendMessage,
  subscribeToMessages,
  subscribeToUserConversations,
} from "@/lib/chat";

function formatShortTime(timestamp: number): string {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) {
    return new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(date);
}

function MessagesContent() {
  const { user, loading: authLoading, favorites, hasUnreadMessages, hasUnreadNotifications } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const chatParam = searchParams.get("chat");

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(chatParam);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (chatParam) {
      setSelectedId(chatParam);
    }
  }, [chatParam]);

  useEffect(() => {
    if (!user) {
      setConversations([]);
      setLoadingConversations(false);
      return;
    }

    setLoadingConversations(true);
    setError(null);
    const unsubscribe = subscribeToUserConversations(
      user.uid,
      (items) => {
        setConversations(items);
        setLoadingConversations(false);
        setSelectedId((prev) => {
          if (prev && items.some((c) => c.id === prev)) return prev;
          if (chatParam && items.some((c) => c.id === chatParam)) return chatParam;
          return items[0]?.id ?? null;
        });
      },
      (err) => {
        setError(err.message || "Failed to load conversations.");
        setLoadingConversations(false);
      }
    );

    return () => unsubscribe();
  }, [user, chatParam]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === selectedId) ?? null,
    [conversations, selectedId]
  );

  useEffect(() => {
    if (!selectedId || !user) {
      setMessages([]);
      setLoadingMessages(false);
      return;
    }

    setLoadingMessages(true);
    const unsubscribe = subscribeToMessages(
      selectedId,
      (msgs) => {
        setMessages(msgs);
        setLoadingMessages(false);
      },
      (err) => {
        setError(err.message || "Failed to load messages.");
        setLoadingMessages(false);
      }
    );

    return () => unsubscribe();
  }, [selectedId, user]);

  useEffect(() => {
    if (!user || !activeConversation) return;
    if (isConversationUnread(activeConversation, user.uid)) {
      void markConversationRead(activeConversation.id, user.uid);
    }
  }, [activeConversation, user, messages.length]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selectedId]);

  function handleSelectConversation(id: string) {
    setSelectedId(id);
    router.replace(`/messages?chat=${encodeURIComponent(id)}`, {
      scroll: false,
    });
  }

  async function handleSend(event: FormEvent) {
    event.preventDefault();
    if (!user || !selectedId || !draft.trim() || sending) return;

    const textToSend = draft;
    setDraft("");
    setSending(true);
    setError(null);

    try {
      await sendMessage({
        conversationId: selectedId,
        senderId: user.uid,
        senderEmail: user.email,
        text: textToSend,
      });
    } catch (err) {
      setDraft(textToSend);
      setError(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-[#f6faf9] text-[#102b29]">
      {/* Navbar */}
      <nav className="navbar">
        <Link className="brand" href="/" aria-label="Electrade home">
          <Image
            src="/component.svg"
            alt="Electrade logo"
            width={32}
            height={32}
            className="w-8 h-8 object-contain invert brightness-0"
            priority
          />
          Electrade
        </Link>
        <div className="nav-links" aria-label="Main navigation">
          <Link href="/marketplace">Marketplace</Link>
          <Link href="/what-is-electrade">What is Electrade</Link>
        </div>
        <div className="nav-actions">
          <Link
            href="/notifications"
            className="icon-button relative"
            aria-label="Notifications"
            title="Notifications"
          >
            <svg
              width={19}
              height={19}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            {hasUnreadNotifications && (
              <span
                className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-[#079f91]"
                aria-label="Unread notifications"
              />
            )}
          </Link>
          <Link
            href="/messages"
            className="icon-button relative bg-white/15"
            aria-label="Messages"
            title="Messages"
          >
            <svg
              width={19}
              height={19}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            {hasUnreadMessages && (
              <span
                className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-[#079f91]"
                aria-label="Unread messages"
              />
            )}
          </Link>
          <Link
            href="/favourites"
            className="icon-button"
            aria-label={`${favorites.length} saved items`}
            title="View favourites"
          >
            <svg
              width={19}
              height={19}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5a5.5 5.5 0 0 0 1-8.9Z" />
            </svg>
            {favorites.length > 0 && (
              <span className="favorite-count">{favorites.length}</span>
            )}
          </Link>
          {user ? (
            <Link
              href="/profile"
              className="profile-button"
              title={`Signed in as ${user.email}`}
              aria-label={`Signed in as ${user.email}`}
            >
              <svg
                width={17}
                height={17}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
              </svg>
            </Link>
          ) : (
            <button
              type="button"
              className="profile-button"
              onClick={() => setAuthModalOpen(true)}
              aria-label="Sign in or sign up"
              title="Sign in or sign up"
            >
              <svg
                width={17}
                height={17}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
              </svg>
            </button>
          )}
          <Link href="/sell" className="sell-button">
            <svg
              width={17}
              height={17}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>{" "}
            Sell a component
          </Link>
        </div>
      </nav>

      <section className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">Messages</h1>
            <p className="mt-1 text-sm text-[#4f6d6a]">
              Coordinate campus handoffs directly with verified AGU students.
            </p>
          </div>
          <Link
            href="/marketplace"
            className="rounded-xl border border-[#14b8a6]/30 bg-white px-4 py-2 text-sm font-medium text-[#102b29] transition hover:bg-[#14b8a6]/10"
          >
            ← Marketplace
          </Link>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {authLoading ? (
          <p className="text-sm text-[#4f6d6a]">Loading messages...</p>
        ) : !user ? (
          <div className="rounded-2xl border border-[#14b8a6]/25 bg-white p-10 text-center shadow-xs">
            <h2 className="text-lg font-semibold">Sign in to view messages</h2>
            <p className="mt-2 text-sm text-[#4f6d6a]">
              Chat directly with buyers and sellers using your @agu.edu.tr account.
            </p>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="mt-5 rounded-xl bg-[#079f91] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#06877b]"
            >
              Sign In with @agu.edu.tr
            </button>
          </div>
        ) : loadingConversations ? (
          <div className="grid flex-1 gap-4 lg:grid-cols-12">
            <div className="h-[520px] animate-pulse rounded-2xl bg-[#e3efed] lg:col-span-4" />
            <div className="h-[520px] animate-pulse rounded-2xl bg-[#e3efed] lg:col-span-8" />
          </div>
        ) : conversations.length === 0 ? (
          <div className="rounded-2xl border border-[#14b8a6]/25 bg-white p-10 text-center shadow-xs">
            <h2 className="text-lg font-semibold">No conversations yet</h2>
            <p className="mt-2 text-sm text-[#4f6d6a]">
              Open any component in the marketplace and click &ldquo;Message Seller&rdquo; to start chatting.
            </p>
            <Link
              href="/marketplace"
              className="mt-5 inline-block rounded-xl bg-[#079f91] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#06877b]"
            >
              Browse Marketplace
            </Link>
          </div>
        ) : (
          <div className="grid min-h-[540px] flex-1 overflow-hidden rounded-2xl border border-[#14b8a6]/20 bg-white shadow-xs lg:grid-cols-12">
            {/* Left sidebar: Conversation list */}
            <aside className="flex flex-col border-b border-[#e5f0ee] lg:col-span-4 lg:border-r lg:border-b-0">
              <div className="border-b border-[#e5f0ee] px-4 py-3 text-xs font-semibold tracking-wider text-[#5d7a77] uppercase">
                Conversations ({conversations.length})
              </div>
              <div className="max-h-[260px] divide-y divide-[#eef5f4] overflow-y-auto lg:max-h-[540px]">
                {conversations.map((conv) => {
                  const isSeller = conv.sellerId === user.uid;
                  const otherName = isSeller ? conv.buyerName : conv.sellerName;
                  const isSelected = conv.id === selectedId;
                  const unread = isConversationUnread(conv, user.uid);

                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => handleSelectConversation(conv.id)}
                      className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition ${
                        isSelected
                          ? "bg-[#e6f7f5]"
                          : "hover:bg-[#f6faf9]"
                      }`}
                    >
                      <div className="relative h-12 w-12 shrink-0">
                        <div className="relative h-12 w-12 overflow-hidden rounded-xl bg-[#e3efed]">
                          {conv.listingImage ? (
                            <Image
                              src={conv.listingImage}
                              alt={conv.listingTitle}
                              fill
                              sizes="48px"
                              className="object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center font-heading text-sm font-bold text-[#079f91]">
                              {otherName.charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>
                        {unread && (
                          <span
                            className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-red-500 ring-2 ring-white"
                            aria-label="Unread message"
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-bold text-[#102b29]">
                            {otherName}
                          </span>
                          <span className="shrink-0 text-[11px] text-[#5d7a77]">
                            {formatShortTime(conv.lastMessageAt)}
                          </span>
                        </div>
                        <p className="truncate text-xs font-medium text-[#077f74]">
                          {conv.listingTitle}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[#5d7a77]">
                          {conv.lastMessage || "Start the conversation..."}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right pane: Active chat thread */}
            <div className="flex flex-col lg:col-span-8">
              {activeConversation ? (
                <>
                  {/* Chat header */}
                  <div className="flex items-center justify-between gap-3 border-b border-[#e5f0ee] px-5 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#079f91] font-heading text-sm font-bold text-white">
                        {(activeConversation.sellerId === user.uid
                          ? activeConversation.buyerName
                          : activeConversation.sellerName
                        )
                          .charAt(0)
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#102b29]">
                          {activeConversation.sellerId === user.uid
                            ? activeConversation.buyerName
                            : activeConversation.sellerName}
                        </p>
                        <p className="truncate text-xs text-[#5d7a77]">
                          {activeConversation.listingTitle} ·{" "}
                          {activeConversation.listingCurrency === "TL"
                            ? `₺${activeConversation.listingPrice}`
                            : `$${activeConversation.listingPrice}`}
                        </p>
                      </div>
                    </div>

                    <Link
                      href={`/marketplace/${encodeURIComponent(activeConversation.listingId)}`}
                      className="shrink-0 rounded-lg border border-[#14b8a6]/30 px-3 py-1.5 text-xs font-semibold text-[#077f74] transition hover:bg-[#e6f7f5]"
                    >
                      View Listing
                    </Link>
                  </div>

                  {/* Message list */}
                  <div className="flex-1 space-y-3 overflow-y-auto bg-[#f9fcfb] p-5 max-h-[420px] min-h-[320px]">
                    {loadingMessages ? (
                      <p className="text-center text-xs text-[#5d7a77]">
                        Loading messages...
                      </p>
                    ) : messages.length === 0 ? (
                      <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                        <p className="text-sm font-semibold text-[#102b29]">
                          Say hello!
                        </p>
                        <p className="mt-1 max-w-xs text-xs text-[#5d7a77]">
                          Ask about the component&apos;s condition or arrange a
                          campus handoff time.
                        </p>
                      </div>
                    ) : (
                      messages.map((msg) => {
                        const isMine = msg.senderId === user.uid;
                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${
                              isMine ? "items-end" : "items-start"
                            }`}
                          >
                            <div
                              className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-2xs ${
                                isMine
                                  ? "rounded-br-sm bg-[#079f91] text-white"
                                  : "rounded-bl-sm border border-[#e3efed] bg-white text-[#102b29]"
                              }`}
                            >
                              <p className="whitespace-pre-wrap break-words">
                                {msg.text}
                              </p>
                            </div>
                            <span className="mt-1 px-1 text-[10px] text-[#6d8a87]">
                              {formatShortTime(msg.createdAt)}
                            </span>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Composer */}
                  <form
                    onSubmit={handleSend}
                    className="flex items-center gap-2.5 border-t border-[#e5f0ee] bg-white p-3.5"
                  >
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Write a message..."
                      aria-label="Write a message"
                      className="flex-1 rounded-xl border border-[#d6e7e4] bg-[#f6faf9] px-4 py-2.5 text-sm text-[#102b29] placeholder:text-[#7c9996] focus:border-[#079f91] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!draft.trim() || sending}
                      className="rounded-xl bg-[#079f91] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#06877b] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {sending ? "Sending..." : "Send"}
                    </button>
                  </form>
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center p-8 text-sm text-[#5d7a77]">
                  Select a conversation to start chatting.
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </main>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#f6faf9] text-[#102b29]">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <div className="h-96 animate-pulse rounded-2xl bg-[#e3efed]" />
          </div>
        </main>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}
