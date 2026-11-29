import { EnsureCmsPage } from "@/components/cms/ensure-cms-page";
import { SiteCanvas } from "@/components/cms/site-canvas";
import { getBundles, getSite } from "@/lib/local-db";
import { productsForSections } from "@/lib/storefront-products";

export const revalidate = 60;

export default async function BundlesPage() {
  const [site, bundles] = await Promise.all([getSite(), getBundles()]);
  const page = site.pages.find((item) => item.slug === "bundles");
  const products = await productsForSections(page?.sections ?? [], bundles);
  return (
    <>
      <EnsureCmsPage slug="bundles" title={{ ar: "الباقات", en: "Bundles" }} />
      <SiteCanvas products={products} bundles={bundles} />
    </>
  );
}
