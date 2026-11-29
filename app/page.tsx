import { SiteCanvas } from "@/components/cms/site-canvas";
import { getBundles, getSite } from "@/lib/local-db";
import { productsForSections } from "@/lib/storefront-products";

export const revalidate = 60;

export default async function HomePage() {
  const [site, bundles] = await Promise.all([getSite(), getBundles()]);
  const products = await productsForSections(site.sections, bundles);
  return <SiteCanvas products={products} bundles={bundles} />;
}
