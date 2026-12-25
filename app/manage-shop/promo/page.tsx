import { CategoryDiscountForm } from "@/components/admin/category-discount-form";
import { PromoForm } from "@/components/admin/promo-form";
import { getCatalog, getSite } from "@/lib/local-db";
import { normalizeCategoryId } from "@/lib/products";
import { pick } from "@/lib/site";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function PromoPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; discounted?: string; cleared?: string }>;
}) {
  const site = await getSite();
  const products = await getCatalog();
  const { error, discounted, cleared } = await searchParams;
  const categories = (site.chrome.catalogSections ?? []).map((section) => ({
    id: section.id,
    label: pick(section.label, "en") || section.id,
    count: products.filter((product) => normalizeCategoryId(product.category) === section.id).length,
  }));
  const labels = Object.fromEntries(categories.map((category) => [category.id, category.label]));
  return (
    <div className="mx-auto w-full max-w-2xl px-5 py-10 sm:px-8">
      <p className="font-script text-2xl text-boo-teal">studio</p>
      <h1 className="mt-1 font-heading text-4xl text-oxford">Promo popup</h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
        Visitors see a centered square offer on the storefront until they close it. You control the copy,
        optional image, and whether it is live.
      </p>
      {error ? (
        <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{decodeURIComponent(error)}</p>
      ) : null}
      {discounted ? (
        <p className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Category discount applied to {labels[discounted] || discounted}.
        </p>
      ) : null}
      {cleared ? (
        <p className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Category discount removed.</p>
      ) : null}
      <PromoForm
        live={site.promo.live}
        textAr={site.promo.text.ar}
        textEn={site.promo.text.en}
        image={site.promo.image}
        payPhone={site.chrome.payPhone}
        codes={site.promo.codes ?? []}
      />
      <CategoryDiscountForm
        categories={categories}
        discounts={(site.promo.categoryDiscounts ?? []).map((item) => ({
          ...item,
          label: labels[item.categoryId] || item.categoryId,
        }))}
      />
    </div>
  );
}
