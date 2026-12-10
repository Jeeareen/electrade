"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import AuthModal from "@/components/AuthModal";
import Listing from "@/components/Listing";
import { useAuth } from "@/context/AuthContext";
import {
  COMPONENT_CATEGORIES,
  ListingItem,
} from "@/data/listings";
import { subscribeToListings } from "@/lib/listings";

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Verify with @agu.edu.tr",
    description:
      "Sign up with your university email so every buyer and seller is a verified AGU student.",
  },
  {
    step: "02",
    title: "Snap & list in seconds",
    description:
      "Upload up to 3 photos, pick your category and condition, set a fair TL price, and publish in seconds.",
  },
  {
    step: "03",
    title: "Meet on campus & build",
    description:
      "Hand off components between classes with zero shipping fees, zero commission, and zero e-waste.",
  },
];

export default function WhatIsElectradePage() {
  const { user, favorites, hasUnreadMessages, hasUnreadNotifications, toggleFavorite: toggleAuthFavorite } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authPrompt, setAuthPrompt] = useState<string | null>(null);
  const [firestoreListings, setFirestoreListings] = useState<ListingItem[]>([]);

  useEffect(() => {
    const unsubscribe = subscribeToListings((items) => {
      setFirestoreListings(items);
    });
    return () => unsubscribe();
  }, []);

  const featuredListings = useMemo(
    () =>
      firestoreListings
        .filter((item) => item.status !== "sold")
        .slice(0, 4),
    [firestoreListings]
  );

  async function toggleFavorite(id: string | number) {
    const allowed = await toggleAuthFavorite(id);
    if (!allowed) {
      setAuthPrompt("Please sign in to add components to your favourites.");
      setAuthModalOpen(true);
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
          <Link href="/marketplace">Marketplace</Link>
          <Link className="active" href="/what-is-electrade">
            What is Electrade
          </Link>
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

      {/* How It Works */}
      <section
        id="how-it-works"
        className="mx-auto max-w-6xl px-6 py-14 sm:px-10"
      >
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="eyebrow text-[#07786e]!">Simple campus flow</span>
            <h1 className="text-3xl font-bold tracking-tight text-[#102b29] sm:text-4xl">
              How Electrade works
            </h1>
          </div>
          <p className="max-w-md text-sm text-[#577370]">
            Built for engineering labs, graduation capstones, and weekend
            breadboard experiments.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-[#dce7e5] bg-white p-6 shadow-xs transition hover:border-[#9ccbc6]"
            >
              <span className="inline-grid h-9 w-9 place-items-center rounded-xl bg-[#dff2ef] font-heading text-xs font-bold text-[#07786e]">
                {item.step}
              </span>
              <h2 className="mt-4 text-base font-bold text-[#163b37]">
                {item.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#577370]">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Components Preview */}
      <section className="mx-auto max-w-6xl px-6 pb-14 sm:px-10">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="eyebrow text-[#07786e]!">Live catalog</span>
            <h2 className="text-2xl font-bold tracking-tight text-[#102b29] sm:text-3xl">
              Fresh on the Marketplace
            </h2>
          </div>
          <Link
            href="/marketplace"
            className="text-sm font-bold text-[#079f91] transition hover:text-[#087e73] hover:underline"
          >
            View all listings →
          </Link>
        </div>

        <div className="listing-grid">
          {featuredListings.map((item) => (
            <Listing
              key={item.id}
              item={item}
              isFavorite={favorites.includes(String(item.id))}
              onToggleFavorite={toggleFavorite}
            />
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold text-[#68807d]">
            Browse categories:
          </span>
          {COMPONENT_CATEGORIES.map((category) => (
            <Link
              key={category}
              href="/marketplace"
              className="rounded-lg border border-[#d6e3e1] bg-white px-3 py-1.5 text-xs font-semibold text-[#355653] transition hover:border-[#079f91] hover:bg-[#e9f4f2] hover:text-[#087a70]"
            >
              {category}
            </Link>
          ))}
        </div>
      </section>

      {/* Community CTA Banner */}
      <section
        id="community"
        className="mx-auto max-w-6xl px-6 pb-14 sm:px-10"
      >
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-[#079f91] p-8 text-white shadow-sm md:flex-row md:items-center md:p-10">
          <div className="max-w-xl">
            <span className="eyebrow">Student community</span>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Finished your lab project?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/85">
              Don&apos;t leave working boards, sensors, and tools sitting in a
              drawer. List your components in TL and fund your next build.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/sell"
              className="rounded-xl bg-[#c9ff75] px-5 py-3 font-heading text-sm font-bold text-[#075d55] shadow-sm transition hover:bg-[#d8ff9e]"
            >
              Sell a Component
            </Link>
            <Link
              href="/marketplace"
              className="rounded-xl border border-white/35 bg-white/10 px-5 py-3 font-heading text-sm font-semibold text-white transition hover:bg-white/20"
            >
              Browse Catalog
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#dce7e5] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-[#68807d] sm:px-10">
          <div className="flex items-center gap-2 font-semibold text-[#163b37]">
            <span>Electrade</span>
            <span>·</span>
            <span className="font-normal text-[#68807d]">
              Giving good components a second circuit.
            </span>
          </div>
          <div className="flex items-center gap-5 font-semibold">
            <Link href="/marketplace" className="hover:text-[#079f91]">
              Marketplace
            </Link>
            <Link href="/what-is-electrade" className="hover:text-[#079f91]">
              What is Electrade
            </Link>
            <Link href="/sell" className="hover:text-[#079f91]">
              Sell
            </Link>
            <Link href="/favourites" className="hover:text-[#079f91]">
              Favourites
            </Link>
          </div>
        </div>
      </footer>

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
