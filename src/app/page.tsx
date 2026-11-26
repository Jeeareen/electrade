"use client";

import { useState, useMemo, FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import Listing from "@/components/Listing";
import AuthModal from "@/components/AuthModal";
import { useAuth } from "@/context/AuthContext";
import { initialListings } from "@/data/listings";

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

const CATEGORIES = ["All items", "Microcontrollers", "Sensors", "Components", "Tools"];

export default function Home() {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All items");
  const [sort, setSort] = useState("Newest");
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState("");

  const visibleListings = useMemo(() => {
    const filtered = initialListings.filter((item) => {
      const matchesSearch = `${item.title} ${item.category}`
        .toLowerCase()
        .includes(query.toLowerCase());
      const matchesCategory =
        activeCategory === "All items" || item.category === activeCategory;
      return matchesSearch && matchesCategory;
    });

    return [...filtered].sort((a, b) => {
      if (sort === "Price: low") return a.price - b.price;
      if (sort === "Price: high") return b.price - a.price;
      return a.id - b.id;
    });
  }, [activeCategory, query, sort]);

  function handleSell(event: FormEvent) {
    event.preventDefault();
    setNotice("Listing flow ready — add your component details next.");
    window.setTimeout(() => setNotice(""), 3200);
  }

  const { user, signOut, favorites, toggleFavorite: toggleAuthFavorite } =
    useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authPrompt, setAuthPrompt] = useState<string | null>(null);

  async function toggleFavorite(id: number) {
    const allowed = await toggleAuthFavorite(id);
    if (!allowed) {
      setAuthPrompt("Please sign in to add components to your favourites.");
      setAuthModalOpen(true);
    }
  }

  return (
    <main className="min-h-screen bg-[#f6faf9] text-[#102b29]">
      {/* Figma Navbar */}
      <nav className="navbar">
        <a className="brand" href="#" aria-label="Electrade home">
          <Image
            src="/component.svg"
            alt="Electrade logo"
            width={32}
            height={32}
            className="w-8 h-8 object-contain invert brightness-0"
            priority
          />
          Electrade
        </a>
        <div className="nav-links" aria-label="Main navigation">
          <a className="active" href="#marketplace">
            Marketplace
          </a>
          <a href="#how-it-works">How it works</a>
          <a href="#community">Community</a>
        </div>
        <div className="nav-actions">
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
            <button
              type="button"
              className="profile-button flex-row! items-center! gap-2! rounded-xl! px-3! w-auto!"
              title={`Signed in as ${user.email}`}
              aria-label={`Signed in as ${user.email}`}
            >
              <Icon name="user" size={17} />
              <span className="text-xs font-medium max-w-[120px] truncate">
                {user.email?.split("@")[0]}
              </span>
            </button>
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
          <button type="button" className="sell-button" onClick={handleSell}>
            <Icon name="plus" size={17} /> Sell a component
          </button>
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

        {visibleListings.length > 0 ? (
          <div className="listing-grid">
            {visibleListings.map((item) => (
              <Listing
                key={item.id}
                item={item}
                isFavorite={favorites.includes(item.id)}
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
          <p>Giving good components a second circuit.</p>
          <div className="pagination" aria-label="Pagination">
            <button
              type="button"
              className="prev"
              disabled={page === 1}
              onClick={() => setPage(Math.max(1, page - 1))}
            >
              <Icon name="arrow" size={16} /> Previous
            </button>
            {[1, 2, 3, 4].map((number) => (
              <button
                type="button"
                key={number}
                className={page === number ? "current" : ""}
                onClick={() => setPage(number)}
              >
                {number}
              </button>
            ))}
            <button
              type="button"
              className="next"
              onClick={() => setPage(Math.min(4, page + 1))}
            >
              Next <Icon name="arrow" size={16} />
            </button>
          </div>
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
