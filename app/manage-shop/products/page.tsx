import Link from "next/link";
import { getCatalog, getSite } from "@/lib/local-db";
import { normalizeCategoryId, optionListPrice, productThumbnail, sellingPrice } from "@/lib/products";
import { pick } from "@/lib/site";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; created?: string; deleted?: string; category?: string }>;
}) {
  const products = await getCatalog();
  const site = await getSite();
  const { error, created, deleted, category = "" } = await searchParams;
  const sections = site.chrome.catalogSections ?? [];
  const labels = Object.fromEntries(
    sections.map((section) => [section.id, pick(section.label, "en") || section.id]),
  );
  const selected = category.trim();
  const known = new Set(sections.map((section) => section.id));
  const visible = selected
    ? products.filter((product) => {
        const id = normalizeCategoryId(product.category);
        if (selected === "unassigned") return !id || !known.has(id);
        return id === selected;
      })
    : [];
  const unassignedCount = products.filter((product) => {
    const id = normalizeCategoryId(product.category);
    return !id || !known.has(id);
  }).length;

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8">
      {error ? (
        <p className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {decodeURIComponent(error)}
        </p>
      ) : null}
      {created ? (
        <p className="mb-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Saved {decodeURIComponent(created)}.
        </p>
      ) : null}
      {deleted ? (
        <p className="mb-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Product deleted.</p>
      ) : null}
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="font-script text-2xl text-boo-orange">catalog</p>
          <h1 className="font-heading text-4xl">{selected ? labels[selected] || (selected === "unassigned" ? "Unassigned" : selected) : "Products"}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {selected ? "Open a product to edit it." : "Choose a category to see its products."}
          </p>
        </div>
        <Link
          href={selected && selected !== "unassigned" ? `/manage-shop/products/new?category=${encodeURIComponent(selected)}` : "/manage-shop/products/new"}
          className="rounded-full bg-boo-pink px-4 py-2 font-heading text-white"
        >
          New product
        </Link>
      </div>

      {selected ? (
        <>
          <Link href="/manage-shop/products" className="mb-5 inline-flex text-sm text-boo-teal">
            ← All categories
          </Link>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((product) => (
              <Link
                key={product.slug}
                href={`/manage-shop/products/${product.slug}`}
                className="overflow-hidden rounded-[1.4rem] bg-white ring-1 ring-foreground/10 transition hover:-translate-y-0.5"
              >
                {productThumbnail(product) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={productThumbnail(product)} alt="" className="aspect-square w-full object-cover bg-[#f6f3ee]" />
                ) : (
                  <div className="aspect-square w-full bg-[#f6f3ee]" />
                )}
                <div className="p-4">
                  <p className="text-xs text-muted-foreground">
                    {labels[normalizeCategoryId(product.category)] || product.category || "Unassigned"}
                  </p>
                  <h2 className="font-heading text-xl">{product.name}</h2>
                  <p className="mt-1 text-sm text-oxford">
                    {product.discounted && (product.saleEgp || product.discountPercent)
                      ? `${sellingPrice(product)} EGP · was ${optionListPrice(product)}`
                      : `${sellingPrice(product) || product.priceEgp || 100} EGP`}
                  </p>
                  {product.archived ? <p className="text-xs text-boo-orange">Hidden from shop</p> : null}
                </div>
              </Link>
            ))}
          </div>
          {visible.length === 0 ? (
            <p className="rounded-[1.4rem] bg-white px-5 py-10 text-center text-sm text-muted-foreground ring-1 ring-foreground/10">
              No products in this category yet.
            </p>
          ) : null}
        </>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sections.map((section) => {
            const count = products.filter((product) => normalizeCategoryId(product.category) === section.id).length;
            return (
              <Link
                key={section.id}
                href={`/manage-shop/products?category=${encodeURIComponent(section.id)}`}
                className="overflow-hidden rounded-[1.4rem] bg-white ring-1 ring-foreground/10 transition hover:-translate-y-0.5"
              >
                {section.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={section.image} alt="" className="aspect-[4/3] w-full bg-[#f6f3ee] object-cover" />
                ) : (
                  <div className="aspect-[4/3] w-full bg-[#f6f3ee]" />
                )}
                <div className="p-4">
                  <h2 className="font-heading text-xl">{pick(section.label, "en") || section.id}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {count} {count === 1 ? "product" : "products"}
                  </p>
                </div>
              </Link>
            );
          })}
          {unassignedCount ? (
            <Link
              href="/manage-shop/products?category=unassigned"
              className="flex min-h-40 flex-col justify-end rounded-[1.4rem] bg-white p-4 ring-1 ring-foreground/10 transition hover:-translate-y-0.5"
            >
              <h2 className="font-heading text-xl">Unassigned</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {unassignedCount} {unassignedCount === 1 ? "product" : "products"}
              </p>
            </Link>
          ) : null}
        </div>
      )}
    </div>
  );
}
