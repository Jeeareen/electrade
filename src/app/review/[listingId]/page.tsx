"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import AuthModal from "@/components/AuthModal";
import { useAuth } from "@/context/AuthContext";
import { ListingItem } from "@/data/listings";
import { formatSellerName, subscribeToListing } from "@/lib/listings";
import {
  getReviewForListing,
  ReviewItem,
  submitReview,
} from "@/lib/reviews";

function StarPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
}) {
  const [hovered, setHovered] = useState<number>(0);
  const display = hovered || value;

  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-[#102b29]">{label}</span>
        <span className="text-xs font-semibold text-[#079f91]">
          {value > 0 ? `${value} / 5` : "Select rating"}
        </span>
      </div>
      <div
        className="mt-2 flex items-center gap-1.5"
        onMouseLeave={() => setHovered(0)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= display;
          return (
            <button
              key={star}
              type="button"
              onMouseEnter={() => setHovered(star)}
              onClick={() => onChange(star)}
              aria-label={`Rate ${star} out of 5 stars`}
              className="rounded-lg p-1 transition hover:scale-110"
            >
              <svg
                width={30}
                height={30}
                viewBox="0 0 24 24"
                fill={active ? "#f59e0b" : "none"}
                stroke={active ? "#f59e0b" : "#9db8b4"}
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ReviewContent() {
  const params = useParams<{ listingId: string }>();
  const listingId =
    typeof params?.listingId === "string"
      ? decodeURIComponent(params.listingId)
      : "";

  const { user, loading: authLoading, favorites, hasUnreadMessages, hasUnreadNotifications } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [item, setItem] = useState<ListingItem | null>(null);
  const [loadingListing, setLoadingListing] = useState(true);
  const [existingReview, setExistingReview] = useState<ReviewItem | null>(null);
  const [checkingReview, setCheckingReview] = useState(false);

  const [sellerRating, setSellerRating] = useState(5);
  const [appRating, setAppRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!listingId) {
      setLoadingListing(false);
      return;
    }
    setLoadingListing(true);
    const unsubscribe = subscribeToListing(listingId, (loaded) => {
      setItem(loaded);
      setLoadingListing(false);
    });
    return () => unsubscribe();
  }, [listingId]);

  useEffect(() => {
    if (!listingId || !user) return;
    let cancelled = false;
    setCheckingReview(true);
    getReviewForListing(listingId, user.uid)
      .then((rev) => {
        if (!cancelled) setExistingReview(rev);
      })
      .finally(() => {
        if (!cancelled) setCheckingReview(false);
      });
    return () => {
      cancelled = true;
    };
  }, [listingId, user]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!user || !item || !item.sellerId) return;
    if (sellerRating < 1 || appRating < 1) {
      setError("Please select a star rating for both the seller and Electrade.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await submitReview({
        listingId: String(item.id),
        listingTitle: item.title,
        sellerId: item.sellerId,
        sellerName: item.seller,
        buyerId: user.uid,
        buyerName: formatSellerName(user.email),
        sellerRating,
        appRating,
        comment,
      });
      setSubmitted(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not submit your review."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const isBuyer = Boolean(user && item?.buyerId && item.buyerId === user.uid);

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

      <section className="mx-auto max-w-2xl px-6 py-10">
        {authLoading || loadingListing || checkingReview ? (
          <div className="h-80 animate-pulse rounded-2xl bg-[#e3efed]" />
        ) : !user ? (
          <div className="rounded-2xl border border-[#14b8a6]/25 bg-white p-10 text-center shadow-xs">
            <h1 className="text-xl font-bold">Sign in to leave a review</h1>
            <p className="mt-2 text-sm text-[#4f6d6a]">
              Sign in with your @agu.edu.tr account to rate your purchase.
            </p>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="mt-5 rounded-xl bg-[#079f91] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#06877b]"
            >
              Sign In with @agu.edu.tr
            </button>
          </div>
        ) : !item ? (
          <div className="rounded-2xl border border-[#14b8a6]/25 bg-white p-10 text-center shadow-xs">
            <h1 className="text-xl font-bold">Listing not found</h1>
            <Link
              href="/marketplace"
              className="mt-5 inline-block rounded-xl bg-[#079f91] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#06877b]"
            >
              Back to Marketplace
            </Link>
          </div>
        ) : !isBuyer ? (
          <div className="rounded-2xl border border-[#14b8a6]/25 bg-white p-10 text-center shadow-xs">
            <h1 className="text-xl font-bold">Review unavailable</h1>
            <p className="mt-2 text-sm text-[#4f6d6a]">
              Only the buyer of this component can leave a review.
            </p>
            <Link
              href="/marketplace"
              className="mt-5 inline-block rounded-xl bg-[#079f91] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#06877b]"
            >
              Back to Marketplace
            </Link>
          </div>
        ) : submitted || existingReview ? (
          <div className="rounded-2xl border border-[#14b8a6]/25 bg-white p-8 text-center shadow-xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#c9ff75] text-[#075d55]">
              <svg
                width={22}
                height={22}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m5 12 4 4L19 6" />
              </svg>
            </div>
            <h1 className="mt-4 text-2xl font-bold">
              Thanks for your review!
            </h1>
            <p className="mt-2 text-sm text-[#4f6d6a]">
              Your feedback for <span className="font-semibold text-[#102b29]">{item.seller}</span> and Electrade has been saved.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/profile"
                className="rounded-xl bg-[#079f91] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#06877b]"
              >
                View Profile
              </Link>
              <Link
                href="/marketplace"
                className="rounded-xl border border-[#14b8a6]/30 bg-white px-5 py-2.5 text-sm font-semibold text-[#102b29] transition hover:bg-[#f6faf9]"
              >
                Browse Marketplace
              </Link>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#14b8a6]/20 bg-white p-6 shadow-xs sm:p-8">
            <h1 className="text-2xl font-bold text-[#102b29]">
              Are you satisfied with your purchase?
            </h1>
            <p className="mt-1 text-sm text-[#4f6d6a]">
              Share your experience to help other AGU students trade with confidence.
            </p>

            {/* Listing summary */}
            <div className="mt-6 flex items-center gap-4 rounded-xl border border-[#e5f0ee] bg-[#f6faf9] p-3.5">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#e3efed]">
                <Image
                  src={item.image}
                  alt={item.title}
                  fill
                  sizes="56px"
                  className="object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#102b29]">
                  {item.title}
                </p>
                <p className="text-xs text-[#5d7a77]">
                  Sold by <span className="font-semibold text-[#102b29]">{item.seller}</span> ·{" "}
                  {item.currency === "TL" ? `₺${item.price}` : `$${item.price}`}
                </p>
              </div>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-6">
              <StarPicker
                label={`Rate the seller (${item.seller})`}
                value={sellerRating}
                onChange={setSellerRating}
              />

              <StarPicker
                label="Rate the Electrade app"
                value={appRating}
                onChange={setAppRating}
              />

              <div>
                <label
                  htmlFor="review-comment"
                  className="block text-sm font-semibold text-[#102b29]"
                >
                  Leave a review
                </label>
                <textarea
                  id="review-comment"
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="How was the component condition and campus handoff?"
                  className="mt-2 w-full rounded-xl border border-[#d6e7e4] bg-[#f6faf9] px-4 py-3 text-sm text-[#102b29] placeholder:text-[#7c9996] focus:border-[#079f91] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3">
                <Link
                  href="/notifications"
                  className="rounded-xl border border-[#d6e7e4] bg-white px-4 py-2.5 text-sm font-semibold text-[#102b29] transition hover:bg-[#f6faf9]"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-[#079f91] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#06877b] disabled:opacity-60"
                >
                  {submitting ? "Submitting..." : "Submit Review"}
                </button>
              </div>
            </form>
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

export default function ReviewPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#f6faf9] text-[#102b29]">
          <div className="mx-auto max-w-2xl px-6 py-16">
            <div className="h-80 animate-pulse rounded-2xl bg-[#e3efed]" />
          </div>
        </main>
      }
    >
      <ReviewContent />
    </Suspense>
  );
}
