"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AuthModal from "@/components/AuthModal";
import Listing from "@/components/Listing";
import MarkSoldModal from "@/components/MarkSoldModal";
import SellerReviewsModal from "@/components/SellerReviewsModal";
import { useAuth } from "@/context/AuthContext";
import { ListingItem } from "@/data/listings";
import {
  deleteListing,
  formatSellerName,
  subscribeToListings,
  updateListingStatus,
} from "@/lib/listings";
import { ReviewItem, subscribeToSellerReviews } from "@/lib/reviews";

type ProfileTab = "selling" | "sold" | "bought";

function ProfileContent() {
  const { user, loading, favorites, hasUnreadMessages, hasUnreadNotifications, toggleFavorite, signOut } = useAuth();
  const searchParams = useSearchParams();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>("selling");
  const [firestoreListings, setFirestoreListings] = useState<ListingItem[]>([]);
  const [sellerReviews, setSellerReviews] = useState<ReviewItem[]>([]);
  const [reviewsModalOpen, setReviewsModalOpen] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [markSoldListing, setMarkSoldListing] = useState<ListingItem | null>(
    null
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToListings((items) => {
      setFirestoreListings(items);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setSellerReviews([]);
      return;
    }
    const unsubscribe = subscribeToSellerReviews(user.uid, (reviews) => {
      setSellerReviews(reviews);
    });
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (searchParams.get("reviews") === "1" && user) {
      setReviewsModalOpen(true);
    }
  }, [searchParams, user]);

  const sellingListings = useMemo(() => {
    if (!user) return [];
    return firestoreListings.filter(
      (item) => item.sellerId === user.uid && item.status !== "sold"
    );
  }, [firestoreListings, user]);

  const soldListings = useMemo(() => {
    if (!user) return [];
    return firestoreListings.filter(
      (item) => item.sellerId === user.uid && item.status === "sold"
    );
  }, [firestoreListings, user]);

  const boughtListings = useMemo(() => {
    if (!user) return [];
    return firestoreListings.filter((item) => item.buyerId === user.uid);
  }, [firestoreListings, user]);

  async function handleStatusChange(
    listingId: string,
    nextStatus: "active" | "sold",
    buyerId?: string | null,
    listingTitle?: string
  ) {
    setActionError(null);
    setUpdatingId(listingId);
    try {
      await updateListingStatus(
        listingId,
        nextStatus,
        buyerId,
        listingTitle,
        user?.uid
      );
      if (nextStatus === "sold") {
        setMarkSoldListing(null);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not update listing status.";
      setActionError(message);
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleDelete(item: ListingItem) {
    if (!user) return;
    const idStr = String(item.id);
    setActionError(null);
    setDeletingId(idStr);
    try {
      const idToken = await user.getIdToken();
      await deleteListing(item, idToken);
      setConfirmDeleteId(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not delete listing.";
      setActionError(message);
    } finally {
      setDeletingId(null);
    }
  }

  const displayName = formatSellerName(user?.email);
  const avatarInitial = displayName.charAt(0).toUpperCase() || "A";
  const avgSellerRating =
    sellerReviews.length > 0
      ? (
          sellerReviews.reduce((sum, r) => sum + r.sellerRating, 0) /
          sellerReviews.length
        ).toFixed(1)
      : null;

  const activeItems =
    activeTab === "selling"
      ? sellingListings
      : activeTab === "sold"
        ? soldListings
        : boughtListings;

  return (
    <main className="min-h-screen bg-[#f6faf9] text-[#102b29]">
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
              className="profile-button bg-white/15"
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

      <section className="mx-auto max-w-6xl px-6 py-10">
        {loading ? (
          <div className="rounded-2xl border border-[#14b8a6]/25 bg-white p-8 text-center text-sm text-[#577370] shadow-xs">
            Loading your profile...
          </div>
        ) : !user ? (
          <div className="rounded-2xl border border-[#14b8a6]/25 bg-white p-8 text-center shadow-xs">
            <h1 className="text-xl font-bold text-[#102b29]">
              Sign in to view your profile
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              Manage the components you are selling, have sold, or have bought
              with your AGU account.
            </p>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="mt-4 rounded-xl bg-[#079f91] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#087e73]"
            >
              Sign In with @agu.edu.tr
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Profile Overview Card */}
            <div className="rounded-2xl border border-[#dce7e5] bg-white p-6 shadow-xs sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-[#dff2ef] font-heading text-xl font-bold text-[#07786e]">
                    {avatarInitial}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-2xl font-bold tracking-tight text-[#102b29]">
                        {displayName}
                      </h1>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          user.emailVerified
                            ? "bg-[#dfffad] text-[#075d55]"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {user.emailVerified ? "Verified" : "Email unverified"}
                      </span>
                      {(soldListings.length > 0 || sellerReviews.length > 0) && (
                        <button
                          type="button"
                          onClick={() => setReviewsModalOpen(true)}
                          className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 transition hover:bg-amber-100"
                          title="View seller reviews"
                        >
                          <span className="text-amber-500">★</span>
                          {avgSellerRating
                            ? `${avgSellerRating} (${sellerReviews.length})`
                            : "No reviews yet"}
                        </button>
                      )}
                    </div>
                    <p className="mt-0.5 text-sm text-[#577370]">
                      {user.email}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    href="/sell"
                    className="rounded-xl bg-[#c9ff75] px-4 py-2 font-heading text-xs font-bold text-[#075d55] shadow-xs transition hover:bg-[#d8ff9e]"
                  >
                    + Sell a Component
                  </Link>
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="rounded-xl border border-[#cfe0dd] bg-white px-4 py-2 text-xs font-semibold text-[#355653] transition hover:bg-[#f4faf9]"
                  >
                    Sign Out
                  </button>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[#e5efed] pt-5 sm:grid-cols-4">
                <div className="rounded-xl bg-[#f6faf9] p-3.5">
                  <span className="text-xs font-medium text-[#68807d]">
                    Selling
                  </span>
                  <p className="mt-1 font-heading text-2xl font-bold text-[#07786e]">
                    {sellingListings.length}
                  </p>
                </div>
                <div className="rounded-xl bg-[#f6faf9] p-3.5">
                  <span className="text-xs font-medium text-[#68807d]">
                    Sold
                  </span>
                  <p className="mt-1 font-heading text-2xl font-bold text-[#07786e]">
                    {soldListings.length}
                  </p>
                </div>
                <div className="rounded-xl bg-[#f6faf9] p-3.5">
                  <span className="text-xs font-medium text-[#68807d]">
                    Bought
                  </span>
                  <p className="mt-1 font-heading text-2xl font-bold text-[#07786e]">
                    {boughtListings.length}
                  </p>
                </div>
                <Link
                  href="/favourites"
                  className="rounded-xl bg-[#f6faf9] p-3.5 transition hover:bg-[#e9f4f2]"
                >
                  <span className="text-xs font-medium text-[#68807d]">
                    Saved
                  </span>
                  <p className="mt-1 font-heading text-2xl font-bold text-[#07786e]">
                    {favorites.length}
                  </p>
                </Link>
              </div>
            </div>

            {/* Components Tabs */}
            <div>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#dce7e5] pb-3">
                <div className="category-tabs" role="tablist">
                  {(
                    [
                      {
                        key: "selling",
                        label: `Selling (${sellingListings.length})`,
                      },
                      { key: "sold", label: `Sold (${soldListings.length})` },
                      {
                        key: "bought",
                        label: `Bought (${boughtListings.length})`,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === tab.key}
                      className={activeTab === tab.key ? "selected" : ""}
                      onClick={() => {
                        setActiveTab(tab.key);
                        setConfirmDeleteId(null);
                      }}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {actionError && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
                >
                  {actionError}
                </div>
              )}

              {activeItems.length === 0 ? (
                <div className="rounded-2xl border border-[#dce7e5] bg-white p-8 text-center shadow-xs">
                  <h2 className="text-base font-semibold text-[#163b37]">
                    {activeTab === "selling"
                      ? "You aren't selling any components right now"
                      : activeTab === "sold"
                        ? "No sold components yet"
                        : "No bought components yet"}
                  </h2>
                  <p className="mt-1.5 text-sm text-[#68807d]">
                    {activeTab === "selling"
                      ? "List spare boards, sensors, or tools from your finished projects."
                      : activeTab === "sold"
                        ? "Components you mark as sold will appear here."
                        : "Components you purchase from fellow AGU students will appear here."}
                  </p>
                  <Link
                    href={activeTab === "bought" ? "/marketplace" : "/sell"}
                    className="mt-4 inline-block rounded-xl bg-[#079f91] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#087e73]"
                  >
                    {activeTab === "bought"
                      ? "Browse Marketplace"
                      : "+ Sell a Component"}
                  </Link>
                </div>
              ) : (
                <div className="listing-grid">
                  {activeItems.map((item) => {
                    const idStr = String(item.id);
                    const isUpdating = updatingId === idStr;
                    const isDeleting = deletingId === idStr;
                    const isConfirmingDelete = confirmDeleteId === idStr;
                    const busy = isUpdating || isDeleting;
                    return (
                      <div key={idStr} className="flex flex-col gap-1.5">
                        <Listing
                          item={item}
                          isFavorite={favorites.includes(idStr)}
                          onToggleFavorite={toggleFavorite}
                        />
                        {activeTab === "selling" && (
                          <div className="flex items-center justify-end gap-1.5 px-1">
                            {isConfirmingDelete ? (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-lg border border-[#cfe0dd] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#355653] transition hover:bg-[#f4faf9] disabled:opacity-50"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleDelete(item)}
                                  className="rounded-lg border border-red-200 bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
                                >
                                  {isDeleting ? "Deleting..." : "Confirm Delete"}
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setConfirmDeleteId(idStr)}
                                  className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setMarkSoldListing(item)}
                                  className="rounded-lg border border-[#cfe0dd] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#07786e] transition hover:bg-[#e9f4f2] disabled:opacity-50"
                                >
                                  {isUpdating ? "Updating..." : "Mark as Sold"}
                                </button>
                              </>
                            )}
                          </div>
                        )}
                        {activeTab === "sold" && (
                          <div className="flex items-center justify-between gap-1.5 px-1">
                            <span className="rounded-md bg-[#e9f4f2] px-2 py-0.5 text-[10px] font-bold text-[#075d55]">
                              Sold
                            </span>
                            <div className="flex items-center gap-1.5">
                              {isConfirmingDelete ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="rounded-lg border border-[#cfe0dd] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#355653] transition hover:bg-[#f4faf9] disabled:opacity-50"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleDelete(item)}
                                    className="rounded-lg border border-red-200 bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
                                  >
                                    {isDeleting
                                      ? "Deleting..."
                                      : "Confirm Delete"}
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => setConfirmDeleteId(idStr)}
                                    className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void handleStatusChange(idStr, "active")
                                    }
                                    className="rounded-lg border border-[#cfe0dd] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#355653] transition hover:bg-[#e9f4f2] disabled:opacity-50"
                                  >
                                    {isUpdating ? "Updating..." : "Relist"}
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <MarkSoldModal
        listing={markSoldListing}
        sellerId={user?.uid}
        submitting={
          markSoldListing !== null && updatingId === String(markSoldListing.id)
        }
        onClose={() => setMarkSoldListing(null)}
        onConfirm={async (buyerId) => {
          if (!markSoldListing) return;
          await handleStatusChange(
            String(markSoldListing.id),
            "sold",
            buyerId,
            markSoldListing.title
          );
        }}
      />

      <SellerReviewsModal
        isOpen={reviewsModalOpen}
        sellerName={displayName}
        reviews={sellerReviews}
        onClose={() => setReviewsModalOpen(false)}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </main>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#f6faf9] text-[#102b29]">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <div className="h-80 animate-pulse rounded-2xl bg-[#e3efed]" />
          </div>
        </main>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
