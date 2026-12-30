import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { revalidateTag, unstable_noStore as noStore } from "next/cache";
import { MUG_WRAP_FLAT, normalizeCategoryId, productViews, SEED_PRODUCTS, type Product, type ProductView } from "@/lib/products";
import type { InquiryRecord } from "@/lib/inquiry-types";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured, supabaseServiceKey } from "@/lib/supabase/env";
import { syncCategoriesIntoSite } from "@/lib/categories";
import { DEFAULT_SITE, migrateSite, type SiteDocument } from "@/lib/site";
import { DEFAULT_FINANCE, migrateFinance, mergeFulfilledSales, type FinanceDocument } from "@/lib/finance";
import { SEED_BUNDLES, type Bundle } from "@/lib/bundles";

const DATA_DIR = path.join(process.cwd(), "data");
const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads");
const CATALOG_FILE = path.join(DATA_DIR, "catalog.json");
const UPLOADS_BUCKET = "uploads";

function useSupabase() {
  return isSupabaseConfigured();
}

function requireServiceRole() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      "Set SUPABASE_SERVICE_ROLE_KEY in Vercel (Project → Settings → Environment Variables) using the service_role key from Supabase → Settings → API.",
    );
  }
}

async function ensureLocalDirs() {
  await mkdir(DATA_DIR, { recursive: true });
  await mkdir(path.join(UPLOADS_DIR, "orders"), { recursive: true });
  await mkdir(path.join(UPLOADS_DIR, "products"), { recursive: true });
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    const raw = await readFile(file, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(file: string, value: unknown) {
  try {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(value, null, 2), "utf8");
    return true;
  } catch {
    /* Vercel’s filesystem is read-only; keep serving in-memory data. */
    return false;
  }
}

type SafeZonePayload = Product["safe_zone_bounds"] & {
  tagline?: string;
  taglineAr?: string;
  keywords?: string;
  nameAr?: string;
  descriptionAr?: string;
  materials?: string[];
  colors?: string[];
  defaultMaterial?: string;
  canvasWidth?: number;
  canvasHeight?: number;
  accent?: Product["accent"];
  showSafeZone?: boolean;
  wrapPreview?: boolean;
  mugPhoto?: string;
  wrapTemplate?: string;
  thumbnail?: string;
  gallery?: string[];
  views?: ProductView[];
  priceEgp?: number;
  discounted?: boolean;
  saleEgp?: number;
  discountPercent?: number;
  customizable?: boolean;
  allowImage?: boolean;
  allowText?: boolean;
  askDimensions?: boolean;
  readyToShip?: boolean;
  specPoints?: { ar?: string; en?: string }[];
  optionLabel?: { ar?: string; en?: string };
  optionChoices?: string[];
  optionImages?: Record<string, string>;
  optionPrices?: Record<string, number>;
};

function parseViews(
  bounds: SafeZonePayload,
  mockup: string,
  overlay: string | null,
  wrapPreview: boolean,
): ProductView[] | undefined {
  if (Array.isArray(bounds.views) && bounds.views.length > 0) {
    return bounds.views.map((view, index) => ({
      id: String(view.id || `view-${index + 1}`),
      label: String(view.label || `Side ${index + 1}`),
      mockup: String(view.mockup || mockup),
      safe_zone_bounds: {
        left: Number(view.safe_zone_bounds?.left ?? bounds.left ?? 200),
        top: Number(view.safe_zone_bounds?.top ?? bounds.top ?? 200),
        width: Number(view.safe_zone_bounds?.width ?? bounds.width ?? 400),
        height: Number(view.safe_zone_bounds?.height ?? bounds.height ?? 400),
      },
      wrap: Boolean(view.wrap),
      wrapBounds: view.wrapBounds,
    }));
  }
  if (overlay) {
    return [
      {
        id: "front",
        label: "Front",
        mockup,
        safe_zone_bounds: {
          left: Number(bounds.left ?? 200),
          top: Number(bounds.top ?? 200),
          width: Number(bounds.width ?? 400),
          height: Number(bounds.height ?? 400),
        },
        wrap: wrapPreview,
      },
      {
        id: "back",
        label: "Back",
        mockup: overlay,
        safe_zone_bounds: {
          left: Number(bounds.left ?? 200),
          top: Number(bounds.top ?? 200),
          width: Number(bounds.width ?? 400),
          height: Number(bounds.height ?? 400),
        },
      },
    ];
  }
  return undefined;
}

function rowToProduct(row: Record<string, unknown>): Product {
  const bounds = (row.safe_zone_bounds ?? {}) as SafeZonePayload;
  const materials = Array.isArray(row.materials)
    ? (row.materials as string[])
    : Array.isArray(bounds.materials)
      ? bounds.materials
      : null;
  const mockup = String(row.base_image_url ?? row.mockup ?? "");
  const overlay = row.overlay_image_url ? String(row.overlay_image_url) : null;
  const wrapPreview = Boolean(bounds.wrapPreview);
  const slug = String(row.slug);
  const seed = SEED_PRODUCTS.find((item) => item.slug === slug);
  let views = parseViews(bounds, mockup, overlay, wrapPreview);
  const customPhoto = String(bounds.thumbnail || mockup || "");
  if ((!views || views.length === 0) && seed?.views) {
    if (customPhoto && customPhoto !== seed.mockup) {
      views = [
        {
          id: "front",
          label: "Front",
          mockup: wrapPreview ? MUG_WRAP_FLAT.mockup : customPhoto,
          safe_zone_bounds: seed.safe_zone_bounds,
          wrap: wrapPreview,
        },
      ];
    } else {
      views = seed.views.map((view, index) =>
        index === 0
          ? {
              ...view,
              mockup: wrapPreview ? MUG_WRAP_FLAT.mockup : mockup || view.mockup,
              wrap: wrapPreview || view.wrap,
            }
          : view,
      );
    }
  }

  return {
    slug,
    name: String(row.title ?? row.name ?? seed?.name ?? ""),
    nameAr: String(bounds.nameAr ?? row.name_ar ?? row.nameAr ?? seed?.nameAr ?? row.title ?? ""),
    category: normalizeCategoryId(String(row.category ?? seed?.category ?? "")),
    tagline: String(row.tagline ?? bounds.tagline ?? seed?.tagline ?? ""),
    taglineAr: String(bounds.taglineAr ?? row.tagline_ar ?? row.taglineAr ?? seed?.taglineAr ?? ""),
    keywords: String(bounds.keywords ?? seed?.keywords ?? "").slice(0, 300),
    description: String(row.description ?? seed?.description ?? ""),
    descriptionAr: String(
      bounds.descriptionAr ?? row.description_ar ?? row.descriptionAr ?? seed?.descriptionAr ?? "",
    ),
    specPoints: Array.isArray(bounds.specPoints)
      ? bounds.specPoints
          .map((point) => ({
            ar: String(point?.ar ?? "").trim(),
            en: String(point?.en ?? "").trim(),
          }))
          .filter((point) => point.ar || point.en)
      : seed?.specPoints,
    is_laser_cut: Boolean(row.is_laser_cut),
    materials: materials ?? seed?.materials ?? [],
    colors: Array.isArray(bounds.colors)
      ? bounds.colors
      : Array.isArray(row.colors)
        ? (row.colors as string[])
        : seed?.colors ?? materials ?? [],
    optionLabel: {
      ar: String(bounds.optionLabel?.ar ?? seed?.optionLabel?.ar ?? "اللون"),
      en: String(bounds.optionLabel?.en ?? seed?.optionLabel?.en ?? "Color"),
    },
    optionChoices: Array.isArray(bounds.optionChoices)
      ? bounds.optionChoices.map(String).filter(Boolean)
      : undefined,
    optionImages:
      bounds.optionImages && typeof bounds.optionImages === "object"
        ? Object.fromEntries(
            Object.entries(bounds.optionImages).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
          )
        : undefined,
    optionPrices:
      bounds.optionPrices && typeof bounds.optionPrices === "object"
        ? Object.fromEntries(
            Object.entries(bounds.optionPrices)
              .map(([key, value]) => [key, Math.round(Number(value))] as const)
              .filter((entry) => Number.isFinite(entry[1]) && entry[1] > 0),
          )
        : undefined,
    defaultMaterial: String(row.default_material ?? bounds.defaultMaterial ?? materials?.[0] ?? ""),
    canvasWidth: Number(row.canvas_width ?? bounds.canvasWidth ?? 800),
    canvasHeight: Number(row.canvas_height ?? bounds.canvasHeight ?? 800),
    safe_zone_bounds: {
      left: Number(bounds.left ?? 200),
      top: Number(bounds.top ?? 200),
      width: Number(bounds.width ?? 400),
      height: Number(bounds.height ?? 400),
    },
    mockup,
    accent: (row.accent as Product["accent"]) || bounds.accent || "teal",
    showSafeZone: row.show_safe_zone !== false && bounds.showSafeZone !== false,
    archived: Boolean(row.archived) || row.is_active === false,
    wrapPreview,
    mugPhoto: bounds.mugPhoto ? String(bounds.mugPhoto) : wrapPreview ? mockup : undefined,
    wrapTemplate: bounds.wrapTemplate ? String(bounds.wrapTemplate) : undefined,
    thumbnail: bounds.thumbnail ? String(bounds.thumbnail) : undefined,
    gallery: Array.isArray(bounds.gallery)
      ? bounds.gallery.filter((item): item is string => typeof item === "string" && Boolean(item))
      : undefined,
    views,
    priceEgp: Number(bounds.priceEgp ?? row.price_egp ?? row.priceEgp ?? seed?.priceEgp ?? 100),
    discounted: Boolean(bounds.discounted),
    saleEgp: Number(bounds.saleEgp || 0) || undefined,
    discountPercent: Number(bounds.discountPercent || 0) || undefined,
    customizable: bounds.customizable !== false && row.customizable !== false,
    allowImage: bounds.allowImage !== false,
    allowText: bounds.allowText !== false,
    askDimensions: Boolean(bounds.askDimensions),
    readyToShip: Boolean(bounds.readyToShip),
  };
}

function productToRow(product: Product) {
  const views = product.views?.length ? product.views : productViews(product);
  const catalogImage =
    product.thumbnail || product.gallery?.[0] || product.mugPhoto || product.mockup;
  const safe_zone_bounds: SafeZonePayload = {
    ...product.safe_zone_bounds,
    tagline: product.tagline,
    taglineAr: product.taglineAr,
    keywords: product.keywords,
    nameAr: product.nameAr,
    descriptionAr: product.descriptionAr,
    specPoints: product.specPoints,
    materials: product.materials,
    colors: product.colors,
    optionLabel: product.optionLabel,
    optionChoices: product.optionChoices,
    optionImages: product.optionImages,
    optionPrices: product.optionPrices,
    defaultMaterial: product.defaultMaterial,
    canvasWidth: product.canvasWidth,
    canvasHeight: product.canvasHeight,
    accent: product.accent,
    showSafeZone: product.showSafeZone !== false,
    wrapPreview: Boolean(product.wrapPreview),
    mugPhoto: product.mugPhoto,
    wrapTemplate: product.wrapTemplate,
    thumbnail: product.thumbnail,
    gallery: product.gallery,
    views,
    priceEgp: product.priceEgp,
    discounted: Boolean(product.discounted),
    saleEgp: product.saleEgp,
    discountPercent: product.discountPercent,
    customizable: product.customizable !== false,
    allowImage: product.allowImage !== false,
    allowText: product.allowText !== false,
    askDimensions: Boolean(product.askDimensions),
    readyToShip: Boolean(product.readyToShip),
  };

  return {
    slug: product.slug,
    title: product.name,
    category: product.category,
    description: product.description,
    base_image_url: catalogImage,
    overlay_image_url: views[1]?.mockup || null,
    safe_zone_bounds,
    is_laser_cut: product.is_laser_cut,
    is_active: !product.archived,
  };
}

function tableMissing(error: { message?: string; code?: string } | null) {
  const message = error?.message ?? "";
  return (
    error?.code === "42P01" ||
    /could not find the table/i.test(message) ||
    /relation .* does not exist/i.test(message)
  );
}

function canUseSeedFallback(error: { message?: string; code?: string } | null) {
  const message = error?.message ?? "";
  return tableMissing(error) || /invalid api key/i.test(message) || /jwt/i.test(message);
}

async function seedRemoteCatalog() {
  const supabase = createAdminClient();
  const { error } = await supabase.from("products").upsert(
    SEED_PRODUCTS.map((product) => productToRow(product)),
    { onConflict: "slug" },
  );
  if (error) {
    throw new Error(
      tableMissing(error)
        ? "The products table is missing in Supabase. Run supabase/schema.sql (or supabase/products.sql) in the SQL editor, then try again."
        : `Could not seed catalog: ${error.message}`,
    );
  }
}

const STOREFRONT_TTL_MS = 60_000;
const storefrontCache = new Map<string, { at: number; value: unknown }>();

function readStorefrontCache<T>(key: string): T | undefined {
  const hit = storefrontCache.get(key);
  if (!hit) return undefined;
  if (Date.now() - hit.at > STOREFRONT_TTL_MS) {
    storefrontCache.delete(key);
    return undefined;
  }
  return hit.value as T;
}

function writeStorefrontCache(key: string, value: unknown) {
  storefrontCache.set(key, { at: Date.now(), value });
}

function storefrontClient() {
  return createAdminClient({ storefront: true });
}

function clearStorefrontCache() {
  storefrontCache.clear();
  try {
    revalidateTag("storefront", { expire: 0 });
  } catch {
    /* saves outside a request still clear the in-memory copy */
  }
}

const RETIRED_SLUGS = new Set([
  "classic-tee",
  "studio-hoodie",
  "ceramic-mug",
  "wood-plaque",
  "wood-keychain",
  "acrylic-medal",
  "acrylic-standee",
  "vinyl-sticker-sheet",
  "die-cut-sticker",
]);

export async function getCatalog(): Promise<Product[]> {
  const cached = readStorefrontCache<Product[]>("catalog");
  if (cached) return cached;
  const products = await loadCatalog();
  if (products !== SEED_PRODUCTS) writeStorefrontCache("catalog", products);
  return products;
}

async function loadCatalog(): Promise<Product[]> {
  if (useSupabase()) {
    try {
      const supabase = storefrontClient();
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) {
        if (canUseSeedFallback(error)) return SEED_PRODUCTS;
        return SEED_PRODUCTS;
      }
      if (!data || data.length === 0) {
        try {
          await seedRemoteCatalog();
          const { data: seeded, error: seedReadError } = await supabase
            .from("products")
            .select("*")
            .order("created_at", { ascending: false });
          if (!seedReadError && seeded && seeded.length > 0) {
            return seeded.map((row) => rowToProduct(row as Record<string, unknown>));
          }
        } catch {
          /* table may still be missing write permission */
        }
        return SEED_PRODUCTS;
      }
      return data.map((row) => rowToProduct(row as Record<string, unknown>));
    } catch {
      return SEED_PRODUCTS;
    }
  }

  const stored = await readJson<Product[] | null>(CATALOG_FILE, null);
  const stale =
    !stored ||
    stored.length === 0 ||
    (stored.some((item) => RETIRED_SLUGS.has(item.slug)) &&
      !stored.some((item) => item.slug === "white-tee"));
  if (stale) {
    await writeJson(CATALOG_FILE, SEED_PRODUCTS);
    return [...SEED_PRODUCTS].reverse();
  }
  return [...stored].reverse();
}

export async function getLiveCatalog() {
  return (await getCatalog()).filter((product) => !product.archived && !RETIRED_SLUGS.has(product.slug));
}

export async function productCountsByCategory() {
  const counts: Record<string, number> = {};
  for (const product of await getLiveCatalog()) {
    const id = normalizeCategoryId(product.category);
    if (!id) continue;
    counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
}

export async function getFeaturedProducts(limit = 8): Promise<Product[]> {
  const take = Math.max(1, Math.min(24, limit));
  if (!useSupabase()) return (await getLiveCatalog()).slice(0, take);
  try {
    const supabase = storefrontClient();
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(take + 8);
    if (error) {
      if (canUseSeedFallback(error)) return SEED_PRODUCTS.filter(liveProduct).slice(0, take);
      return [];
    }
    return (data ?? [])
      .map((row) => rowToProduct(row as Record<string, unknown>))
      .filter(liveProduct)
      .slice(0, take);
  } catch {
    return [];
  }
}

function liveProduct(product: Product) {
  return !product.archived && !RETIRED_SLUGS.has(product.slug);
}

export async function getProductsByCategory(category: string): Promise<Product[]> {
  const id = normalizeCategoryId(category);
  if (!id) return [];
  return (await getLiveCatalog()).filter((product) => normalizeCategoryId(product.category) === id);
}

export async function getProductsBySlugs(slugs: string[]): Promise<Product[]> {
  const unique = [...new Set(slugs.map((slug) => slug.trim()).filter(Boolean))];
  if (!unique.length) return [];
  const cached = readStorefrontCache<Product[]>("catalog");
  if (cached) {
    const bySlug = new Map(cached.map((product) => [product.slug, product]));
    return unique.flatMap((slug) => {
      const product = bySlug.get(slug);
      return product && liveProduct(product) ? [product] : [];
    });
  }
  if (!useSupabase()) {
    const catalog = await getCatalog();
    const bySlug = new Map(catalog.map((product) => [product.slug, product]));
    return unique.flatMap((slug) => {
      const product = bySlug.get(slug);
      return product && liveProduct(product) ? [product] : [];
    });
  }
  try {
    const supabase = storefrontClient();
    const { data, error } = await supabase.from("products").select("*").in("slug", unique);
    if (error) {
      if (canUseSeedFallback(error)) {
        return SEED_PRODUCTS.filter((product) => unique.includes(product.slug) && liveProduct(product));
      }
      return [];
    }
    const bySlug = new Map(
      (data ?? []).map((row) => {
        const product = rowToProduct(row as Record<string, unknown>);
        return [product.slug, product] as const;
      }),
    );
    return unique.flatMap((slug) => {
      const product = bySlug.get(slug);
      return product && liveProduct(product) ? [product] : [];
    });
  } catch {
    return [];
  }
}

export async function getCatalogProduct(slug: string) {
  const key = slug.trim();
  if (!key) return undefined;
  const cached = readStorefrontCache<Product[]>("catalog");
  if (cached) return cached.find((product) => product.slug === key);
  const remembered = readStorefrontCache<Product>(`product:${key}`);
  if (remembered) return remembered;
  if (!useSupabase()) {
    const catalog = await getCatalog();
    return catalog.find((product) => product.slug === key);
  }
  try {
    const supabase = storefrontClient();
    const { data, error } = await supabase.from("products").select("*").eq("slug", key).maybeSingle();
    if (error) {
      if (canUseSeedFallback(error)) return SEED_PRODUCTS.find((product) => product.slug === key);
      throw new Error(error.message);
    }
    if (!data) return undefined;
    const product = rowToProduct(data as Record<string, unknown>);
    writeStorefrontCache(`product:${key}`, product);
    return product;
  } catch {
    return SEED_PRODUCTS.find((product) => product.slug === key);
  }
}

export async function saveCatalog(products: Product[]) {
  if (useSupabase()) {
    const supabase = createAdminClient();
    const { error } = await supabase.from("products").upsert(products.map(productToRow), {
      onConflict: "slug",
    });
    if (error) throw new Error(`Could not save catalog: ${error.message}`);
    clearStorefrontCache();
    return;
  }
  await writeJson(CATALOG_FILE, products);
  clearStorefrontCache();
}

export async function upsertProduct(product: Product) {
  if (useSupabase()) {
    requireServiceRole();
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("products")
      .upsert(productToRow(product), { onConflict: "slug" })
      .select("*")
      .single();
    if (error) {
      throw new Error(
        tableMissing(error)
          ? "The products table is missing in Supabase. Run supabase/schema.sql (or supabase/products.sql) in the SQL editor."
          : `Could not save product: ${error.message}`,
      );
    }
    clearStorefrontCache();
    return data ? rowToProduct(data as Record<string, unknown>) : product;
  }
  const catalog = [...(await getCatalog())].reverse();
  const index = catalog.findIndex((item) => item.slug === product.slug);
  if (index >= 0) catalog[index] = product;
  else catalog.push(product);
  await saveCatalog(catalog);
  return product;
}

export async function deleteProduct(slug: string) {
  if (useSupabase()) {
    requireServiceRole();
    const supabase = createAdminClient();
    const { error } = await supabase.from("products").delete().eq("slug", slug);
    if (error) throw new Error(`Could not delete product: ${error.message}`);
    clearStorefrontCache();
    return;
  }
  const catalog = [...(await getCatalog())].reverse();
  await saveCatalog(catalog.filter((item) => item.slug !== slug));
}

export function asFileList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string" && item.length > 0);
  }
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === "string" && item.length > 0);
      }
    } catch {
      return [value];
    }
  }
  return [];
}

function normalizeInquiry(row: Record<string, unknown>): InquiryRecord {
  return {
    ...(row as unknown as InquiryRecord),
    id: String(row.id ?? ""),
    reference_code: String(row.reference_code ?? ""),
    mockup_path: row.mockup_path ? String(row.mockup_path) : null,
    production_paths: asFileList(row.production_paths),
  };
}

let lastRemoteOrderError: string | null = null;

const ORDERS_DATABASE_SETUP = "Orders are stored in Supabase. Set SUPABASE_SERVICE_ROLE_KEY.";

export function ordersRemoteError() {
  return lastRemoteOrderError;
}

function sortOrders(orders: InquiryRecord[]) {
  return [...orders].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

function orderToRow(order: InquiryRecord) {
  return {
    id: order.id,
    reference_code: order.reference_code,
    product_slug: order.product_slug,
    product_name: order.product_name,
    customer_name: order.customer_name,
    customer_email: order.customer_email,
    customer_phone: order.customer_phone,
    material: order.material,
    quantity: order.quantity,
    notes: order.notes,
    status: order.status,
    quoted_price: order.quoted_price,
    mockup_path: order.mockup_path || "",
    production_paths: order.production_paths ?? [],
    canvas_json: order.canvas_json ?? null,
    created_at: order.created_at,
    updated_at: order.updated_at,
    cleanup_requested_at: order.cleanup_requested_at,
  };
}

function ordersDatabaseReady() {
  if (useSupabase() && supabaseServiceKey()) return true;
  lastRemoteOrderError = ORDERS_DATABASE_SETUP;
  return false;
}

export async function listOrders(): Promise<InquiryRecord[]> {
  noStore();
  if (!ordersDatabaseReady()) return [];
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("inquiries")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      lastRemoteOrderError = error.message;
      return [];
    }
    lastRemoteOrderError = null;
    return sortOrders((data ?? []).map((row) => normalizeInquiry(row as Record<string, unknown>)));
  } catch (error) {
    lastRemoteOrderError = error instanceof Error ? error.message : "Could not load orders";
    return [];
  }
}

export async function getOrder(id: string) {
  noStore();
  const key = decodeURIComponent(id).trim();
  const ref = key.startsWith("#") ? key : `#${key.replace(/^#/, "")}`;
  if (!ordersDatabaseReady()) return undefined;

  try {
    const supabase = createAdminClient();
    const byId = await supabase.from("inquiries").select("*").eq("id", key).maybeSingle();
    if (byId.error && !isIgnorableDeleteError(byId.error.message)) {
      lastRemoteOrderError = byId.error.message;
      return undefined;
    }
    if (byId.data) {
      lastRemoteOrderError = null;
      return normalizeInquiry(byId.data as Record<string, unknown>);
    }
    for (const code of [ref, key]) {
      const byRef = await supabase.from("inquiries").select("*").eq("reference_code", code).maybeSingle();
      if (byRef.error) {
        lastRemoteOrderError = byRef.error.message;
        return undefined;
      }
      if (byRef.data) {
        lastRemoteOrderError = null;
        return normalizeInquiry(byRef.data as Record<string, unknown>);
      }
    }
    lastRemoteOrderError = null;
    return undefined;
  } catch (error) {
    lastRemoteOrderError = error instanceof Error ? error.message : "Could not load order";
    return undefined;
  }
}

export function orderAssetUrls(order: InquiryRecord) {
  const urls = new Set<string>();
  if (order.mockup_path) urls.add(order.mockup_path);
  for (const path of order.production_paths ?? []) {
    if (path) urls.add(path);
  }
  const payload = (order.canvas_json ?? {}) as {
    views?: { url?: string }[];
    uploads?: { url?: string }[];
    payment?: { receiptUrl?: string };
  };
  for (const view of payload.views ?? []) {
    if (view.url) urls.add(view.url);
  }
  for (const file of payload.uploads ?? []) {
    if (file.url) urls.add(file.url);
  }
  if (payload.payment?.receiptUrl) urls.add(payload.payment.receiptUrl);
  return [...urls];
}

export async function deleteOrder(id: string) {
  const order = await getOrder(id);
  if (ordersRemoteError()) throw new Error(ordersRemoteError() ?? "Could not load orders");
  if (!order) throw new Error("Order not found");
  if (!ordersDatabaseReady()) throw new Error(ORDERS_DATABASE_SETUP);

  const supabase = createAdminClient();
  const byId = await supabase.from("inquiries").delete().eq("id", order.id);
  if (byId.error && !isIgnorableDeleteError(byId.error.message)) {
    throw new Error(`Could not delete order: ${byId.error.message}`);
  }
  if (order.reference_code) {
    const byRef = await supabase.from("inquiries").delete().eq("reference_code", order.reference_code);
    if (byRef.error && !isIgnorableDeleteError(byRef.error.message)) {
      throw new Error(`Could not delete order: ${byRef.error.message}`);
    }
  }

  for (const file of orderAssetUrls(order)) {
    try {
      await deleteStoredFile(file);
    } catch {
      /* row is already gone from the inbox */
    }
  }

  return order.id;
}

function isIgnorableDeleteError(message: string) {
  return /invalid input syntax/i.test(message) || /uuid/i.test(message);
}

const REFERENCE_FLOOR = 1004;

function referenceNumber(code: string) {
  const match = code.replace("#", "").match(/BOO-(\d+)/i);
  return match ? Number(match[1]) : 0;
}

function isReferenceConflict(error: { code?: string; message?: string }) {
  return error.code === "23505" && /reference_code/i.test(error.message || "");
}

async function nextReferenceStart() {
  const orders = await listOrders();
  const problem = ordersRemoteError();
  if (problem) throw new Error(problem);
  return orders.reduce((max, order) => Math.max(max, referenceNumber(order.reference_code)), REFERENCE_FLOOR - 1) + 1;
}

async function claimReference(start: number) {
  const supabase = createAdminClient();
  await ensureUploadsBucket();
  for (let number = start; number < start + 40; number++) {
    const { error } = await supabase.storage.from(UPLOADS_BUCKET).upload(
      `cms/order-seq/${number}`,
      Buffer.from(String(number)),
      { contentType: "text/plain", upsert: false },
    );
    if (!error) return number;
    if (/already exists/i.test(error.message)) continue;
    throw new Error(`Could not assign an order number: ${error.message}`);
  }
  throw new Error("Could not assign an order number");
}

async function insertWithReference(order: InquiryRecord) {
  const supabase = createAdminClient();
  let number = await nextReferenceStart();
  let lastMessage = "Could not assign an order number";
  for (let attempt = 0; attempt < 12; attempt++) {
    number = await claimReference(number);
    const reference_code = `BOO-${number}`;
    const { data, error } = await supabase
      .from("inquiries")
      .insert(orderToRow({ ...order, reference_code }))
      .select("*")
      .single();
    if (!error && data) return normalizeInquiry(data as Record<string, unknown>);
    if (error && isReferenceConflict(error)) {
      number += 1;
      lastMessage = error.message;
      continue;
    }
    throw new Error(
      error && tableMissing(error)
        ? "The inquiries table is missing in Supabase. Run supabase/schema.sql in the SQL editor, then try checkout again."
        : `Could not save order: ${error?.message || lastMessage}`,
    );
  }
  throw new Error(`Could not save order: ${lastMessage}`);
}

export async function saveOrder(order: InquiryRecord) {
  if (!ordersDatabaseReady()) throw new Error(ORDERS_DATABASE_SETUP);
  if (!order.reference_code) return insertWithReference(order);

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("inquiries")
    .upsert(orderToRow(order), { onConflict: "id" })
    .select("*")
    .single();
  if (error) {
    throw new Error(
      tableMissing(error)
        ? "The inquiries table is missing in Supabase. Run supabase/schema.sql in the SQL editor, then try checkout again."
        : `Could not save order: ${error.message}`,
    );
  }
  return data ? normalizeInquiry(data as Record<string, unknown>) : order;
}

function contentTypeFor(filename: string) {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  if (ext === "svg") return "image/svg+xml";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  return "application/octet-stream";
}

async function ensureUploadsBucket() {
  const supabase = createAdminClient();
  const { data } = await supabase.storage.getBucket(UPLOADS_BUCKET);
  if (data) return;
  const { error } = await supabase.storage.createBucket(UPLOADS_BUCKET, {
    public: true,
    fileSizeLimit: "15MB",
  });
  if (error && !/already exists/i.test(error.message)) {
    throw new Error(
      `Could not create the "${UPLOADS_BUCKET}" storage bucket: ${error.message}. Create a public bucket named "${UPLOADS_BUCKET}" in Supabase Storage.`,
    );
  }
}

export async function savePublicUpload(
  folder: "orders" | "products",
  filename: string,
  bytes: Buffer,
  contentType?: string,
) {
  const type = contentType || contentTypeFor(filename);
  if (useSupabase()) {
    try {
      const supabase = createAdminClient();
      await ensureUploadsBucket();
      const filePath = `${folder}/${filename}`;
      let { error: uploadError } = await supabase.storage
        .from(UPLOADS_BUCKET)
        .upload(filePath, bytes, { contentType: type, upsert: true });

      if (uploadError && /bucket/i.test(uploadError.message) && /not found/i.test(uploadError.message)) {
        await ensureUploadsBucket();
        const retry = await supabase.storage
          .from(UPLOADS_BUCKET)
          .upload(filePath, bytes, { contentType: type, upsert: true });
        uploadError = retry.error;
      }

      if (!uploadError) {
        const { data: publicUrlData } = supabase.storage.from(UPLOADS_BUCKET).getPublicUrl(filePath);
        return publicUrlData.publicUrl;
      }
    } catch {
      throw new Error("Upload failed");
    }
    throw new Error("Upload failed");
  }

  try {
    await ensureLocalDirs();
    const relative = `/uploads/${folder}/${filename}`;
    const full = path.join(process.cwd(), "public", relative);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, bytes);
    return relative;
  } catch {
    throw new Error("Upload failed");
  }
}

export async function persistOrderMedia(url: string, filename: string) {
  if (!url) return "";
  if (url.startsWith("/uploads/") || url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }
  if (!url.startsWith("data:")) return url;
  const match = url.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return url;
  const buffer = Buffer.from(match[2], "base64");
  const ext = contentTypeFor(filename).includes("png") ? "png" : filename.split(".").pop() || "jpg";
  return savePublicUpload("orders", `${Date.now()}-${filename.replace(/[^\w.-]+/g, "") || `file.${ext}`}`, buffer, match[1]);
}

export async function deleteStoredFile(fileUrl: string) {
  if (!fileUrl) return;
  if (useSupabase() && fileUrl.includes("/storage/v1/object/public/uploads/")) {
    const pathPart = fileUrl.split("/storage/v1/object/public/uploads/")[1];
    if (!pathPart) return;
    const supabase = createAdminClient();
    await supabase.storage.from(UPLOADS_BUCKET).remove([pathPart]);
    return;
  }
  if (fileUrl.startsWith("/uploads/")) {
    try {
      const { unlink } = await import("fs/promises");
      await unlink(path.join(process.cwd(), "public", fileUrl));
    } catch {
      /* already gone */
    }
  }
}

export function uploadsDir() {
  return UPLOADS_DIR;
}

const SITE_FILE = path.join(DATA_DIR, "site.json");
const BUNDLES_FILE = path.join(DATA_DIR, "bundles.json");

let memorySite: SiteDocument | null = null;
const SITE_OBJECT = "cms/site.json";

export type SitePersist = "supabase" | "local" | "memory";

async function readRemoteSite(): Promise<unknown | null> {
  if (!useSupabase()) return null;
  try {
    const supabase = createAdminClient();
    const table = await supabase.from("site_content").select("document").eq("id", "default").maybeSingle();
    if (!table.error && table.data?.document) return table.data.document;
  } catch {
    /* table may not exist yet */
  }
  try {
    const supabase = createAdminClient();
    const file = await supabase.storage.from(UPLOADS_BUCKET).download(SITE_OBJECT);
    if (file.data) return JSON.parse(await file.data.text());
  } catch {
    return null;
  }
  return null;
}

async function writeRemoteSite(document: SiteDocument) {
  if (!useSupabase()) return false;
  try {
    const supabase = createAdminClient();
    const table = await supabase.from("site_content").upsert({
      id: "default",
      document,
      updated_at: new Date().toISOString(),
    });
    const payload = Buffer.from(JSON.stringify(document), "utf8");
    await ensureUploadsBucket();
    const uploaded = await supabase.storage
      .from(UPLOADS_BUCKET)
      .upload(SITE_OBJECT, payload, { contentType: "application/json", upsert: true });
    return !table.error || !uploaded.error;
  } catch {
    return false;
  }
}

export async function getSite() {
  return loadSite();
}

async function loadSite() {
  const remote = await readRemoteSite();
  if (remote) {
    const migrated = syncCategoriesIntoSite(migrateSite(remote));
    memorySite = migrated;
    return migrated;
  }
  if (memorySite) return memorySite;
  const stored = await readJson<unknown>(SITE_FILE, null);
  if (!stored) return syncCategoriesIntoSite(DEFAULT_SITE);
  const migrated = syncCategoriesIntoSite(migrateSite(stored));
  if (!migrated.sections.length) return syncCategoriesIntoSite(DEFAULT_SITE);
  return migrated;
}

export async function saveSite(site: SiteDocument): Promise<{ site: SiteDocument; persist: SitePersist }> {
  const migrated = syncCategoriesIntoSite(migrateSite(site));
  memorySite = migrated;
  clearStorefrontCache();
  const wroteLocal = await writeJson(SITE_FILE, migrated);
  if (await writeRemoteSite(migrated)) {
    return { site: migrated, persist: "supabase" };
  }
  return { site: migrated, persist: wroteLocal ? "local" : "memory" };
}

const BUNDLES_OBJECT = "cms/bundles.json";

function normalizeBundles(value: unknown): Bundle[] {
  if (!Array.isArray(value)) return [];
  const bundles: Bundle[] = [];
  for (const row of value) {
    if (!row || typeof row !== "object") continue;
    const item = row as Bundle;
    const slug = String(item.slug || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "");
    if (!slug) continue;
    const name = String(item.name || "").trim() || slug;
    bundles.push({
      slug,
      name,
      nameAr: String(item.nameAr || "").trim() || name,
      tagline: String(item.tagline || ""),
      taglineAr: String(item.taglineAr || ""),
      productSlugs: Array.isArray(item.productSlugs)
        ? item.productSlugs.map((slug) => String(slug).trim()).filter(Boolean)
        : [],
      priceEgp: Math.max(0, Number(item.priceEgp) || 0),
      image: String(item.image || ""),
    });
  }
  return bundles;
}

async function localBundleSeed() {
  const stored = normalizeBundles(await readJson<unknown>(BUNDLES_FILE, null));
  return stored.length ? stored : SEED_BUNDLES;
}

function bundleMissing(error: { message?: string; statusCode?: string | number } | null) {
  if (!error) return false;
  const status = String(error.statusCode ?? "");
  return status === "404" || /not found|does not exist/i.test(error.message || "");
}

async function readRemoteBundles(): Promise<Bundle[] | null> {
  const supabase = storefrontClient();
  const file = await supabase.storage.from(UPLOADS_BUCKET).download(BUNDLES_OBJECT);
  if (file.error) {
    if (bundleMissing(file.error)) return null;
    throw new Error("Could not load bundles");
  }
  if (!file.data) return null;
  return normalizeBundles(JSON.parse(await file.data.text()) as unknown);
}

async function writeRemoteBundles(bundles: Bundle[]) {
  const supabase = createAdminClient();
  await ensureUploadsBucket();
  const { error } = await supabase.storage.from(UPLOADS_BUCKET).upload(
    BUNDLES_OBJECT,
    Buffer.from(JSON.stringify(bundles), "utf8"),
    { contentType: "application/json", upsert: true },
  );
  if (error) throw new Error("Could not save bundles");
}

export async function getBundles() {
  const cached = readStorefrontCache<Bundle[]>("bundles");
  if (cached) return cached;
  const bundles = await loadBundles();
  writeStorefrontCache("bundles", bundles);
  return bundles;
}

async function loadBundles() {
  if (useSupabase() && supabaseServiceKey()) {
    const remote = await readRemoteBundles();
    if (remote) return remote;
    const seeded = await localBundleSeed();
    await writeRemoteBundles(seeded);
    return seeded;
  }
  return localBundleSeed();
}

export async function saveBundles(bundles: Bundle[]) {
  const next = normalizeBundles(bundles);
  clearStorefrontCache();
  if (useSupabase() && supabaseServiceKey()) {
    await writeRemoteBundles(next);
    return next;
  }
  await writeJson(BUNDLES_FILE, next);
  return next;
}

const FINANCE_FILE = path.join(DATA_DIR, "finance.json");
const FINANCE_OBJECT = "cms/finance.json";
let memoryFinance: FinanceDocument | null = null;

async function readRemoteFinance(): Promise<unknown | null> {
  if (!useSupabase()) return null;
  try {
    const supabase = createAdminClient();
    const file = await supabase.storage.from(UPLOADS_BUCKET).download(FINANCE_OBJECT);
    if (file.data) return JSON.parse(await file.data.text());
  } catch {
    return null;
  }
  return null;
}

async function writeRemoteFinance(document: FinanceDocument) {
  if (!useSupabase()) return false;
  try {
    const supabase = createAdminClient();
    await ensureUploadsBucket();
    const uploaded = await supabase.storage.from(UPLOADS_BUCKET).upload(
      FINANCE_OBJECT,
      Buffer.from(JSON.stringify(document), "utf8"),
      { contentType: "application/json", upsert: true },
    );
    return !uploaded.error;
  } catch {
    return false;
  }
}

export async function getFinance(): Promise<FinanceDocument> {
  noStore();
  const remote = await readRemoteFinance();
  if (remote) {
    memoryFinance = migrateFinance(remote);
    return memoryFinance;
  }
  if (memoryFinance) return memoryFinance;
  const stored = await readJson<unknown>(FINANCE_FILE, null);
  memoryFinance = migrateFinance(stored ?? DEFAULT_FINANCE);
  return memoryFinance;
}

export async function saveFinance(document: FinanceDocument): Promise<FinanceDocument> {
  const migrated = migrateFinance(document);
  memoryFinance = migrated;
  await writeJson(FINANCE_FILE, migrated);
  await writeRemoteFinance(migrated);
  return migrated;
}

export async function getFinanceBooks() {
  const [doc, orders, catalog] = await Promise.all([getFinance(), listOrders(), getLiveCatalog()]);
  const merged = mergeFulfilledSales(doc, orders);
  const saved = merged.changed ? await saveFinance(merged.doc) : merged.doc;
  return { doc: saved, catalog, orders };
}
