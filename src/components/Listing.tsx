import Image from "next/image";
import Link from "next/link";
import { ListingItem } from "@/data/listings";

interface ListingProps {
  item: ListingItem;
  isFavorite: boolean;
  onToggleFavorite: (id: string | number) => void;
}

export default function Listing({
  item,
  isFavorite,
  onToggleFavorite,
}: ListingProps) {
  const detailHref = `/marketplace/${encodeURIComponent(String(item.id))}`;

  return (
    <article className="listing-card">
      <Link href={detailHref} className="product-image-wrap block">
        <Image
          src={item.image}
          alt={item.title}
          fill
          sizes="(max-width: 560px) 100vw, (max-width: 800px) 50vw, (max-width: 1100px) 33vw, 25vw"
          className="object-cover"
          style={{ objectPosition: item.imagePosition || "center" }}
        />
        <span
          className={`condition ${
            item.condition === "New"
              ? "new"
              : item.condition === "Not working / For parts"
                ? "not-working"
                : ""
          }`}
        >
          {item.condition === "New" && (
            <svg
              width={10}
              height={10}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m5 12 4 4L19 6" />
            </svg>
          )}
          {item.condition === "Not working / For parts"
            ? "For parts"
            : item.condition}
        </span>
      </Link>

      <div className="listing-details">
        <div className="title-row">
          <h2>
            <Link href={detailHref} className="hover:text-[#079f91] transition-colors">
              {item.title}
            </Link>
          </h2>
          <button
            type="button"
            className={isFavorite ? "card-heart saved" : "card-heart"}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onToggleFavorite(item.id);
            }}
            aria-label={
              isFavorite
                ? `Remove ${item.title} from saved items`
                : `Save ${item.title}`
            }
          >
            <svg
              width={15}
              height={15}
              viewBox="0 0 24 24"
              fill={isFavorite ? "currentColor" : "none"}
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5a5.5 5.5 0 0 0 1-8.9Z" />
            </svg>
          </button>
        </div>

        <span className="category">{item.category}</span>

        <Link href={detailHref} className="card-footer">
          <div className="seller-avatar">{item.seller.charAt(0)}</div>
          <div className="seller">
            <span>{item.seller}</span>
            <small>{item.grade}</small>
          </div>
          <strong>
            {item.currency === "TL" ? `₺${item.price}` : `$${item.price}`}
          </strong>
        </Link>
      </div>
    </article>
  );
}
