import Link from "next/link";
import { getCatalog, getSite } from "@/lib/local-db";
import { normalizeCategoryId, productThumbnail, sellingPrice } from "@/lib/products";
import { pick } from "@/lib/site";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; created?: string }>;
}) {
  const products = await getCatalog();
  const site = await getSite();
  const { error, created } = await searchParams;
  const labels = Object.fromEntries(
    (site.chrome.catalogSections ?? []).map((section) => [section.id, pick(section.label, "en") || section.id]),
  );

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
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="font-script text-2xl text-boo-orange">catalog</p>
          <h1 className="font-heading text-4xl">Products</h1>
        </div>
        <Link
          href="/manage-shop/products/new"
          className="rounded-full bg-boo-pink px-4 py-2 font-heading text-white"
        >
          New product
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => (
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
                  ? `${sellingPrice(product)} EGP · was ${product.priceEgp}`
                  : `${product.priceEgp || 100} EGP`}
              </p>
              {product.archived ? (
                <p className="text-xs text-boo-orange">Hidden from shop</p>
              ) : null}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
