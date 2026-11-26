"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import Listing from "@/components/Listing";
import AuthModal from "@/components/AuthModal";
import { useAuth } from "@/context/AuthContext";
import { initialListings } from "@/data/listings";

export default function FavouritesPage() {
  const { user, loading, favorites, toggleFavorite, signOut } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const favouriteListings = initialListings.filter((item) =>
    favorites.includes(item.id)
  );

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
          <Link href="/">Marketplace</Link>
          <Link className="active" href="/favourites">
            Favourites
          </Link>
        </div>
        <div className="nav-actions">
          {user ? (
            <button
              type="button"
              className="profile-button flex-row! items-center! gap-2! rounded-xl! px-3! w-auto!"
              title={`Signed in as ${user.email}`}
              aria-label={`Signed in as ${user.email}`}
            >
              <span className="text-xs font-medium max-w-[120px] truncate">
                {user.email?.split("@")[0]}
              </span>
            </button>
          ) : (
            <button
              type="button"
              className="sell-button"
              onClick={() => setAuthModalOpen(true)}
            >
              Sign In
            </button>
          )}
        </div>
      </nav>

      <section className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <span className="eyebrow">Saved components</span>
            <h1 className="mt-1 text-3xl font-bold">Your Favourites</h1>
          </div>
          <Link
            href="/"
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
              href="/"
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
