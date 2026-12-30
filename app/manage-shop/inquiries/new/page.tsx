import Link from "next/link";
import { ManualOrderForm } from "@/components/admin/manual-order-form";
import { getBundles, getCatalog, getSite } from "@/lib/local-db";
import { productOptions, productThumbnail, sellingPrice } from "@/lib/products";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function NewOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const [products, bundles, site] = await Promise.all([getCatalog(), getBundles(), getSite()]);
  const catalog = [
    ...products
      .filter((product) => !product.archived)
      .map((product) => ({
        slug: product.slug,
        name: product.name,
        priceEgp: sellingPrice(product),
        image: productThumbnail(product),
        options: productOptions(product).choices,
        optionPrices: Object.fromEntries(
          productOptions(product).choices.map((choice) => [choice, sellingPrice(product, choice)]),
        ),
        askDimensions: Boolean(product.askDimensions),
        kind: "product" as const,
      })),
    ...bundles.map((bundle) => ({
      slug: bundle.slug,
      name: bundle.name,
      priceEgp: Math.max(0, Number(bundle.priceEgp) || 0),
      image: bundle.image || "",
      options: [],
      askDimensions: false,
      kind: "bundle" as const,
    })),
  ];

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-10 sm:px-8">
      <Link href="/manage-shop/inquiries" className="text-sm text-boo-teal">
        ← All orders
      </Link>
      <h1 className="mt-2 font-heading text-4xl text-oxford">Add order</h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
        Use this for orders that arrive on WhatsApp, social media, or in person. The next order number is assigned when you save.
      </p>
      <div className="mt-6">
        <ManualOrderForm
          catalog={catalog}
          shippingPrice={site.commerce.shippingPrice || 0}
          expressPrice={site.commerce.expressPrice || 0}
          giftPrice={site.commerce.giftPrice || 0}
          expressEnabled={site.commerce.expressEnabled !== false}
          giftEnabled={site.commerce.giftEnabled !== false}
          error={error ? decodeURIComponent(error) : undefined}
        />
      </div>
    </div>
  );
}
