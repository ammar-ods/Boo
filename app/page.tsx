import { SiteCanvas } from "@/components/cms/site-canvas";
import { getBundles, getSite, productCountsByCategory } from "@/lib/local-db";
import { productsForSections } from "@/lib/storefront-products";

export const revalidate = 60;

export default async function HomePage() {
  const [site, bundles] = await Promise.all([getSite(), getBundles()]);
  const [products, categoryCounts] = await Promise.all([
    productsForSections(site.sections, bundles),
    productCountsByCategory(),
  ]);
  return <SiteCanvas products={products} bundles={bundles} categoryCounts={categoryCounts} />;
}
