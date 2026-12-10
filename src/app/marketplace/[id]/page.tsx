"use client";

import { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AuthModal from "@/components/AuthModal";
import MarkSoldModal from "@/components/MarkSoldModal";
import SellerReviewsModal from "@/components/SellerReviewsModal";
import { useAuth } from "@/context/AuthContext";
import { COMPONENT_CONDITIONS, ListingItem } from "@/data/listings";
import {
  deleteListing,
  subscribeToListing,
  updateListingPrice,
  updateListingStatus,
} from "@/lib/listings";
import { getOrCreateConversation } from "@/lib/chat";
import { ReviewItem, subscribeToSellerReviews } from "@/lib/reviews";

function formatPostedDate(timestamp?: number): string | null {
  if (!timestamp) return null;
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(timestamp));
  } catch {
    return null;
  }
}

function ComponentDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const listingId = typeof params?.id === "string" ? decodeURIComponent(params.id) : "";

  const { user, favorites, hasUnreadMessages, hasUnreadNotifications, toggleFavorite: toggleAuthFavorite } = useAuth();
  const [item, setItem] = useState<ListingItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authPrompt, setAuthPrompt] = useState<string | null>(null);

  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [markSoldOpen, setMarkSoldOpen] = useState(false);
  const [editingPrice, setEditingPrice] = useState(false);
  const [priceInput, setPriceInput] = useState("");
  const [savingPrice, setSavingPrice] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [startingChat, setStartingChat] = useState(false);
  const [sellerReviews, setSellerReviews] = useState<ReviewItem[]>([]);
  const [reviewsModalOpen, setReviewsModalOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!listingId) {
      setLoading(false);
      setItem(null);
      return;
    }

    setLoading(true);
    setLoadError(null);
    const unsubscribe = subscribeToListing(
      listingId,
      (loadedItem) => {
        setItem(loadedItem);
        setSelectedImageIndex(0);
        setLoading(false);
      },
      (err) => {
        setLoadError(err.message || "Failed to load component details.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [listingId]);

  useEffect(() => {
    if (!item?.sellerId) {
      setSellerReviews([]);
      return;
    }
    const unsubscribe = subscribeToSellerReviews(item.sellerId, (reviews) => {
      setSellerReviews(reviews);
    });
    return () => unsubscribe();
  }, [item?.sellerId]);

  const gallery =
    item && item.images && item.images.length > 0
      ? item.images
      : item?.image
        ? [item.image]
        : [];
  const activeImage = gallery[selectedImageIndex] ?? gallery[0] ?? "";

  const isOwner = Boolean(user && item?.sellerId && user.uid === item.sellerId);
  const isFavorite = item ? favorites.includes(String(item.id)) : false;
  const conditionMeta = item
    ? COMPONENT_CONDITIONS.find((c) => c.value === item.condition)
    : undefined;
  const postedDate = formatPostedDate(item?.createdAt);

  async function handleToggleFavorite() {
    if (!item) return;
    const allowed = await toggleAuthFavorite(item.id);
    if (!allowed) {
      setAuthPrompt("Please sign in to save components to your favourites.");
      setAuthModalOpen(true);
    }
  }

  async function handleStatusToggle() {
    if (!item) return;
    if (item.status !== "sold") {
      setMarkSoldOpen(true);
      return;
    }

    setActionError(null);
    setUpdatingStatus(true);
    try {
      await updateListingStatus(String(item.id), "active", null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not update listing status."
      );
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleConfirmSold(buyerId: string | null) {
    if (!item) return;
    setActionError(null);
    setUpdatingStatus(true);
    try {
      await updateListingStatus(
        String(item.id),
        "sold",
        buyerId,
        item.title,
        user?.uid
      );
      setMarkSoldOpen(false);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not mark listing as sold."
      );
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleSavePrice() {
    if (!item) return;
    const parsed = Number(priceInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setActionError("Please enter a valid positive price.");
      return;
    }
    setActionError(null);
    setSavingPrice(true);
    try {
      await updateListingPrice({
        listingId: String(item.id),
        newPrice: parsed,
        oldPrice: item.price,
        listingTitle: item.title,
        currency: item.currency,
        sellerId: user?.uid,
      });
      setEditingPrice(false);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not update price."
      );
    } finally {
      setSavingPrice(false);
    }
  }

  async function handleDelete() {
    if (!item || !user) return;
    setActionError(null);
    setDeleting(true);
    try {
      const idToken = await user.getIdToken();
      await deleteListing(item, idToken);
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(
          "electrade_flash_notice",
          "Listing deleted."
        );
      }
      router.push("/marketplace");
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not delete listing."
      );
      setDeleting(false);
    }
  }

  async function handleContactSeller() {
    if (!item) return;
    if (!user) {
      setAuthPrompt(
        "Sign in with your @agu.edu.tr account to message the seller."
      );
      setAuthModalOpen(true);
      return;
    }

    setActionError(null);
    setStartingChat(true);
    try {
      const conversationId = await getOrCreateConversation({
        listing: item,
        buyerId: user.uid,
        buyerEmail: user.email,
      });
      router.push(`/messages?chat=${encodeURIComponent(conversationId)}`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not start conversation."
      );
    } finally {
      setStartingChat(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f6faf9] text-[#102b29]">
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
          <Link className="active" href="/marketplace">
            Marketplace
          </Link>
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
            className="icon-button relative"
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

      <section className="mx-auto max-w-6xl px-6 py-8 sm:py-10">
        {/* Top bar / Breadcrumb */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-sm text-[#4f6d6a]"
          >
            <Link
              href="/marketplace"
              className="font-medium text-[#079f91] hover:underline"
            >
              Marketplace
            </Link>
            {item && (
              <>
                <span aria-hidden="true">/</span>
                <span>{item.category}</span>
                <span aria-hidden="true">/</span>
                <span className="truncate font-medium text-[#102b29]">
                  {item.title}
                </span>
              </>
            )}
          </nav>

          <Link
            href="/marketplace"
            className="rounded-xl border border-[#14b8a6]/30 bg-white px-4 py-2 text-sm font-medium text-[#102b29] transition hover:bg-[#14b8a6]/10"
          >
            ← Back to Marketplace
          </Link>
        </div>

        {loading ? (
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="aspect-4/3 w-full animate-pulse rounded-2xl bg-[#e3efed]" />
            </div>
            <div className="space-y-4 lg:col-span-5">
              <div className="h-8 w-2/3 animate-pulse rounded-lg bg-[#e3efed]" />
              <div className="h-10 w-1/3 animate-pulse rounded-lg bg-[#e3efed]" />
              <div className="h-32 w-full animate-pulse rounded-2xl bg-[#e3efed]" />
              <div className="h-24 w-full animate-pulse rounded-2xl bg-[#e3efed]" />
            </div>
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-xs">
            <h1 className="text-xl font-bold text-[#102b29]">
              Unable to load component
            </h1>
            <p className="mt-2 text-sm text-red-600">{loadError}</p>
            <Link
              href="/marketplace"
              className="mt-5 inline-block rounded-xl bg-[#079f91] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#06877b]"
            >
              Return to Marketplace
            </Link>
          </div>
        ) : !item ? (
          <div className="rounded-2xl border border-[#14b8a6]/25 bg-white p-10 text-center shadow-xs">
            <h1 className="text-2xl font-bold text-[#102b29]">
              Component not found
            </h1>
            <p className="mt-2 text-sm text-[#4f6d6a]">
              This listing may have been removed or the link is no longer valid.
            </p>
            <Link
              href="/marketplace"
              className="mt-5 inline-block rounded-xl bg-[#079f91] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#06877b]"
            >
              Browse Marketplace
            </Link>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Left column: Image Gallery */}
            <div className="space-y-3 lg:col-span-7">
              <div className="relative aspect-4/3 w-full overflow-hidden rounded-2xl border border-[#14b8a6]/20 bg-white shadow-xs">
                {activeImage && (
                  <Image
                    src={activeImage}
                    alt={item.title}
                    fill
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    className="object-cover"
                    style={{ objectPosition: item.imagePosition || "center" }}
                    priority
                  />
                )}

                <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold shadow-xs ${
                      item.condition === "New"
                        ? "bg-[#c9ff75] text-[#075d55]"
                        : item.condition === "Not working / For parts"
                          ? "bg-amber-100 text-amber-900"
                          : "bg-white/95 text-[#102b29]"
                    }`}
                  >
                    {item.condition}
                  </span>
                  {item.status === "sold" && (
                    <span className="rounded-full bg-[#102b29]/90 px-3 py-1 text-xs font-semibold text-white">
                      Sold
                    </span>
                  )}
                </div>
              </div>

              {gallery.length > 1 && (
                <div className="grid grid-cols-4 gap-3 sm:grid-cols-5">
                  {gallery.map((imgUrl, index) => (
                    <button
                      key={`${imgUrl}-${index}`}
                      type="button"
                      onClick={() => setSelectedImageIndex(index)}
                      aria-label={`View photo ${index + 1} of ${gallery.length}`}
                      className={`relative aspect-4/3 overflow-hidden rounded-xl border-2 bg-white transition ${
                        selectedImageIndex === index
                          ? "border-[#079f91] ring-2 ring-[#079f91]/25"
                          : "border-transparent opacity-75 hover:opacity-100"
                      }`}
                    >
                      <Image
                        src={imgUrl}
                        alt={`${item.title} photo ${index + 1}`}
                        fill
                        sizes="120px"
                        className="object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Description Card (desktop below gallery) */}
              <div className="rounded-2xl border border-[#14b8a6]/20 bg-white p-6 shadow-xs">
                <h2 className="text-base font-bold text-[#102b29]">
                  Description
                </h2>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#2c4a47]">
                  {item.description?.trim()
                    ? item.description
                    : "No additional description provided by the seller."}
                </p>

                {conditionMeta && (
                  <div className="mt-5 rounded-xl bg-[#f6faf9] p-4 text-xs text-[#4f6d6a]">
                    <span className="font-semibold text-[#102b29]">
                      Condition note ({conditionMeta.value}):
                    </span>{" "}
                    {conditionMeta.helper}
                  </div>
                )}
              </div>
            </div>

            {/* Right column: Details, Actions & Seller */}
            <div className="space-y-5 lg:col-span-5">
              <div className="rounded-2xl border border-[#14b8a6]/20 bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full bg-[#e6f7f5] px-3 py-1 text-xs font-semibold text-[#077f74]">
                    {item.category}
                  </span>
                  {postedDate && (
                    <span className="text-xs text-[#5d7a77]">
                      Listed {postedDate}
                    </span>
                  )}
                </div>

                <h1 className="mt-3 text-2xl font-bold leading-tight text-[#102b29] sm:text-3xl">
                  {item.title}
                </h1>

                <div className="mt-4 flex items-baseline gap-2">
                  <strong className="font-heading text-3xl font-bold text-[#079f91]">
                    {item.currency === "TL"
                      ? `₺${item.price}`
                      : `$${item.price}`}
                  </strong>
                  <span className="text-xs font-medium text-[#5d7a77]">
                    0% commission · Campus handoff
                  </span>
                </div>

                {actionError && (
                  <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                    {actionError}
                  </div>
                )}

                {/* Action buttons */}
                <div className="mt-6 space-y-3">
                  {isOwner ? (
                    <>
                      <div className="rounded-xl bg-[#f6faf9] px-4 py-2.5 text-xs font-medium text-[#4f6d6a]">
                        This is your listing.
                      </div>

                      {editingPrice ? (
                        <div className="rounded-xl border border-[#14b8a6]/30 bg-[#f6faf9] p-3">
                          <label className="block text-xs font-semibold text-[#102b29]">
                            New price ({item.currency === "USD" ? "$" : "₺"})
                          </label>
                          <div className="mt-2 flex gap-2">
                            <input
                              type="number"
                              min="1"
                              step="any"
                              value={priceInput}
                              onChange={(e) => setPriceInput(e.target.value)}
                              className="w-full rounded-lg border border-[#cfe0dd] bg-white px-3 py-2 text-sm text-[#102b29] focus:border-[#079f91] focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={savingPrice}
                              onClick={handleSavePrice}
                              className="rounded-lg bg-[#079f91] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#06877b] disabled:opacity-60"
                            >
                              {savingPrice ? "Saving..." : "Save"}
                            </button>
                            <button
                              type="button"
                              disabled={savingPrice}
                              onClick={() => setEditingPrice(false)}
                              className="rounded-lg border border-[#cfe0dd] bg-white px-3 py-2 text-xs font-semibold text-[#102b29] transition hover:bg-zinc-50"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        item.status !== "sold" && (
                          <button
                            type="button"
                            disabled={updatingStatus || deleting}
                            onClick={() => {
                              setPriceInput(String(item.price));
                              setEditingPrice(true);
                            }}
                            className="w-full rounded-xl border border-[#14b8a6]/35 bg-white px-5 py-2.5 text-sm font-semibold text-[#077f74] transition hover:bg-[#e6f7f5] disabled:opacity-60"
                          >
                            Edit Price
                          </button>
                        )
                      )}
                      <button
                        type="button"
                        disabled={updatingStatus || deleting}
                        onClick={handleStatusToggle}
                        className="w-full rounded-xl bg-[#079f91] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#06877b] disabled:opacity-60"
                      >
                        {updatingStatus
                          ? "Updating..."
                          : item.status === "sold"
                            ? "Relist as Active"
                            : "Mark as Sold"}
                      </button>

                      {!confirmDelete ? (
                        <button
                          type="button"
                          disabled={updatingStatus || deleting}
                          onClick={() => setConfirmDelete(true)}
                          className="w-full rounded-xl border border-red-200 bg-white px-5 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                        >
                          Delete Listing
                        </button>
                      ) : (
                        <div className="rounded-xl border border-red-200 bg-red-50 p-3">
                          <p className="text-xs font-medium text-red-800">
                            Permanently delete this listing and its photos?
                          </p>
                          <div className="mt-2.5 flex gap-2">
                            <button
                              type="button"
                              disabled={deleting}
                              onClick={handleDelete}
                              className="flex-1 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                            >
                              {deleting ? "Deleting..." : "Yes, delete"}
                            </button>
                            <button
                              type="button"
                              disabled={deleting}
                              onClick={() => setConfirmDelete(false)}
                              className="flex-1 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-[#102b29] transition hover:bg-zinc-50"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={item.status === "sold" || startingChat}
                        onClick={handleContactSeller}
                        className="w-full rounded-xl bg-[#079f91] px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#06877b] disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-600"
                      >
                        {item.status === "sold"
                          ? "Sold"
                          : startingChat
                            ? "Opening chat..."
                            : "Message Seller"}
                      </button>

                      <button
                        type="button"
                        onClick={handleToggleFavorite}
                        className={`flex w-full items-center justify-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-semibold transition ${
                          isFavorite
                            ? "border-[#079f91] bg-[#e6f7f5] text-[#077f74]"
                            : "border-[#14b8a6]/30 bg-white text-[#102b29] hover:bg-[#f6faf9]"
                        }`}
                      >
                        <svg
                          width={16}
                          height={16}
                          viewBox="0 0 24 24"
                          fill={isFavorite ? "currentColor" : "none"}
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5a5.5 5.5 0 0 0 1-8.9Z" />
                        </svg>
                        {isFavorite ? "Saved to Favourites" : "Save to Favourites"}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Seller Info Card */}
              <div className="rounded-2xl border border-[#14b8a6]/20 bg-white p-6 shadow-xs">
                <h2 className="text-xs font-semibold tracking-wider text-[#5d7a77] uppercase">
                  Seller
                </h2>
                <div className="mt-4 flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#079f91] font-heading text-lg font-bold text-white">
                    {item.seller.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-bold text-[#102b29]">
                      {item.seller}
                    </p>
                    <p className="text-xs text-[#5d7a77]">{item.grade}</p>
                  </div>
                  {sellerReviews.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setReviewsModalOpen(true)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 transition hover:bg-amber-100"
                      title="View seller reviews"
                    >
                      <span className="text-amber-500">★</span>
                      {(
                        sellerReviews.reduce((s, r) => s + r.sellerRating, 0) /
                        sellerReviews.length
                      ).toFixed(1)}{" "}
                      ({sellerReviews.length})
                    </button>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-[#e8f2f0] pt-4 text-xs text-[#4f6d6a]">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f6faf9] px-3 py-1 font-medium text-[#077f74]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#079f91]" />
                    @agu.edu.tr verified
                  </span>
                  {item.ownershipConfirmed && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f6faf9] px-3 py-1 font-medium text-[#077f74]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#079f91]" />
                      Ownership confirmed
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      <SellerReviewsModal
        isOpen={reviewsModalOpen}
        sellerName={item?.seller ?? "Seller"}
        reviews={sellerReviews}
        onClose={() => setReviewsModalOpen(false)}
      />

      <MarkSoldModal
        listing={markSoldOpen ? item : null}
        sellerId={user?.uid}
        submitting={updatingStatus}
        onClose={() => setMarkSoldOpen(false)}
        onConfirm={handleConfirmSold}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthPrompt(null);
        }}
        promptMessage={authPrompt}
      />
    </main>
  );
}

export default function ComponentDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#f6faf9] text-[#102b29]">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <div className="aspect-4/3 w-full animate-pulse rounded-2xl bg-[#e3efed]" />
              </div>
              <div className="space-y-4 lg:col-span-5">
                <div className="h-8 w-2/3 animate-pulse rounded-lg bg-[#e3efed]" />
                <div className="h-10 w-1/3 animate-pulse rounded-lg bg-[#e3efed]" />
                <div className="h-32 w-full animate-pulse rounded-2xl bg-[#e3efed]" />
              </div>
            </div>
          </div>
        </main>
      }
    >
      <ComponentDetailContent />
    </Suspense>
  );
}
