"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminCookieName, isValidAdminSession } from "@/lib/admin-auth";
import { getCatalog, getSite, saveSite, upsertProduct } from "@/lib/local-db";
import { normalizeCategoryId, sellingPrice, type Product } from "@/lib/products";
import type { CategoryDiscount, CategoryDiscountSnapshot } from "@/lib/site";

async function requireAdmin() {
  const token = (await cookies()).get(adminCookieName())?.value;
  if (!(await isValidAdminSession(token))) redirect("/manage-shop/login");
}

function snapshotOf(product: Product): CategoryDiscountSnapshot {
  return {
    slug: product.slug,
    discounted: Boolean(product.discounted),
    saleEgp: product.saleEgp,
    discountPercent: product.discountPercent,
  };
}

function restoreProduct(product: Product, snap: CategoryDiscountSnapshot): Product {
  return {
    ...product,
    discounted: Boolean(snap.discounted),
    saleEgp: snap.saleEgp,
    discountPercent: snap.discountPercent,
  };
}

function discountFromCurrent(product: Product, percent: number): Product {
  const list = Math.max(0, Number(product.priceEgp) || 0);
  const current = sellingPrice(product);
  const sale = Math.max(1, Math.round(current * (1 - percent / 100)));
  if (!list || sale >= list) {
    return { ...product, discounted: false, saleEgp: undefined, discountPercent: undefined };
  }
  return {
    ...product,
    discounted: true,
    saleEgp: sale,
    discountPercent: Math.min(99, Math.max(1, Math.round((1 - sale / list) * 100))),
  };
}

function revalidateShop(categoryId: string) {
  revalidatePath("/");
  revalidatePath("/catalog");
  revalidatePath("/manage-shop/promo");
  revalidatePath("/manage-shop/products");
  revalidatePath(`/p/${categoryId}`);
}

async function restoreCategory(products: Product[], discount: CategoryDiscount) {
  const bySlug = new Map(discount.previous.map((item) => [item.slug, item]));
  for (const product of products) {
    const snap = bySlug.get(product.slug);
    if (!snap) continue;
    await upsertProduct(restoreProduct(product, snap));
  }
}

export async function applyCategoryDiscount(formData: FormData) {
  await requireAdmin();
  const categoryId = normalizeCategoryId(String(formData.get("categoryId") || ""));
  const percent = Math.min(99, Math.max(1, Math.round(Number(formData.get("percent") || 0))));
  if (!categoryId || !percent) {
    redirect(`/manage-shop/promo?error=${encodeURIComponent("Choose a category and a discount from 1 to 99.")}`);
  }
  const site = await getSite();
  let products = await getCatalog();
  const existing = (site.promo.categoryDiscounts ?? []).find((item) => item.categoryId === categoryId);
  if (existing) {
    await restoreCategory(products, existing);
    products = await getCatalog();
  }
  const inCategory = products.filter((product) => normalizeCategoryId(product.category) === categoryId);
  if (!inCategory.length) {
    redirect(`/manage-shop/promo?error=${encodeURIComponent("That category has no products.")}`);
  }
  const previous = inCategory.map(snapshotOf);
  for (const product of inCategory) {
    await upsertProduct(discountFromCurrent(product, percent));
  }
  const next: CategoryDiscount = {
    id: existing?.id || crypto.randomUUID(),
    categoryId,
    percent,
    appliedAt: new Date().toISOString(),
    previous,
  };
  await saveSite({
    ...site,
    promo: {
      ...site.promo,
      categoryDiscounts: [...(site.promo.categoryDiscounts ?? []).filter((item) => item.categoryId !== categoryId), next],
    },
  });
  revalidateShop(categoryId);
  redirect(`/manage-shop/promo?discounted=${encodeURIComponent(categoryId)}`);
}

export async function clearCategoryDiscount(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") || "");
  const site = await getSite();
  const current = (site.promo.categoryDiscounts ?? []).find((item) => item.id === id);
  if (!current) redirect("/manage-shop/promo");
  const products = await getCatalog();
  await restoreCategory(products, current);
  await saveSite({
    ...site,
    promo: {
      ...site.promo,
      categoryDiscounts: (site.promo.categoryDiscounts ?? []).filter((item) => item.id !== id),
    },
  });
  revalidateShop(current.categoryId);
  redirect("/manage-shop/promo?cleared=1");
}
