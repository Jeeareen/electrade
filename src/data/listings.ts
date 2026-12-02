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

export const sampleImages = [
  "https://images.unsplash.com/photo-1555664424-778a1e5e1b48?auto=format&fit=crop&w=500&q=82",
  "https://images.unsplash.com/photo-1603732551658-5fabbafa84eb?auto=format&fit=crop&w=500&q=82",
  "https://images.unsplash.com/photo-1577962144759-8dec6b55c952?auto=format&fit=crop&w=500&q=82",
  "https://images.unsplash.com/photo-1586920740199-47ce35183cfd?auto=format&fit=crop&w=500&q=82",
  "https://images.unsplash.com/photo-1577976655502-85300c5ca2cb?auto=format&fit=crop&w=500&q=82",
  "https://images.unsplash.com/photo-1631378297854-185cff6b0986?auto=format&fit=crop&w=500&q=82",
  "https://images.unsplash.com/photo-1610878785620-3ab2d3a2ae7b?auto=format&fit=crop&w=500&q=82",
  "https://images.unsplash.com/photo-1553408226-42ecf81a214c?auto=format&fit=crop&w=500&q=82",
];

export const initialListings: ListingItem[] = [
  {
    id: 1,
    title: "Arduino Uno R3",
    category: "Microcontrollers",
    price: 12,
    condition: "Like new",
    seller: "Maya K.",
    grade: "4th year",
    image: sampleImages[0],
  },
  {
    id: 2,
    title: "ESP32 Dev Board",
    category: "Microcontrollers",
    price: 8,
    condition: "Good",
    seller: "Alex R.",
    grade: "3rd year",
    image: sampleImages[1],
  },
  {
    id: 3,
    title: "Jumper Wire Kit",
    category: "Prototyping",
    price: 5,
    condition: "Like new",
    seller: "Nora S.",
    grade: "4th year",
    image: sampleImages[2],
  },
  {
    id: 4,
    title: "Raspberry Pi 4 • 4GB",
    category: "Computing",
    price: 42,
    condition: "Good",
    seller: "Leo M.",
    grade: "Graduate",
    image: sampleImages[3],
  },
  {
    id: 5,
    title: "Capacitor Assortment",
    category: "Components",
    price: 6,
    condition: "New",
    seller: "Theo B.",
    grade: "3rd year",
    image: sampleImages[4],
  },
  {
    id: 6,
    title: "Ultrasonic Sensor x3",
    category: "Sensors",
    price: 9,
    condition: "Good",
    seller: "Iris T.",
    grade: "4th year",
    image: sampleImages[5],
  },
  {
    id: 7,
    title: "Breadboard Bundle",
    category: "Prototyping",
    price: 7,
    condition: "Like new",
    seller: "Sam P.",
    grade: "3rd year",
    image: sampleImages[2],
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
    image: sampleImages[6],
  },
  {
    id: 9,
    title: "Soldering Iron Kit",
    category: "Tools",
    price: 18,
    condition: "Good",
    seller: "Mina C.",
    grade: "Graduate",
    image: sampleImages[7],
  },
  {
    id: 10,
    title: "Resistor Set • 600pcs",
    category: "Components",
    price: 9,
    condition: "New",
    seller: "Jon E.",
    grade: "3rd year",
    image: sampleImages[4],
  },
  {
    id: 11,
    title: "Arduino Nano x2",
    category: "Microcontrollers",
    price: 11,
    condition: "Like new",
    seller: "Lina W.",
    grade: "4th year",
    image: sampleImages[0],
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
    image: sampleImages[1],
  },
  {
    id: 13,
    title: "Relay Module • 4CH",
    category: "Modules",
    price: 7,
    condition: "Like new",
    seller: "Ava N.",
    grade: "3rd year",
    image: sampleImages[3],
  },
  {
    id: 14,
    title: "Servo Motors x4",
    category: "Motors",
    price: 16,
    condition: "Good",
    seller: "Eli G.",
    grade: "4th year",
    image: sampleImages[6],
  },
  {
    id: 15,
    title: "OLED Display 0.96″",
    category: "Displays",
    price: 7,
    condition: "New",
    seller: "Zoe F.",
    grade: "3rd year",
    image: sampleImages[5],
  },
  {
    id: 16,
    title: "Multimeter DT830B",
    category: "Tools",
    price: 10,
    condition: "Good",
    seller: "Adam J.",
    grade: "4th year",
    image: sampleImages[7],
  },
  {
    id: 17,
    title: "IR Sensor Bundle",
    category: "Sensors",
    price: 8,
    condition: "Like new",
    seller: "Sofia L.",
    grade: "Graduate",
    image: sampleImages[5],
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
    image: sampleImages[6],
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
    image: sampleImages[4],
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
    image: sampleImages[0],
    imagePosition: "center 70%",
  },
];

