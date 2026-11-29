"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminCookieName, isValidAdminSession } from "@/lib/admin-auth";
import type { Bundle } from "@/lib/bundles";
import { saveBundles } from "@/lib/local-db";

export async function saveBundleList(bundles: Bundle[]) {
  const token = (await cookies()).get(adminCookieName())?.value;
  if (!(await isValidAdminSession(token))) redirect("/manage-shop/login");
  await saveBundles(bundles);
  revalidatePath("/");
  revalidatePath("/bundles");
  revalidatePath("/cart");
  revalidatePath("/manage-shop/bundles");
}
