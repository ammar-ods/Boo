import { ProductGrid } from "@/components/catalog/product-grid";
import { getLiveCatalog } from "@/lib/local-db";
import { CatalogIntro } from "@/components/shop/catalog-intro";
import { CatalogSections } from "@/components/shop/catalog-sections";
import { ShopRail } from "@/components/shop/shop-sidebar";

export const revalidate = 60;

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ collection?: string; q?: string; all?: string }>;
}) {
  const products = await getLiveCatalog();
  const { collection, q, all } = await searchParams;
  const showSections = !collection && !q && all !== "1";

  if (showSections) {
    return (
      <div className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-8 sm:py-16 lg:px-12">
        <CatalogSections />
      </div>
    );
  }

  return (
    <div className="py-4 sm:py-16">
      <ShopRail activeId={collection || (q ? undefined : "all")}>
        <CatalogIntro query={q} collection={collection} />
        <div className="mt-8">
          <ProductGrid products={products} collection={collection} query={q} />
        </div>
      </ShopRail>
    </div>
  );
}
