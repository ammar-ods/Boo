import { CartPage } from "@/components/shop/cart-page";
import { getBundles, getLiveCatalog } from "@/lib/local-db";

export const revalidate = 60;

export default async function CartRoute() {
  const [products, bundles] = await Promise.all([getLiveCatalog(), getBundles()]);
  return <CartPage products={products} bundles={bundles} />;
}
