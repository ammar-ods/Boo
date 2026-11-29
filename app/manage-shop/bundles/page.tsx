import { BundlesForm } from "@/components/admin/bundles-form";
import { getBundles, getCatalog } from "@/lib/local-db";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function BundlesAdminPage() {
  const [bundles, products] = await Promise.all([getBundles(), getCatalog()]);
  const active = products.filter((product) => !product.archived);

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-10 sm:px-8">
      <p className="font-script text-2xl text-boo-teal">storefront</p>
      <h1 className="mt-1 font-heading text-4xl text-oxford">Bundles</h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
        Packs are stored in Supabase, so both admins and the live shop see the same list. Hold Command or Ctrl to
        select more than one product.
      </p>
      <BundlesForm bundles={bundles} products={active} />
    </div>
  );
}
