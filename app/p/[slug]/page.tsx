import { notFound, unstable_rethrow } from "next/navigation";
import { cookies } from "next/headers";
import { EnsureCmsPage } from "@/components/cms/ensure-cms-page";
import { SiteCanvas } from "@/components/cms/site-canvas";
import { adminCookieName, isValidAdminSession } from "@/lib/admin-auth";
import { getBundles, getSite } from "@/lib/local-db";
import { productsForSections } from "@/lib/storefront-products";
import { pageSlugify, pick, RESERVED_PAGE_SLUGS } from "@/lib/site";

export const revalidate = 60;

async function adminSession() {
  try {
    const token = (await cookies()).get(adminCookieName())?.value;
    return await isValidAdminSession(token);
  } catch (error) {
    unstable_rethrow(error);
    return false;
  }
}

export default async function CmsPageView({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug: raw } = await params;
  const slug = pageSlugify(decodeURIComponent(raw || ""));
  if (!slug || RESERVED_PAGE_SLUGS.has(slug)) notFound();
  const site = await getSite();
  const page = site.pages.find((item) => item.slug === slug);
  if (!page?.visible && !(await adminSession())) notFound();
  const bundles = await getBundles();
  const sections = page?.sections ?? [];
  const category = sections.some((section) => section.visible !== false && section.type === "products") ? slug : undefined;
  const products = await productsForSections(sections, bundles, category);
  return (
    <>
      <EnsureCmsPage slug={slug} />
      <SiteCanvas products={products} bundles={bundles} />
    </>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: raw } = await params;
  const slug = pageSlugify(decodeURIComponent(raw || ""));
  const site = await getSite();
  const page = site.pages.find((item) => item.slug === slug);
  if (!page) return { title: "Boo" };
  return { title: `${pick(page.title, "en") || page.slug} — Boo` };
}
