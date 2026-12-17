"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ProductCard } from "@/components/catalog/product-card";
import { ProductGrid, productCardGridProps } from "@/components/catalog/product-grid";
import { ShopFilterBar } from "@/components/shop/shop-filter-bar";
import { ShopRail } from "@/components/shop/shop-sidebar";
import { useEdit } from "@/lib/edit-context";
import { useI18n } from "@/lib/i18n";
import { localizedName, normalizeCategoryId, productThumbnail, type Product } from "@/lib/products";
import type { SiteSection } from "@/lib/site";

let catalogRequest: Promise<Product[]> | null = null;

function loadAdminCatalog() {
  if (!catalogRequest) {
    catalogRequest = fetch("/api/admin/catalog")
      .then(async (response) => {
        if (!response.ok) return [];
        const data = (await response.json()) as { products?: Product[] };
        return Array.isArray(data.products) ? data.products : [];
      })
      .catch(() => []);
  }
  return catalogRequest;
}

function useAdminCatalog(products: Product[], enabled: boolean) {
  const [extra, setExtra] = useState<Product[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let cancel = false;
    loadAdminCatalog().then((list) => {
      if (!cancel) setExtra(list);
    });
    return () => {
      cancel = true;
    };
  }, [enabled]);
  const pool = useMemo(() => {
    if (!extra) return products;
    const seen = new Set(products.map((product) => product.slug));
    return [...products, ...extra.filter((product) => !seen.has(product.slug))];
  }, [extra, products]);
  return { products: pool, ready: !enabled || extra !== null };
}

export function PageProducts({
  section,
  products,
}: {
  section: SiteSection;
  products: Product[];
}) {
  const { editing, patchSection, pageKey } = useEdit();
  const { locale } = useI18n();
  const [pick, setPick] = useState("");
  const slugs = section.content.productSlugs ?? [];
  const isHome = !pageKey || pageKey === "home";
  const catalog = useAdminCatalog(products, editing);
  const pool = editing ? catalog.products : products;
  const categoryId = isHome ? "" : pageKey || "";
  const selected = useMemo(() => {
    const live = pool.filter((product) => !product.archived);
    const inCategory = categoryId
      ? live.filter((product) => normalizeCategoryId(product.category) === categoryId)
      : [];
    const manual = slugs
      .map((slug) => live.find((product) => product.slug === slug))
      .filter((product): product is Product => Boolean(product));
    if (categoryId) {
      const seen = new Set(inCategory.map((product) => product.slug));
      return [...inCategory, ...manual.filter((product) => !seen.has(product.slug))];
    }
    if (manual.length) return manual;
    return isHome ? live.slice(0, 8) : [];
  }, [categoryId, isHome, pool, slugs]);
  const categorySlugs = new Set(
    categoryId
      ? selected.filter((product) => normalizeCategoryId(product.category) === categoryId).map((product) => product.slug)
      : [],
  );
  const selectedSlugs = selected.map((product) => product.slug);
  const available = catalog.products.filter((product) => !product.archived && !selectedSlugs.includes(product.slug));
  const cardRounded = Boolean(section.style.cardRounded);
  const thumbRounded = Boolean(section.style.imageRounded);

  function setSlugs(productSlugs: string[]) {
    patchSection(section.id, { content: { productSlugs } });
  }

  const body = (
      <div className="space-y-5">
        {editing ? <ShopFilterBar products={selected} /> : null}
        {editing ? (
        <div {...productCardGridProps(section.style)}>
          {selected.map((product) => (
            <div key={product.slug} className="relative">
              {categorySlugs.has(product.slug) ? null : (
              <button
                type="button"
                className="absolute end-2 top-2 z-20 grid size-8 place-items-center rounded-full bg-white text-red-700 shadow ring-1 ring-oxford/10"
                aria-label="Remove product"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setSlugs(slugs.filter((slug) => slug !== product.slug));
                }}
              >
                <Trash2 className="size-3.5" />
              </button>
              )}
              <ProductCard
                product={product}
                cardRounded={cardRounded}
                thumbRounded={thumbRounded}
                compact={(section.style.cardsPerRow ?? 4) >= 5}
                cardBackground={section.style.cardBackground}
                cardText={section.style.cardText}
                buttonBackground={section.style.cardButtonBackground}
                buttonText={section.style.cardButtonText}
              />
            </div>
          ))}
          <div className="flex min-h-[180px] flex-col justify-center rounded-xl border-2 border-dashed border-oxford/20 bg-white/40 p-3 sm:min-h-[280px] sm:p-4">
              <p className="mb-3 text-sm font-medium text-oxford">Add a product card</p>
              <select
                value={pick}
                onChange={(event) => setPick(event.target.value)}
                className="h-10 w-full rounded-full border border-oxford/15 bg-white px-3 text-sm text-oxford"
              >
                <option value="">{locale === "ar" ? "اختر منتج" : "Choose a product"}</option>
                {available.map((product) => (
                  <option key={product.slug} value={product.slug}>
                    {localizedName(product, locale)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="mt-3 inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-oxford px-4 text-sm font-semibold text-white disabled:opacity-40"
                disabled={!pick}
                onClick={() => {
                  if (!pick) return;
                  setSlugs([...slugs, pick]);
                  setPick("");
                }}
              >
                <Plus className="size-4" />
                {locale === "ar" ? "إضافة" : "Add card"}
              </button>
              {!catalog.ready ? (
                <p className="mt-3 text-xs text-oxford/50">{locale === "ar" ? "جاري تحميل المنتجات" : "Loading products…"}</p>
              ) : available.length === 0 ? (
                <p className="mt-3 text-xs text-oxford/50">Every catalog product is already on this page.</p>
              ) : null}
            </div>
        </div>
        ) : selected.length === 0 ? (
          <p className="text-sm text-oxford/50">No products on this page yet.</p>
        ) : (
          <ProductGrid
            products={selected}
            compact={isHome}
            cardRounded={cardRounded}
            thumbRounded={thumbRounded}
            cardsPerRow={section.style.cardsPerRow ?? 4}
            cardsPerRowMobile={section.style.cardsPerRowMobile ?? 2}
            cardsInset={section.style.cardsInset}
            cardBackground={section.style.cardBackground}
            cardText={section.style.cardText}
            buttonBackground={section.style.cardButtonBackground}
            buttonText={section.style.cardButtonText}
          />
        )}
      </div>
  );

  if (isHome) return body;
  return <ShopRail>{body}</ShopRail>;
}

export function ProductShelfEditor({
  section,
  products,
  patch,
  automaticCategory = false,
}: {
  section: SiteSection;
  products: Product[];
  patch: ReturnType<typeof useEdit>["patchSection"];
  automaticCategory?: boolean;
}) {
  const { locale } = useI18n();
  const { pageKey } = useEdit();
  const stored = section.content.productSlugs ?? [];
  const catalog = useAdminCatalog(products, true);
  const live = catalog.products.filter((product) => !product.archived);
  const categoryId = automaticCategory && pageKey && pageKey !== "home" ? pageKey : "";
  const automatic = categoryId
    ? live.filter((product) => normalizeCategoryId(product.category) === categoryId)
    : [];
  const slugs = stored.filter((slug) => !automatic.some((product) => product.slug === slug));
  const available = live.filter(
    (product) => !slugs.includes(product.slug) && !automatic.some((item) => item.slug === product.slug),
  );

  function setSlugs(productSlugs: string[]) {
    patch(section.id, { content: { productSlugs } });
  }

  return (
    <div className="space-y-3">
      <p className="text-[11px] font-semibold tracking-[0.12em] text-oxford/45 uppercase">Product cards</p>
      <label className="flex h-10 items-center justify-between gap-3 border-b border-oxford/6 text-sm">
        <span>Card rounded corners</span>
        <input
          type="checkbox"
          className="size-4 accent-oxford"
          checked={Boolean(section.style.cardRounded)}
          onChange={(event) => patch(section.id, { style: { cardRounded: event.target.checked } })}
        />
      </label>
      <label className="flex h-10 items-center justify-between gap-3 border-b border-oxford/6 text-sm">
        <span>Thumbnail rounded corners</span>
        <input
          type="checkbox"
          className="size-4 accent-oxford"
          checked={Boolean(section.style.imageRounded)}
          onChange={(event) => patch(section.id, { style: { imageRounded: event.target.checked } })}
        />
      </label>
      {automatic.length === 0 && slugs.length === 0 ? (
        <p className="text-xs text-oxford/50">
          {categoryId ? "Products assigned to this category appear here." : "No products in this section yet."}
        </p>
      ) : null}
      {automatic.map((product) => (
        <div key={product.slug} className="flex items-center gap-2 rounded-xl bg-cream/80 p-2">
          {productThumbnail(product) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={productThumbnail(product)} alt="" className="size-12 object-cover" />
          ) : (
            <div className="size-12 bg-transparent" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-oxford">{localizedName(product, locale)}</p>
            <p className="text-[11px] text-oxford/45">From this category</p>
          </div>
        </div>
      ))}
      {slugs.map((slug, index) => {
        const product = catalog.products.find((item) => item.slug === slug);
        if (!product) return null;
        return (
          <div key={slug} className="flex items-center gap-2 rounded-xl bg-cream/80 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {productThumbnail(product) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={productThumbnail(product)} alt="" className="size-12 object-cover" />
            ) : (
              <div className="size-12 bg-transparent" />
            )}
            <p className="min-w-0 flex-1 truncate text-sm text-oxford">{localizedName(product, locale)}</p>
            <button
              type="button"
              className="text-xs text-oxford"
              onClick={() => {
                if (index === 0) return;
                const next = [...slugs];
                [next[index - 1], next[index]] = [next[index], next[index - 1]];
                setSlugs(next);
              }}
            >
              Up
            </button>
            <button
              type="button"
              className="text-xs text-oxford"
              onClick={() => {
                if (index >= slugs.length - 1) return;
                const next = [...slugs];
                [next[index + 1], next[index]] = [next[index], next[index + 1]];
                setSlugs(next);
              }}
            >
              Down
            </button>
            <button type="button" className="text-xs text-red-700" onClick={() => setSlugs(slugs.filter((item) => item !== slug))}>
              Remove
            </button>
          </div>
        );
      })}
      <select
        className="h-10 w-full rounded-xl border border-oxford/12 bg-white px-3 text-sm"
        value=""
        onChange={(event) => {
          const slug = event.target.value;
          if (slug) setSlugs([...slugs, slug]);
        }}
      >
        <option value="">{catalog.ready ? "Add product…" : "Loading products…"}</option>
        {available.map((product) => (
          <option key={product.slug} value={product.slug}>
            {localizedName(product, locale)}
          </option>
        ))}
      </select>
    </div>
  );
}
