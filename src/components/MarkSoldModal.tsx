"use client";

import { useEffect, useState } from "react";
import { ListingItem } from "@/data/listings";
import { getListingBuyers, ListingBuyerCandidate } from "@/lib/chat";

interface MarkSoldModalProps {
  listing: ListingItem | null;
  sellerId: string | undefined;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (buyerId: string | null) => Promise<void>;
}

const OUTSIDE_VALUE = "__outside__";

export default function MarkSoldModal({
  listing,
  sellerId,
  submitting,
  onClose,
  onConfirm,
}: MarkSoldModalProps) {
  const [buyers, setBuyers] = useState<ListingBuyerCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string>(OUTSIDE_VALUE);

  useEffect(() => {
    if (!listing || !sellerId) return;

    let cancelled = false;
    setLoading(true);
    setError(null);

    getListingBuyers(listing.id, sellerId)
      .then((list) => {
        if (cancelled) return;
        setBuyers(list);
        setSelected(list[0]?.buyerId ?? OUTSIDE_VALUE);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "Could not load buyers who messaged you."
        );
        setBuyers([]);
        setSelected(OUTSIDE_VALUE);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [listing, sellerId]);

  if (!listing) return null;

  async function handleSubmit() {
    const buyerId = selected === OUTSIDE_VALUE ? null : selected;
    await onConfirm(buyerId);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mark-sold-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-[#14b8a6]/25 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="mark-sold-title"
              className="font-heading text-xl font-bold text-[#102b29]"
            >
              Who bought this component?
            </h2>
            <p className="mt-1 text-xs text-[#5d7a77]">
              Select the buyer from students who messaged you about{" "}
              <span className="font-semibold text-[#102b29]">
                {listing.title}
              </span>
              .
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close modal"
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

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <div className="mt-5 max-h-64 space-y-2.5 overflow-y-auto pr-1">
          {loading ? (
            <div className="space-y-2.5">
              <div className="h-14 animate-pulse rounded-xl bg-[#e8f2f0]" />
              <div className="h-14 animate-pulse rounded-xl bg-[#e8f2f0]" />
            </div>
          ) : (
            <>
              {buyers.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#cfe2df] bg-[#f6faf9] p-4 text-center text-xs text-[#5d7a77]">
                  No one has messaged you about this listing yet.
                </div>
              ) : (
                buyers.map((buyer) => {
                  const isSelected = selected === buyer.buyerId;
                  return (
                    <button
                      key={buyer.buyerId}
                      type="button"
                      onClick={() => setSelected(buyer.buyerId)}
                      className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                        isSelected
                          ? "border-[#079f91] bg-[#e6f7f5] ring-1 ring-[#079f91]"
                          : "border-[#e3efed] bg-white hover:bg-[#f6faf9]"
                      }`}
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#079f91] font-heading text-sm font-bold text-white">
                        {buyer.buyerName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[#102b29]">
                          {buyer.buyerName}
                        </p>
                        <p className="truncate text-xs text-[#5d7a77]">
                          {buyer.lastMessage || "Started a chat"}
                        </p>
                      </div>
                      <div
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          isSelected
                            ? "border-[#079f91] bg-[#079f91]"
                            : "border-[#b8d1cd]"
                        }`}
                      >
                        {isSelected && (
                          <span className="h-2 w-2 rounded-full bg-white" />
                        )}
                      </div>
                    </button>
                  );
                })
              )}

              <button
                type="button"
                onClick={() => setSelected(OUTSIDE_VALUE)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${
                  selected === OUTSIDE_VALUE
                    ? "border-[#079f91] bg-[#e6f7f5] ring-1 ring-[#079f91]"
                    : "border-[#e3efed] bg-white hover:bg-[#f6faf9]"
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-[#102b29]">
                    Sold outside chat / Other
                  </p>
                  <p className="text-xs text-[#5d7a77]">
                    Mark as sold without linking a buyer
                  </p>
                </div>
                <div
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                    selected === OUTSIDE_VALUE
                      ? "border-[#079f91] bg-[#079f91]"
                      : "border-[#b8d1cd]"
                  }`}
                >
                  {selected === OUTSIDE_VALUE && (
                    <span className="h-2 w-2 rounded-full bg-white" />
                  )}
                </div>
              </button>
            </>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-xl border border-[#d6e7e4] bg-white px-4 py-2.5 text-sm font-semibold text-[#102b29] transition hover:bg-[#f6faf9] disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading || submitting}
            onClick={handleSubmit}
            className="rounded-xl bg-[#079f91] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#06877b] disabled:opacity-60"
          >
            {submitting ? "Saving..." : "Confirm Sold"}
          </button>
        </div>
      </div>
    </div>
  );
}
