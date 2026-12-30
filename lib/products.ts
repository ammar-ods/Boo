export type ProductCategory = string;

export type SafeZone = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type ProductView = {
  id: string;
  label: string;
  mockup: string;
  safe_zone_bounds: SafeZone;
  wrap?: boolean;
  wrapBounds?: SafeZone & { radius?: number };
};

export type Product = {
  slug: string;
  name: string;
  nameAr: string;
  category: ProductCategory;
  tagline: string;
  taglineAr: string;
  keywords?: string;
  description: string;
  descriptionAr: string;
  specPoints?: { ar: string; en: string }[];
  is_laser_cut: boolean;
  materials: string[];
  colors: string[];
  optionLabel?: { ar: string; en: string };
  optionChoices?: string[];
  optionImages?: Record<string, string>;
  optionPrices?: Record<string, number>;
  defaultMaterial: string;
  canvasWidth: number;
  canvasHeight: number;
  safe_zone_bounds: SafeZone;
  mockup: string;
  accent: "pink" | "orange" | "teal";
  showSafeZone?: boolean;
  archived?: boolean;
  readyToShip?: boolean;
  wrapPreview?: boolean;
  mugPhoto?: string;
  wrapTemplate?: string;
  thumbnail?: string;
  gallery?: string[];
  views?: ProductView[];
  priceEgp: number;
  discounted?: boolean;
  saleEgp?: number;
  discountPercent?: number;
  customizable?: boolean;
  allowImage?: boolean;
  allowText?: boolean;
  askDimensions?: boolean;
};

const MUG_WRAP_BOUNDS = { left: 214, top: 228, width: 330, height: 360, radius: 48 };
export const MUG_WRAP_FLAT = {
  mockup: "/products/mug-wrap-flat.svg",
  productMockup: "/products/thermal-tumbler.jpg",
  safe_zone_bounds: { left: 70, top: 210, width: 660, height: 300 },
  wrapBounds: MUG_WRAP_BOUNDS,
};

export const PRICE_EGP = 100;

export function mugPhotoUrl(product: Product) {
  const src = product.mugPhoto || product.mockup || "";
  if (!src || src.includes("mug-wrap-flat")) return MUG_WRAP_FLAT.productMockup;
  return src;
}

function isLeftoverSeedMockup(product: Product, src: string) {
  if (product.slug === "white-tee") return false;
  return src === "/products/white-tee-front.jpg" || src === "/products/white-tee-back.jpg";
}

function viewPhoto(product: Product, mockup?: string) {
  const src = (mockup || "").trim();
  const thumb = (product.thumbnail || product.gallery?.[0] || "").trim();
  if (isLeftoverSeedMockup(product, src)) return thumb || "";
  if (!src) return thumb || (isLeftoverSeedMockup(product, product.mockup) ? "" : product.mockup) || "";
  if (product.customizable === false && thumb) return thumb;
  return src;
}

export function productViews(product: Product): ProductView[] {
  const wrapAll = Boolean(product.wrapPreview);
  const fallback = viewPhoto(product, product.mockup);
  const raw =
    product.views && product.views.length > 0
      ? product.views
      : [
          {
            id: "front",
            label: wrapAll ? "Wrap" : "Front",
            mockup: fallback,
            safe_zone_bounds: product.safe_zone_bounds,
            wrap: wrapAll,
            wrapBounds: wrapAll ? MUG_WRAP_BOUNDS : undefined,
          },
        ];

  return raw.map((view) => {
    const wrap = Boolean(view.wrap) || wrapAll;
    const mockup = viewPhoto(product, view.mockup);
    if (!wrap) return { ...view, mockup, wrap: false };
    return {
      ...view,
      wrap: true,
      label: view.label || "Wrap",
      mockup: MUG_WRAP_FLAT.mockup,
      safe_zone_bounds: MUG_WRAP_FLAT.safe_zone_bounds,
      wrapBounds: view.wrapBounds ?? MUG_WRAP_FLAT.wrapBounds,
    };
  });
}

export const CATEGORIES: ProductCategory[] = ["apparel", "drinkware", "wood"];

export function normalizeCategoryId(value: string | undefined) {
  const raw = (value || "").trim();
  if (!raw) return "";
  const aliases: Record<string, string> = {
    apparel: "apparel",
    Apparel: "apparel",
    drinkware: "drinkware",
    Drinkware: "drinkware",
    wood: "wood",
    "Laser Cut Wood": "wood",
  };
  if (aliases[raw]) return aliases[raw];
  const ascii = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  if (ascii) return ascii.slice(0, 48);
  return raw
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 48);
}

type PricedProduct = Pick<
  Product,
  | "priceEgp"
  | "discounted"
  | "saleEgp"
  | "discountPercent"
  | "optionPrices"
  | "optionChoices"
  | "optionLabel"
  | "colors"
  | "materials"
  | "defaultMaterial"
>;

export function defaultOption(product: PricedProduct) {
  const choices = productOptions(product as Product).choices;
  const preferred = product.defaultMaterial?.trim();
  if (preferred && choices.includes(preferred)) return preferred;
  return choices[0] || "";
}

export function optionListPrice(product: PricedProduct, choice?: string) {
  const fallback = Math.max(0, Math.round(Number(product.priceEgp) || 0));
  const selected = (choice ?? defaultOption(product)).trim();
  if (!selected) return fallback;
  const raw = product.optionPrices?.[selected];
  const specific = Number(raw);
  if (raw == null || !Number.isFinite(specific) || specific <= 0) return fallback;
  return Math.round(specific);
}

export function sellingPrice(product: PricedProduct, choice?: string) {
  const list = optionListPrice(product, choice);
  if (!product.discounted) return list;
  const percent = Number(product.discountPercent);
  if (percent > 0 && percent < 100) return Math.max(0, Math.round(list * (1 - percent / 100)));
  const base = Math.max(0, Number(product.priceEgp) || 0);
  const sale = Number(product.saleEgp);
  if (sale > 0 && sale < base && list === base) return Math.round(sale);
  if (sale > 0 && sale < base && base > 0) {
    return Math.max(0, Math.round(list * (1 - (base - sale) / base)));
  }
  return list;
}

export function discountPercentOf(product: PricedProduct, choice?: string) {
  const list = optionListPrice(product, choice);
  const sale = sellingPrice(product, choice);
  if (!product.discounted || !list || sale >= list) return 0;
  return Math.min(99, Math.round((1 - sale / list) * 100));
}

export function optionPreview(product: Product, choice?: string) {
  const key = choice || product.defaultMaterial || productOptions(product).choices[0];
  return (key && product.optionImages?.[key]) || "";
}

const SWATCH_COLORS: Record<string, string> = {
  white: "#e8e2d6",
  black: "#2c2c2e",
  navy: "#0a2540",
  charcoal: "#4a4b4d",
  sandstone: "#d4c3a3",
  chalk: "#e5e0d8",
};

const CHOICE_AR: Record<string, string> = {
  white: "أبيض",
  black: "أسود",
  navy: "كحلي",
  charcoal: "فحمي",
  sandstone: "رملي",
  chalk: "طباشيري",
  silver: "فضي",
  "natural pine": "صنوبر طبيعي",
  walnut: "جوز",
  cherry: "كرز",
  standard: "قياسي",
  red: "أحمر",
  blue: "أزرق",
  green: "أخضر",
  pink: "وردي",
  gold: "ذهبي",
  beige: "بيج",
  brown: "بني",
  gray: "رمادي",
  grey: "رمادي",
  yellow: "أصفر",
  orange: "برتقالي",
  purple: "بنفسجي",
  apparel: "ملابس",
  drinkware: "أكواب",
  wood: "خشب",
};

export function localizedChoice(choice: string, locale: string) {
  if (locale !== "ar") return choice;
  return CHOICE_AR[choice.trim().toLowerCase()] || choice;
}

export function optionSwatch(choice: string) {
  const raw = choice.trim();
  if (raw.startsWith("#")) return raw;
  return SWATCH_COLORS[raw.toLowerCase()] || "#c9d0d8";
}

export function productOptions(product: Product) {
  const listed = Array.isArray(product.optionChoices)
    ? product.optionChoices
    : product.colors?.length
      ? product.colors
      : product.materials ?? [];
  return {
    label: {
      ar: product.optionLabel?.ar?.trim() || "اللون",
      en: product.optionLabel?.en?.trim() || "Color",
    },
    choices: listed.map((choice) => String(choice).trim()).filter(Boolean),
  };
}

export const SEED_PRODUCTS: Product[] = [
  {
    slug: "white-tee",
    name: "White Cotton Tee",
    nameAr: "تيشيرت أبيض",
    category: "apparel",
    tagline: "Front and back print on a clean cotton blank.",
    taglineAr: "طباعة أمام وخلف على تيشيرت قطن أبيض.",
    description:
      "Choose a color, then upload artwork on the front and back photos. Price is 100 EGP.",
    descriptionAr:
      "اختار اللون، وبعدين ارفع التصميم على صورة الأمام والخلف. السعر ١٠٠ جنيه.",
    specPoints: [
      { en: "Material: cotton", ar: "الخامة: قطن" },
      { en: "Print: front and back", ar: "الطباعة: أمام وخلف" },
      { en: "Price: 100 EGP", ar: "السعر: ١٠٠ جنيه" },
    ],
    is_laser_cut: false,
    materials: ["White", "Black", "Navy"],
    colors: ["White", "Black", "Navy"],
    optionLabel: { ar: "اللون", en: "Color" },
    optionChoices: ["White", "Black", "Navy"],
    defaultMaterial: "White",
    canvasWidth: 800,
    canvasHeight: 800,
    safe_zone_bounds: { left: 270, top: 210, width: 260, height: 300 },
    mockup: "/products/white-tee-front.jpg",
    accent: "teal",
    priceEgp: PRICE_EGP,
    customizable: true,
    allowImage: true,
    allowText: true,
    views: [
      {
        id: "front",
        label: "Front",
        mockup: "/products/white-tee-front.jpg",
        safe_zone_bounds: { left: 270, top: 210, width: 260, height: 300 },
      },
      {
        id: "back",
        label: "Back",
        mockup: "/products/white-tee-back.jpg",
        safe_zone_bounds: { left: 270, top: 200, width: 260, height: 320 },
      },
    ],
  },
  {
    slug: "thermal-tumbler",
    name: "Thermal Tumbler",
    nameAr: "مج حراري",
    category: "drinkware",
    tagline: "Insulated tumbler with a steel lid.",
    taglineAr: "مج حراري مع غطاء استانلس.",
    description: "Double-wall tumbler. Pick a color and add it to your bag. 100 EGP.",
    descriptionAr: "مج حراري جدار مزدوج. اختار اللون وضيفه للسلة. السعر ١٠٠ جنيه.",
    specPoints: [
      { en: "Material: double-wall steel", ar: "الخامة: استانلس جدار مزدوج" },
      { en: "Lid: steel", ar: "الغطاء: استانلس" },
      { en: "Price: 100 EGP", ar: "السعر: ١٠٠ جنيه" },
    ],
    is_laser_cut: false,
    materials: ["White", "Black", "Silver"],
    colors: ["White", "Black", "Silver"],
    optionLabel: { ar: "اللون", en: "Color" },
    optionChoices: ["White", "Black", "Silver"],
    defaultMaterial: "White",
    canvasWidth: 800,
    canvasHeight: 800,
    safe_zone_bounds: { left: 300, top: 160, width: 200, height: 420 },
    mockup: "/products/thermal-tumbler.jpg",
    mugPhoto: "/products/thermal-tumbler.jpg",
    accent: "orange",
    wrapPreview: false,
    priceEgp: PRICE_EGP,
    customizable: true,
    allowImage: true,
    allowText: true,
    views: [
      {
        id: "front",
        label: "Front",
        mockup: "/products/thermal-tumbler.jpg",
        safe_zone_bounds: { left: 300, top: 160, width: 200, height: 420 },
      },
    ],
  },
  {
    slug: "wood-coaster",
    name: "Wood Coaster",
    nameAr: "كوستر خشب",
    category: "wood",
    tagline: "Round birch coaster, ready for a mark.",
    taglineAr: "كوستر خشب دائري جاهز للنقش أو الطباعة.",
    description: "Natural round wood coaster. 100 EGP.",
    descriptionAr: "كوستر خشب طبيعي دائري. السعر ١٠٠ جنيه.",
    specPoints: [
      { en: "Material: natural wood", ar: "الخامة: خشب طبيعي" },
      { en: "Shape: round", ar: "الشكل: دائري" },
      { en: "Price: 100 EGP", ar: "السعر: ١٠٠ جنيه" },
    ],
    is_laser_cut: true,
    materials: ["Natural pine", "Walnut", "Cherry"],
    colors: ["Natural pine", "Walnut", "Cherry"],
    optionLabel: { ar: "الخامة", en: "Material" },
    optionChoices: ["Natural pine", "Walnut", "Cherry"],
    defaultMaterial: "Natural pine",
    canvasWidth: 800,
    canvasHeight: 800,
    safe_zone_bounds: { left: 190, top: 160, width: 420, height: 420 },
    mockup: "/products/wood-coaster.png",
    accent: "orange",
    priceEgp: PRICE_EGP,
    customizable: true,
    allowImage: false,
    allowText: true,
    views: [
      {
        id: "front",
        label: "Front",
        mockup: "/products/wood-coaster.png",
        safe_zone_bounds: { left: 190, top: 160, width: 420, height: 420 },
      },
    ],
  },
];

export const PRODUCTS = SEED_PRODUCTS;

export function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

export function productThumbnail(product: Product) {
  const thumb = product.thumbnail || product.gallery?.[0] || "";
  if (thumb) return thumb;
  const mockup = product.mockup || "";
  if (isLeftoverSeedMockup(product, mockup)) return "";
  return mockup;
}

export function productGallery(product: Product) {
  const extras = (product.gallery ?? []).filter(Boolean);
  const thumb = productThumbnail(product);
  const photos = [thumb, ...extras.filter((src) => src !== thumb)].filter(Boolean);
  if (photos.length) return photos;
  if (product.customizable === false) {
    return productViews(product)
      .map((view) => view.mockup)
      .filter(Boolean);
  }
  return [];
}

export function localizedName(product: Product, locale: string) {
  return locale === "ar" ? product.nameAr : product.name;
}

export function localizedTagline(product: Product, locale: string) {
  return locale === "ar" ? product.taglineAr : product.tagline;
}

export function localizedDescription(product: Product, locale: string) {
  return locale === "ar" ? product.descriptionAr : product.description;
}

export function productStory(product: Product, locale: string) {
  const story = localizedDescription(product, locale).trim();
  if (!story) return "";
  const points = (product.specPoints ?? [])
    .map((point) => (locale === "ar" ? point.ar || point.en : point.en || point.ar).trim())
    .filter(Boolean);
  if (points.length && story === points.join("\n")) return "";
  return story;
}

export function productSpecPoints(product: Product, locale: string) {
  const points = (product.specPoints ?? [])
    .map((point) => (locale === "ar" ? point.ar || point.en : point.en || point.ar).trim())
    .filter(Boolean);
  if (!points.length) return [];
  const story = localizedDescription(product, locale).trim();
  const clean = (value: string) => value.replace(/^[-•*]\s*/, "").replace(/\s+/g, " ").trim();
  const storyLines = story.split(/\n+/).map(clean).filter(Boolean);
  if (storyLines.length && storyLines.join("\n") === points.map(clean).join("\n")) return [];
  return points;
}

export function productAllowsImage(product: Product) {
  return product.customizable !== false && product.allowImage !== false;
}

export function productAllowsText(product: Product) {
  return product.customizable !== false && product.allowText !== false;
}

export function productAsksDimensions(product: Product) {
  return product.customizable !== false && Boolean(product.askDimensions);
}

export function productNeedsCanvas(product: Product) {
  return productAllowsImage(product) || productAllowsText(product);
}
