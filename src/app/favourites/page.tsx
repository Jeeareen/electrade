"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import Listing from "@/components/Listing";
import AuthModal from "@/components/AuthModal";
import { useAuth } from "@/context/AuthContext";
import { ListingItem } from "@/data/listings";
import { subscribeToListings } from "@/lib/listings";

export default function FavouritesPage() {
  const { user, loading, favorites, hasUnreadMessages, hasUnreadNotifications, toggleFavorite } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [firestoreListings, setFirestoreListings] = useState<ListingItem[]>([]);

  useEffect(() => {
    const unsubscribe = subscribeToListings((items) => {
      setFirestoreListings(items);
    });
    return () => unsubscribe();
  }, []);

  const favouriteListings = useMemo(() => {
    return firestoreListings.filter((item) =>
      favorites.includes(String(item.id))
    );
  }, [favorites, firestoreListings]);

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
            className="icon-button bg-white/15"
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

      <section className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Your Favourites</h1>
          </div>
          <Link
            href="/marketplace"
            className="rounded-xl border border-[#14b8a6]/30 bg-white px-4 py-2 text-sm font-medium text-[#102b29] transition hover:bg-[#14b8a6]/10"
          >
            ← Back to Marketplace
          </Link>
        </div>

        {loading ? (
          <p className="text-sm text-zinc-600">Loading your favourites...</p>
        ) : !user ? (
          <div className="rounded-2xl border border-[#14b8a6]/25 bg-white p-8 text-center shadow-xs">
            <h2 className="text-lg font-semibold">Sign in to view favourites</h2>
            <p className="mt-2 text-sm text-zinc-600">
              Your saved components are synced to your AGU account.
            </p>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="mt-4 rounded-xl bg-[#14b8a6] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0d9488]"
            >
              Sign In with @agu.edu.tr
            </button>
          </div>
        ) : favouriteListings.length === 0 ? (
          <div className="rounded-2xl border border-[#14b8a6]/25 bg-white p-8 text-center shadow-xs">
            <h2 className="text-lg font-semibold">No favourites yet</h2>
            <p className="mt-2 text-sm text-zinc-600">
              Click the heart icon on any component in the marketplace to save it
              here.
            </p>
            <Link
              href="/marketplace"
              className="mt-4 inline-block rounded-xl bg-[#14b8a6] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0d9488]"
            >
              Browse Marketplace
            </Link>
          </div>
        ) : (
          <div className="listing-grid">
            {favouriteListings.map((item) => (
              <Listing
                key={item.id}
                item={item}
                isFavorite={true}
                onToggleFavorite={() => toggleFavorite(item.id)}
              />
            ))}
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
