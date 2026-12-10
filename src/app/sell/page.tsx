"use client";

import {
  ChangeEvent,
  DragEvent,
  FormEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthModal from "@/components/AuthModal";
import { useAuth } from "@/context/AuthContext";
import {
  COMPONENT_CATEGORIES,
  COMPONENT_CONDITIONS,
  ComponentCondition,
} from "@/data/listings";
import {
  isCloudinaryConfigured,
  uploadImageToCloudinary,
} from "@/lib/cloudinary";
import { isFirebaseConfigured } from "@/lib/firebase";
import { compressImageFile } from "@/lib/imageCompression";
import { createListing } from "@/lib/listings";

const MAX_IMAGES = 3;
const MAX_TITLE_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 1000;

interface SelectedPhoto {
  id: string;
  file: File;
  previewUrl: string;
}

export default function SellPage() {
  const router = useRouter();
  const { user, loading, favorites } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photosRef = useRef<SelectedPhoto[]>([]);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [compressing, setCompressing] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [condition, setCondition] = useState<ComponentCondition | "">("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [ownershipConfirmed, setOwnershipConfirmed] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    return () => {
      photosRef.current.forEach((photo) => {
        URL.revokeObjectURL(photo.previewUrl);
      });
    };
  }, []);

  const missingEnvVars: string[] = [];
  if (!isFirebaseConfigured) {
    missingEnvVars.push(
      "NEXT_PUBLIC_FIREBASE_API_KEY",
      "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
      "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
      "NEXT_PUBLIC_FIREBASE_APP_ID"
    );
  }
  if (!isCloudinaryConfigured) {
    missingEnvVars.push(
      "NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME",
      "NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET"
    );
  }

  async function processSelectedFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    setError(null);
    const remainingSlots = MAX_IMAGES - photos.length;
    if (remainingSlots <= 0) {
      setError(`You can upload at most ${MAX_IMAGES} images.`);
      return;
    }

    const filesToProcess = incoming.slice(0, remainingSlots);
    if (incoming.length > remainingSlots) {
      setError(
        `Only ${remainingSlots} more image${remainingSlots === 1 ? "" : "s"} can be added (max ${MAX_IMAGES}).`
      );
    }

    setCompressing(true);
    try {
      const processed: SelectedPhoto[] = [];
      for (const file of filesToProcess) {
        const result = await compressImageFile(file);
        processed.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file: result.file,
          previewUrl: URL.createObjectURL(result.file),
        });
      }
      setPhotos((prev) => [...prev, ...processed].slice(0, MAX_IMAGES));
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not process selected image.";
      setError(message);
    } finally {
      setCompressing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) {
      void processSelectedFiles(event.target.files);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragActive(false);
    if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      void processSelectedFiles(event.dataTransfer.files);
    }
  }

  function removePhoto(id: string) {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((p) => p.id !== id);
    });
  }

  function makeCover(index: number) {
    if (index <= 0 || index >= photos.length) return;
    setPhotos((prev) => {
      const next = [...prev];
      const [chosen] = next.splice(index, 1);
      next.unshift(chosen);
      return next;
    });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    if (photos.length < 1) {
      setError("Please upload at least 1 photo of your component.");
      return;
    }

    if (photos.length > MAX_IMAGES) {
      setError(`You can upload up to ${MAX_IMAGES} photos.`);
      return;
    }

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Please enter a product name.");
      return;
    }

    if (!category) {
      setError("Please select a component category.");
      return;
    }

    if (!condition) {
      setError("Please select the condition of your component.");
      return;
    }

    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setError("Please enter a valid price in TL greater than 0.");
      return;
    }

    const trimmedDescription = description.trim();
    if (!trimmedDescription) {
      setError("Please write a short description of your component.");
      return;
    }

    if (!ownershipConfirmed) {
      setError(
        "You must confirm that this component is your own property before listing."
      );
      return;
    }

    setSubmitting(true);
    try {
      const uploadedUrls: string[] = [];
      const uploadedPublicIds: string[] = [];
      for (let index = 0; index < photos.length; index += 1) {
        setStatusText(`Uploading images (${index + 1}/${photos.length})...`);
        const uploaded = await uploadImageToCloudinary(photos[index].file);
        uploadedUrls.push(uploaded.secureUrl);
        uploadedPublicIds.push(uploaded.publicId);
      }

      setStatusText("Publishing listing...");
      const timeoutPromise = new Promise<never>((_, reject) => {
        window.setTimeout(() => {
          reject(
            new Error(
              "Publishing timed out. Please check your internet connection and Firestore rules, then try again."
            )
          );
        }, 15000);
      });

      await Promise.race([
        createListing({
          title: trimmedTitle,
          category,
          condition,
          price: Math.round(numericPrice * 100) / 100,
          description: trimmedDescription,
          images: uploadedUrls,
          imagePublicIds: uploadedPublicIds,
          sellerId: user.uid,
          sellerEmail: user.email,
        }),
        timeoutPromise,
      ]);

      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(
          "electrade_flash_notice",
          `"${trimmedTitle}" is now live on the marketplace!`
        );
      }

      router.push("/marketplace");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to publish listing.";
      setError(message);
    } finally {
      setSubmitting(false);
      setStatusText(null);
    }
  }

  const selectedConditionInfo = COMPONENT_CONDITIONS.find(
    (item) => item.value === condition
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
          <Link href="/marketplace">Marketplace</Link>
          <Link href="/what-is-electrade">What is Electrade</Link>
        </div>
        <div className="nav-actions">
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

      <section className="mx-auto max-w-3xl px-6 py-10">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              Sell a Component
            </h1>
            <p className="mt-1 text-sm text-[#577370]">
              Pass along spare parts, boards, and tools to fellow AGU students.
            </p>
          </div>
          <Link
            href="/marketplace"
            className="rounded-xl border border-[#14b8a6]/30 bg-white px-4 py-2 text-sm font-medium text-[#102b29] transition hover:bg-[#14b8a6]/10"
          >
            ← Back to Marketplace
          </Link>
        </div>

        {missingEnvVars.length > 0 && (
          <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
            <p className="font-semibold">
              Environment setup needed before publishing:
            </p>
            <p className="mt-1 text-amber-900">
              Add the following variables to <code>.env.local</code>:
            </p>
            <ul className="mt-2 list-disc space-y-0.5 pl-5 font-mono text-[11px]">
              {missingEnvVars.map((key) => (
                <li key={key}>{key}</li>
              ))}
            </ul>
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-[#14b8a6]/25 bg-white p-8 text-center text-sm text-[#577370] shadow-xs">
            Checking your session...
          </div>
        ) : !user ? (
          <div className="rounded-2xl border border-[#14b8a6]/25 bg-white p-8 text-center shadow-xs">
            <h2 className="text-lg font-semibold">
              Sign in to sell a component
            </h2>
            <p className="mt-2 text-sm text-zinc-600">
              Only verified AGU students can list components on Electrade.
            </p>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="mt-4 rounded-xl bg-[#079f91] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#087e73]"
            >
              Sign In with @agu.edu.tr
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-6 rounded-2xl border border-[#dce7e5] bg-white p-6 shadow-xs sm:p-8"
            noValidate
          >
            {/* 1. Photos */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-sm font-semibold text-[#102b29]">
                  Component Photos <span className="text-[#079f91]">*</span>
                </label>
                <span className="text-xs font-medium text-[#68807d]">
                  {photos.length} / {MAX_IMAGES} photos (min 1)
                </span>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`rounded-xl border-2 border-dashed p-5 text-center transition ${
                  dragActive
                    ? "border-[#079f91] bg-[#e9f4f2]"
                    : "border-[#cfe0dd] bg-[#f9fcfb] hover:border-[#079f91]/70"
                }`}
              >
                <input
                  ref={fileInputRef}
                  id="component-photos"
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={photos.length >= MAX_IMAGES || compressing || submitting}
                  onChange={handleFileInputChange}
                  className="sr-only"
                />
                <div className="flex flex-col items-center gap-2">
                  <div className="grid h-10 w-10 place-items-center rounded-full bg-[#dff2ef] text-[#07786e]">
                    <svg
                      width={20}
                      height={20}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                  </div>
                  <p className="text-sm font-medium text-[#163b37]">
                    {compressing
                      ? "Processing images..."
                      : photos.length >= MAX_IMAGES
                        ? "Maximum of 3 photos reached"
                        : "Drag & drop photos here, or browse"}
                  </p>
                  <p className="text-xs text-[#7b918f]">
                    JPG, PNG, or WebP (up to 3 photos)
                  </p>
                  <button
                    type="button"
                    disabled={
                      photos.length >= MAX_IMAGES || compressing || submitting
                    }
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-1 rounded-lg border border-[#079f91]/40 bg-white px-4 py-1.5 text-xs font-semibold text-[#07786e] transition hover:bg-[#e9f4f2] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Choose Images
                  </button>
                </div>
              </div>

              {photos.length > 0 && (
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {photos.map((photo, index) => (
                    <div
                      key={photo.id}
                      className="overflow-hidden rounded-xl border border-[#dce7e5] bg-[#f9fcfb]"
                    >
                      <div className="relative aspect-4/3 w-full bg-[#e5eeec]">
                        <Image
                          src={photo.previewUrl}
                          alt={`Component preview ${index + 1}`}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                        {index === 0 && (
                          <span className="absolute left-2 top-2 rounded-md bg-[#c9ff75] px-2 py-0.5 text-[10px] font-bold text-[#075d55] shadow-xs">
                            Cover
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => removePhoto(photo.id)}
                          disabled={submitting}
                          aria-label={`Remove photo ${index + 1}`}
                          className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-black/65 text-xs font-bold text-white transition hover:bg-black"
                        >
                          ✕
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2 px-2.5 py-2 text-[11px] text-[#577370]">
                        <span className="truncate font-medium">
                          {index === 0 ? "Cover photo" : `Photo ${index + 1}`}
                        </span>
                        {index !== 0 && (
                          <button
                            type="button"
                            onClick={() => makeCover(index)}
                            disabled={submitting}
                            className="shrink-0 font-semibold text-[#079f91] hover:underline"
                          >
                            Set cover
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Product Name */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="product-name"
                  className="text-sm font-semibold text-[#102b29]"
                >
                  Product Name <span className="text-[#079f91]">*</span>
                </label>
                <span className="text-xs text-[#7b918f]">
                  {title.length}/{MAX_TITLE_LENGTH}
                </span>
              </div>
              <input
                id="product-name"
                type="text"
                required
                maxLength={MAX_TITLE_LENGTH}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={submitting}
                placeholder="e.g. STM32 Nucleo-F446RE, DHT22 Sensor Pack, Breadboard 830pts"
                className="w-full rounded-xl border border-[#cfe0dd] bg-white px-3.5 py-2.5 text-sm text-[#102b29] placeholder:text-[#8ca19f] outline-none transition focus:border-[#079f91] focus:ring-2 focus:ring-[#c9ff75]/60"
              />
            </div>

            {/* 3. Category & Condition */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="component-category"
                  className="mb-1.5 block text-sm font-semibold text-[#102b29]"
                >
                  Category <span className="text-[#079f91]">*</span>
                </label>
                <select
                  id="component-category"
                  required
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  disabled={submitting}
                  className="w-full rounded-xl border border-[#cfe0dd] bg-white px-3.5 py-2.5 text-sm text-[#102b29] outline-none transition focus:border-[#079f91] focus:ring-2 focus:ring-[#c9ff75]/60"
                >
                  <option value="" disabled>
                    Select a category
                  </option>
                  {COMPONENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="component-condition"
                  className="mb-1.5 block text-sm font-semibold text-[#102b29]"
                >
                  Condition <span className="text-[#079f91]">*</span>
                </label>
                <select
                  id="component-condition"
                  required
                  value={condition}
                  onChange={(e) =>
                    setCondition(e.target.value as ComponentCondition)
                  }
                  disabled={submitting}
                  className="w-full rounded-xl border border-[#cfe0dd] bg-white px-3.5 py-2.5 text-sm text-[#102b29] outline-none transition focus:border-[#079f91] focus:ring-2 focus:ring-[#c9ff75]/60"
                >
                  <option value="" disabled>
                    Select condition
                  </option>
                  {COMPONENT_CONDITIONS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
                {selectedConditionInfo && (
                  <p className="mt-1 text-xs text-[#68807d]">
                    {selectedConditionInfo.helper}
                  </p>
                )}
              </div>
            </div>

            {/* 4. Price (TL) + Avg Price Widget */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-start">
              <div>
                <label
                  htmlFor="component-price"
                  className="mb-1.5 block text-sm font-semibold text-[#102b29]"
                >
                  Price (TL) <span className="text-[#079f91]">*</span>
                </label>
                <div className="flex items-center overflow-hidden rounded-xl border border-[#cfe0dd] bg-white focus-within:border-[#079f91] focus-within:ring-2 focus-within:ring-[#c9ff75]/60">
                  <span className="border-r border-[#e2ecea] bg-[#f4faf9] px-3.5 py-2.5 text-sm font-bold text-[#07786e]">
                    ₺
                  </span>
                  <input
                    id="component-price"
                    type="number"
                    required
                    min="1"
                    step="any"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    disabled={submitting}
                    placeholder="250"
                    className="w-full bg-transparent px-3.5 py-2.5 text-sm text-[#102b29] placeholder:text-[#8ca19f] outline-none"
                  />
                  <span className="pr-3.5 text-xs font-semibold text-[#68807d]">
                    TL
                  </span>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#102b29]">
                    <svg
                      width={15}
                      height={15}
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      className="shrink-0 text-[#079f91]"
                      aria-hidden="true"
                    >
                      <path d="M12 2L14.3 9.7L22 12L14.3 14.3L12 22L9.7 14.3L2 12L9.7 9.7L12 2Z" />
                    </svg>
                    Avg price of this component
                  </span>
                  <span className="rounded-full bg-[#c9ff75] px-2 py-0.5 text-[10px] font-bold text-[#075d55]">
                    Coming soon
                  </span>
                </div>
                <div
                  aria-label="Average price of this component coming soon"
                  className="flex items-center overflow-hidden rounded-xl border border-[#cfe0dd] bg-[#f4faf9]"
                >
                  <span className="border-r border-[#e2ecea] bg-[#eaf4f2] px-3.5 py-2.5 text-sm font-bold text-[#07786e]">
                    ₺
                  </span>
                  <span className="w-full px-3.5 py-2.5 text-sm font-semibold text-[#07786e]">
                    —
                  </span>
                  <span className="pr-3.5 text-xs font-semibold text-[#68807d]">
                    TL
                  </span>
                </div>
              </div>
            </div>

            {/* 5. Description */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="component-description"
                  className="text-sm font-semibold text-[#102b29]"
                >
                  Description <span className="text-[#079f91]">*</span>
                </label>
                <span className="text-xs text-[#7b918f]">
                  {description.length}/{MAX_DESCRIPTION_LENGTH}
                </span>
              </div>
              <textarea
                id="component-description"
                required
                rows={4}
                maxLength={MAX_DESCRIPTION_LENGTH}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={submitting}
                placeholder="Describe specs, included headers/cables, any wear or defects, and where on campus you can hand it off..."
                className="w-full resize-y rounded-xl border border-[#cfe0dd] bg-white px-3.5 py-2.5 text-sm text-[#102b29] placeholder:text-[#8ca19f] outline-none transition focus:border-[#079f91] focus:ring-2 focus:ring-[#c9ff75]/60"
              />
            </div>

            {/* 6. Ownership Confirmation */}
            <label
              htmlFor="ownership-confirm"
              className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#cfe0dd] bg-[#f9fcfb] p-4 transition hover:border-[#079f91]/60"
            >
              <input
                id="ownership-confirm"
                type="checkbox"
                checked={ownershipConfirmed}
                onChange={(e) => setOwnershipConfirmed(e.target.checked)}
                disabled={submitting}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#079f91]"
              />
              <span className="text-xs leading-relaxed font-medium text-[#163b37]">
                This component is my own property, I didn&apos;t take it from a
                lab or steal it from anybody.{" "}
                <span className="text-[#079f91]">*</span>
              </span>
            </label>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
              >
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#e5efed] pt-4">
              <Link
                href="/marketplace"
                className="rounded-xl border border-[#cfe0dd] bg-white px-5 py-2.5 text-sm font-semibold text-[#355653] transition hover:bg-[#f4faf9]"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={submitting || compressing}
                className="rounded-xl bg-[#079f91] px-6 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#087e73] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {submitting
                  ? statusText || "Publishing..."
                  : "Publish Component"}
              </button>
            </div>
          </form>
        )}
      </section>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        promptMessage="Sign in with your @agu.edu.tr account to list a component."
      />
    </main>
  );
}
