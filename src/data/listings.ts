export const COMPONENT_CATEGORIES = [
  "Microcontrollers",
  "Sensors",
  "Components",
  "Modules",
  "Motors",
  "Displays",
  "Prototyping",
  "Computing",
  "Power & Batteries",
  "Cables & Connectors",
  "Tools",
  "Other",
] as const;

export type ComponentCategory = (typeof COMPONENT_CATEGORIES)[number];

export const COMPONENT_CONDITIONS = [
  {
    value: "New",
    label: "New (Unused / Sealed)",
    helper: "Unopened or brand new with no signs of use",
  },
  {
    value: "Like new",
    label: "Like new (Barely used, works perfectly)",
    helper: "Tested or lightly used on a breadboard, flawless",
  },
  {
    value: "Used - Good",
    label: "Used — Good (Normal wear, fully working)",
    helper: "Used in a project, minor cosmetic wear, 100% functional",
  },
  {
    value: "Used - Fair",
    label: "Used — Fair (Visible wear, minor issues)",
    helper: "Noticeable wear, bent pins, or minor quirks noted below",
  },
  {
    value: "Not working / For parts",
    label: "Not working / For parts",
    helper: "Faulty or untested — sold for repair or salvage",
  },
] as const;

export type ComponentCondition =
  | (typeof COMPONENT_CONDITIONS)[number]["value"]
  | "Good";

export interface ListingItem {
  id: string | number;
  title: string;
  category: string;
  price: number;
  currency?: "TL" | "USD";
  condition: ComponentCondition;
  description?: string;
  seller: string;
  sellerId?: string;
  sellerEmail?: string | null;
  grade: string;
  image: string;
  images?: string[];
  imagePublicIds?: string[];
  imagePosition?: string;
  ownershipConfirmed?: boolean;
  status?: "active" | "sold";
  buyerId?: string | null;
  createdAt?: number;
}

