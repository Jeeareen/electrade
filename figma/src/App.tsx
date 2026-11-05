import { FormEvent, useMemo, useState } from "react";

type Listing = {
  id: number;
  title: string;
  category: string;
  price: number;
  condition: string;
  seller: string;
  grade: string;
  image: string;
  imagePosition?: string;
};

const images = [
  "https://images.unsplash.com/photo-1555664424-778a1e5e1b48?auto=format&fit=crop&w=500&q=82",
  "https://images.unsplash.com/photo-1603732551658-5fabbafa84eb?auto=format&fit=crop&w=500&q=82",
  "https://images.unsplash.com/photo-1577962144759-8dec6b55c952?auto=format&fit=crop&w=500&q=82",
  "https://images.unsplash.com/photo-1586920740199-47ce35183cfd?auto=format&fit=crop&w=500&q=82",
  "https://images.unsplash.com/photo-1577976655502-85300c5ca2cb?auto=format&fit=crop&w=500&q=82",
  "https://images.unsplash.com/photo-1631378297854-185cff6b0986?auto=format&fit=crop&w=500&q=82",
  "https://images.unsplash.com/photo-1610878785620-3ab2d3a2ae7b?auto=format&fit=crop&w=500&q=82",
  "https://images.unsplash.com/photo-1553408226-42ecf81a214c?auto=format&fit=crop&w=500&q=82",
];

const listings: Listing[] = [
  {
    id: 1,
    title: "Arduino Uno R3",
    category: "Microcontrollers",
    price: 12,
    condition: "Like new",
    seller: "Maya K.",
    grade: "4th year",
    image: images[0],
  },
  {
    id: 2,
    title: "ESP32 Dev Board",
    category: "Microcontrollers",
    price: 8,
    condition: "Good",
    seller: "Alex R.",
    grade: "3rd year",
    image: images[1],
  },
  {
    id: 3,
    title: "Jumper Wire Kit",
    category: "Prototyping",
    price: 5,
    condition: "Like new",
    seller: "Nora S.",
    grade: "4th year",
    image: images[2],
  },
  {
    id: 4,
    title: "Raspberry Pi 4 • 4GB",
    category: "Computing",
    price: 42,
    condition: "Good",
    seller: "Leo M.",
    grade: "Graduate",
    image: images[3],
  },
  {
    id: 5,
    title: "Capacitor Assortment",
    category: "Components",
    price: 6,
    condition: "New",
    seller: "Theo B.",
    grade: "3rd year",
    image: images[4],
  },
  {
    id: 6,
    title: "Ultrasonic Sensor x3",
    category: "Sensors",
    price: 9,
    condition: "Good",
    seller: "Iris T.",
    grade: "4th year",
    image: images[5],
  },
  {
    id: 7,
    title: "Breadboard Bundle",
    category: "Prototyping",
    price: 7,
    condition: "Like new",
    seller: "Sam P.",
    grade: "3rd year",
    image: images[2],
    imagePosition: "center 68%",
  },
  {
    id: 8,
    title: "Motor Driver L298N",
    category: "Modules",
    price: 6,
    condition: "Good",
    seller: "Ravi D.",
    grade: "4th year",
    image: images[6],
  },
  {
    id: 9,
    title: "Soldering Iron Kit",
    category: "Tools",
    price: 18,
    condition: "Good",
    seller: "Mina C.",
    grade: "Graduate",
    image: images[7],
  },
  {
    id: 10,
    title: "Resistor Set • 600pcs",
    category: "Components",
    price: 9,
    condition: "New",
    seller: "Jon E.",
    grade: "3rd year",
    image: images[4],
  },
  {
    id: 11,
    title: "Arduino Nano x2",
    category: "Microcontrollers",
    price: 11,
    condition: "Like new",
    seller: "Lina W.",
    grade: "4th year",
    image: images[0],
    imagePosition: "center 65%",
  },
  {
    id: 12,
    title: "Logic Analyzer",
    category: "Tools",
    price: 14,
    condition: "Good",
    seller: "Owen H.",
    grade: "Graduate",
    image: images[1],
  },
  {
    id: 13,
    title: "Relay Module • 4CH",
    category: "Modules",
    price: 7,
    condition: "Like new",
    seller: "Ava N.",
    grade: "3rd year",
    image: images[3],
  },
  {
    id: 14,
    title: "Servo Motors x4",
    category: "Motors",
    price: 16,
    condition: "Good",
    seller: "Eli G.",
    grade: "4th year",
    image: images[6],
  },
  {
    id: 15,
    title: "OLED Display 0.96″",
    category: "Displays",
    price: 7,
    condition: "New",
    seller: "Zoe F.",
    grade: "3rd year",
    image: images[5],
  },
  {
    id: 16,
    title: "Multimeter DT830B",
    category: "Tools",
    price: 10,
    condition: "Good",
    seller: "Adam J.",
    grade: "4th year",
    image: images[7],
  },
  {
    id: 17,
    title: "IR Sensor Bundle",
    category: "Sensors",
    price: 8,
    condition: "Like new",
    seller: "Sofia L.",
    grade: "Graduate",
    image: images[5],
    imagePosition: "center 70%",
  },
  {
    id: 18,
    title: "DC Motors • 6V x5",
    category: "Motors",
    price: 12,
    condition: "Good",
    seller: "Ben Y.",
    grade: "4th year",
    image: images[6],
    imagePosition: "center 68%",
  },
  {
    id: 19,
    title: "LED Assortment Kit",
    category: "Components",
    price: 5,
    condition: "New",
    seller: "Ana V.",
    grade: "3rd year",
    image: images[4],
    imagePosition: "center 70%",
  },
  {
    id: 20,
    title: "PCB Prototype Pack",
    category: "Prototyping",
    price: 9,
    condition: "Like new",
    seller: "Kai Q.",
    grade: "Graduate",
    image: images[0],
    imagePosition: "center 70%",
  },
];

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

function App() {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All items");
  const [favorites, setFavorites] = useState<number[]>([]);
  const [sort, setSort] = useState("Newest");
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState("");

  const visibleListings = useMemo(() => {
    const filtered = listings.filter((item) => {
      const matchesSearch = `${item.title} ${item.category}`
        .toLowerCase()
        .includes(query.toLowerCase());
      const matchesCategory = activeCategory === "All items" || item.category === activeCategory;
      return matchesSearch && matchesCategory;
    });
    return [...filtered].sort((a, b) => {
      if (sort === "Price: low") return a.price - b.price;
      if (sort === "Price: high") return b.price - a.price;
      return a.id - b.id;
    });
  }, [activeCategory, query, sort]);

  const categories = ["All items", "Microcontrollers", "Sensors", "Components", "Tools"];

  function handleSell(event: FormEvent) {
    event.preventDefault();
    setNotice("Listing flow ready — add your component details next.");
    window.setTimeout(() => setNotice(""), 3200);
  }

  function toggleFavorite(id: number) {
    setFavorites((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  return (
    <main className="min-h-screen bg-[#f6faf9] text-[#102b29]">
      <nav className="navbar">
        <a className="brand" href="#" aria-label="Electrade home">
          <span className="brand-mark">
            <span className="brand-dot" />
          </span>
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
          <button className="icon-button" aria-label={`${favorites.length} saved items`}>
            <Icon name="heart" size={19} />
            {favorites.length > 0 && <span className="favorite-count">{favorites.length}</span>}
          </button>
          <button className="profile-button" aria-label="Open profile">
            <Icon name="user" size={17} />
          </button>
          <button className="sell-button" onClick={handleSell}>
            <Icon name="plus" size={17} /> Sell a component
          </button>
        </div>
      </nav>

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

      <section className="catalog">
        <div className="toolbar">
          <div className="category-tabs" aria-label="Listing categories">
            {categories.map((category) => (
              <button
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
              <select value={sort} onChange={(event) => setSort(event.target.value)}>
                <option>Newest</option>
                <option>Price: low</option>
                <option>Price: high</option>
              </select>
            </label>
            <button className="filter-button">
              <Icon name="sliders" size={16} /> Filters
            </button>
          </div>
        </div>

        {visibleListings.length > 0 ? (
          <div className="listing-grid">
            {visibleListings.map((item) => (
              <article className="listing-card" key={item.id}>
                <div className="product-image-wrap">
                  <img src={item.image} alt="" style={{ objectPosition: item.imagePosition }} />
                  <span className={`condition ${item.condition === "New" ? "new" : ""}`}>
                    {item.condition === "New" && <Icon name="check" size={10} />}
                    {item.condition}
                  </span>
                </div>
                <div className="listing-details">
                  <div className="title-row">
                    <h2>{item.title}</h2>
                    <button
                      className={favorites.includes(item.id) ? "card-heart saved" : "card-heart"}
                      onClick={() => toggleFavorite(item.id)}
                      aria-label={
                        favorites.includes(item.id)
                          ? `Remove ${item.title} from saved items`
                          : `Save ${item.title}`
                      }
                    >
                      <Icon name="heart" size={15} />
                    </button>
                  </div>
                  <span className="category">{item.category}</span>
                  <div className="card-footer">
                    <div className="seller-avatar">{item.seller.charAt(0)}</div>
                    <div className="seller">
                      <span>{item.seller}</span>
                      <small>{item.grade}</small>
                    </div>
                    <strong>${item.price}</strong>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <span>No matching components</span>
            <button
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
              className="prev"
              disabled={page === 1}
              onClick={() => setPage(Math.max(1, page - 1))}
            >
              <Icon name="arrow" size={16} /> Previous
            </button>
            {[1, 2, 3, 4].map((number) => (
              <button
                key={number}
                className={page === number ? "current" : ""}
                onClick={() => setPage(number)}
              >
                {number}
              </button>
            ))}
            <button className="next" onClick={() => setPage(Math.min(4, page + 1))}>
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
    </main>
  );
}

export default App;
