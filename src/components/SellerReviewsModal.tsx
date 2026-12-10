"use client";

import { ReviewItem } from "@/lib/reviews";

interface SellerReviewsModalProps {
  isOpen: boolean;
  sellerName: string;
  reviews: ReviewItem[];
  onClose: () => void;
}

function formatDate(timestamp: number): string {
  if (!timestamp) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(timestamp));
  } catch {
    return "";
  }
}

export default function SellerReviewsModal({
  isOpen,
  sellerName,
  reviews,
  onClose,
}: SellerReviewsModalProps) {
  if (!isOpen) return null;

  const avgRating =
    reviews.length > 0
      ? (
          reviews.reduce((sum, r) => sum + r.sellerRating, 0) / reviews.length
        ).toFixed(1)
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="seller-reviews-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border border-[#14b8a6]/25 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#e5f0ee] px-6 py-5">
          <div>
            <h2
              id="seller-reviews-title"
              className="font-heading text-xl font-bold text-[#102b29]"
            >
              Reviews for {sellerName}
            </h2>
            {avgRating ? (
              <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-[#077f74]">
                <span className="text-amber-500">★</span>
                <span>{avgRating} / 5</span>
                <span className="font-normal text-[#5d7a77]">
                  ({reviews.length} {reviews.length === 1 ? "review" : "reviews"})
                </span>
              </p>
            ) : (
              <p className="mt-1 text-xs text-[#5d7a77]">No reviews yet</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reviews modal"
            className="rounded-lg p-1.5 text-[#5d7a77] transition hover:bg-[#f6faf9] hover:text-[#102b29]"
          >
            <svg
              width={18}
              height={18}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-6">
          {reviews.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#cfe2df] bg-[#f6faf9] p-6 text-center text-sm text-[#5d7a77]">
              No buyers have left a review yet.
            </div>
          ) : (
            reviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-xl border border-[#e5f0ee] bg-[#f9fcfb] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#079f91] font-heading text-xs font-bold text-white">
                      {rev.buyerName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#102b29]">
                        {rev.buyerName}
                      </p>
                      <p className="text-[11px] text-[#5d7a77]">
                        {rev.listingTitle}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-amber-500">
                      {"★".repeat(rev.sellerRating)}
                      <span className="text-[#cfe0dd]">
                        {"★".repeat(Math.max(0, 5 - rev.sellerRating))}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#6d8a87]">
                      {formatDate(rev.createdAt)}
                    </p>
                  </div>
                </div>
                {rev.comment && (
                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#2c4a47]">
                    {rev.comment}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
