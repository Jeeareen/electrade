"use client";

import { useState, useMemo, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import Listing from "@/components/Listing";
import AuthModal from "@/components/AuthModal";
import { useAuth } from "@/context/AuthContext";
import { ListingItem } from "@/data/listings";
import { subscribeToListings } from "@/lib/listings";

function Icon({
  name,
  size = 18,
}: {
  name: "search" | "heart" | "plus" | "sliders" | "arrow" | "user" | "check";
  size?: number;
}) {
  const paths = {
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    heart: (
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5a5.5 5.5 0 0 0 1-8.9Z" />
    ),
    plus: (
      <>
        <path d="M12 5v14M5 12h14" />
      </>
    ),
    sliders: (
      <>
        <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
        <circle cx="16" cy="7" r="2" />
        <circle cx="8" cy="17" r="2" />
      </>
    ),
    arrow: (
      <>
        <path d="m9 18 6-6-6-6" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

const CATEGORIES = [
  "All items",
  "Microcontrollers",
  "Sensors",
  "Components",
  "Tools",
  "Other",
];

const ITEMS_PER_PAGE = 12;

export default function MarketplacePage() {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All items");
  const [sort, setSort] = useState("Newest");
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState("");
  const [firestoreListings, setFirestoreListings] = useState<ListingItem[]>([]);

  useEffect(() => {
    const unsubscribe = subscribeToListings((items) => {
      setFirestoreListings(items);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const flash = window.sessionStorage.getItem("electrade_flash_notice");
    if (!flash) return;
    window.sessionStorage.removeItem("electrade_flash_notice");
    const showTimer = window.setTimeout(() => setNotice(flash), 0);
    const hideTimer = window.setTimeout(() => setNotice(""), 4200);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  const allListings = useMemo(
    () => firestoreListings.filter((item) => item.status !== "sold"),
    [firestoreListings]
  );

  const visibleListings = useMemo(() => {
    const filtered = allListings.filter((item) => {
      const matchesSearch = `${item.title} ${item.category}`
        .toLowerCase()
        .includes(query.toLowerCase());
      const matchesCategory =
        activeCategory === "All items" || item.category === activeCategory;
      return matchesSearch && matchesCategory;
    });

    if (sort === "Price: low") {
      return [...filtered].sort((a, b) => a.price - b.price);
    }
    if (sort === "Price: high") {
      return [...filtered].sort((a, b) => b.price - a.price);
    }
    return filtered;
  }, [activeCategory, allListings, query, sort]);

  const totalPages = Math.max(
    1,
    Math.ceil(visibleListings.length / ITEMS_PER_PAGE)
  );
  const currentPage = Math.min(page, totalPages);
  const paginatedListings = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return visibleListings.slice(start, start + ITEMS_PER_PAGE);
  }, [currentPage, visibleListings]);
  const pageNumbers = useMemo(
    () => Array.from({ length: totalPages }, (_, index) => index + 1),
    [totalPages]
  );

  const { user, favorites, hasUnreadMessages, hasUnreadNotifications, toggleFavorite: toggleAuthFavorite } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authPrompt, setAuthPrompt] = useState<string | null>(null);

  async function toggleFavorite(id: string | number) {
    const allowed = await toggleAuthFavorite(id);
    if (!allowed) {
      setAuthPrompt("Please sign in to add components to your favourites.");
      setAuthModalOpen(true);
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
            <Icon name="heart" size={19} />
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
              <Icon name="user" size={17} />
            </Link>
          ) : (
            <button
              type="button"
              className="profile-button"
              onClick={() => setAuthModalOpen(true)}
              aria-label="Sign in or sign up"
              title="Sign in or sign up"
            >
              <Icon name="user" size={17} />
            </button>
          )}
          <Link href="/sell" className="sell-button">
            <Icon name="plus" size={17} /> Sell a component
          </Link>
        </div>
      </nav>

      {/* Header Banner */}
      <section className="market-header" id="marketplace">
        <div>
          <span className="eyebrow">Student-to-student marketplace</span>
          <h1>Build more. Waste less.</h1>
          <p>Quality electronics from students who have already built the project.</p>
        </div>
        <form className="search-box" onSubmit={(event) => event.preventDefault()}>
          <Icon name="search" size={20} />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search boards, sensors, tools..."
            aria-label="Search listings"
          />
          <kbd>⌘ K</kbd>
        </form>
      </section>

      {/* Catalog & Grid */}
      <section className="catalog">
        <div className="toolbar">
          <div className="category-tabs" aria-label="Listing categories">
            {CATEGORIES.map((category) => (
              <button
                type="button"
                className={activeCategory === category ? "selected" : ""}
                key={category}
                onClick={() => {
                  setActiveCategory(category);
                  setPage(1);
                }}
              >
                {category}
              </button>
            ))}
          </div>
          <div className="results-tools">
            <span>{visibleListings.length} listings</span>
            <label className="sort-select">
              <span className="sr-only">Sort listings</span>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
              >
                <option>Newest</option>
                <option>Price: low</option>
                <option>Price: high</option>
              </select>
            </label>
            <button type="button" className="filter-button">
              <Icon name="sliders" size={16} /> Filters
            </button>
          </div>
        </div>

        {paginatedListings.length > 0 ? (
          <div className="listing-grid">
            {paginatedListings.map((item) => (
              <Listing
                key={item.id}
                item={item}
                isFavorite={favorites.includes(String(item.id))}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <span>No matching components</span>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveCategory("All items");
              }}
            >
              Clear filters
            </button>
          </div>
        )}

        <div className="catalog-footer">
          {visibleListings.length > 0 && (
            <div className="pagination" aria-label="Pagination">
              <button
                type="button"
                className="prev"
                disabled={currentPage === 1}
                onClick={() => setPage(Math.max(1, currentPage - 1))}
              >
                <Icon name="arrow" size={16} /> Previous
              </button>
              {pageNumbers.map((number) => (
                <button
                  type="button"
                  key={number}
                  className={currentPage === number ? "current" : ""}
                  onClick={() => setPage(number)}
                >
                  {number}
                </button>
              ))}
              <button
                type="button"
                className="next"
                disabled={currentPage >= totalPages}
                onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
              >
                Next <Icon name="arrow" size={16} />
              </button>
            </div>
          )}
          <p>Giving good components a second circuit.</p>
        </div>
      </section>

      {notice && (
        <div className="toast" role="status">
          <Icon name="check" size={17} />
          {notice}
        </div>
      )}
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
