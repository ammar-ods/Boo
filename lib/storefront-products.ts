import type { Bundle } from "@/lib/bundles";
import { getFeaturedProducts, getProductsByCategory, getProductsBySlugs } from "@/lib/local-db";
import type { SiteSection } from "@/lib/site";

const SHELF_SIZE = 8;

export function slugsOnDisplay(sections: SiteSection[], bundles: Bundle[] = []) {
  const slugs: string[] = [];
  const bundlesVisible = sections.some((section) => section.visible !== false && section.type === "bundles");
  for (const section of sections) {
    if (section.visible === false) continue;
    if (section.type !== "products" && section.type !== "suggestions") continue;
    for (const slug of section.content.productSlugs ?? []) {
      if (slug) slugs.push(slug);
    }
  }
  if (bundlesVisible) {
    for (const bundle of bundles) {
      for (const slug of bundle.productSlugs ?? []) {
        if (slug) slugs.push(slug);
      }
    }
  }
  return [...new Set(slugs)];
}

function needsOpenShelf(sections: SiteSection[]) {
  return sections.some(
    (section) =>
      section.visible !== false &&
      section.type === "products" &&
      !(section.content.productSlugs ?? []).filter(Boolean).length,
  );
}

export async function productsForSections(sections: SiteSection[], bundles: Bundle[] = [], category?: string) {
  const slugs = slugsOnDisplay(sections, bundles);
  const [chosen, featured, inCategory] = await Promise.all([
    getProductsBySlugs(slugs),
    needsOpenShelf(sections) && !category ? getFeaturedProducts(SHELF_SIZE) : Promise.resolve([]),
    category ? getProductsByCategory(category) : Promise.resolve([]),
  ]);
  const seen = new Set<string>();
  const products = [];
  for (const product of [...inCategory, ...featured, ...chosen]) {
    if (seen.has(product.slug)) continue;
    seen.add(product.slug);
    products.push(product);
  }
  return products;
}
