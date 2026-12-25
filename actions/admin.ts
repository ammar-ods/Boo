"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  adminAuthCookieOptions,
  adminCookieName,
  adminMarkerName,
  createAdminSessionToken,
  isValidAdminSession,
  verifyAdminPassword,
} from "@/lib/admin-auth";
import { inquiryStatusSchema } from "@/lib/schemas/inquiry";
import { deleteOrder, getOrder, getSite, saveOrder, saveSite } from "@/lib/local-db";
import { clearLoginFailures, clientIp, loginLocked, recordLoginFailure } from "@/lib/login-limit";
import { loc, promoDay, type PromoCode, type ShopFormField } from "@/lib/site";

export async function loginAdmin(formData: FormData) {
  const ip = clientIp(await headers());
  if (await loginLocked(ip)) {
    redirect("/manage-shop/login?error=locked");
  }
  const password = String(formData.get("password") ?? "");
  if (password.length > 1000) {
    const locked = await recordLoginFailure(ip);
    redirect(locked ? "/manage-shop/login?error=locked" : "/manage-shop/login?error=1");
  }
  if (!verifyAdminPassword(password)) {
    const locked = await recordLoginFailure(ip);
    redirect(locked ? "/manage-shop/login?error=locked" : "/manage-shop/login?error=1");
  }
  await clearLoginFailures(ip);
  const jar = await cookies();
  jar.set(adminCookieName(), await createAdminSessionToken(), adminAuthCookieOptions(true));
  jar.set(adminMarkerName(), "1", adminAuthCookieOptions(false));
  redirect("/manage-shop");
}

export async function logoutAdmin() {
  const jar = await cookies();
  jar.delete(adminCookieName());
  jar.delete(adminMarkerName());
  redirect("/manage-shop/login");
}

async function requireAdmin() {
  const token = (await cookies()).get(adminCookieName())?.value;
  if (!(await isValidAdminSession(token))) redirect("/manage-shop/login");
}

export async function updateInquiryStatus(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = inquiryStatusSchema.parse(String(formData.get("status") ?? "pending"));
  const quotedRaw = String(formData.get("quoted_price") ?? "");
  const quoted_price = quotedRaw ? Number(quotedRaw) : null;
  const current = await getOrder(id);
  if (!current) throw new Error("Order not found");

  await saveOrder({
    ...current,
    status,
    quoted_price,
    updated_at: new Date().toISOString(),
  });
  revalidatePath("/manage-shop/inquiries");
  revalidatePath(`/manage-shop/inquiries/${id}`);
}

export async function deleteInquiry(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/manage-shop/inquiries?error=missing");
  try {
    await deleteOrder(id);
  } catch {
    redirect("/manage-shop/inquiries?error=delete");
  }
  revalidatePath("/manage-shop/inquiries");
  revalidatePath("/manage-shop/inquiries", "layout");
  revalidatePath("/manage-shop/inquiries", "page");
  redirect("/manage-shop/inquiries?deleted=1");
}

export async function savePromo(formData: FormData) {
  const token = (await cookies()).get(adminCookieName())?.value;
  if (!(await isValidAdminSession(token))) redirect("/manage-shop/login");
  const site = await getSite();
  await saveSite({
    ...site,
    chrome: {
      ...site.chrome,
      payPhone: String(formData.get("payPhone") ?? "").trim() || site.chrome.payPhone,
    },
    promo: {
      live: formData.get("live") === "on",
      text: {
        ar: String(formData.get("textAr") ?? ""),
        en: String(formData.get("textEn") ?? ""),
      },
      image: String(formData.get("image") ?? ""),
      codes: parsePromoCodes(formData.get("codes"), site.promo.codes),
      categoryDiscounts: site.promo.categoryDiscounts ?? [],
    },
  });
  revalidatePath("/");
  revalidatePath("/checkout");
  revalidatePath("/manage-shop/promo");
}

export async function saveShopSettings(formData: FormData) {
  const token = (await cookies()).get(adminCookieName())?.value;
  if (!(await isValidAdminSession(token))) redirect("/manage-shop/login");
  const site = await getSite();
  await saveSite({
    ...site,
    chrome: {
      ...site.chrome,
      whatsappPhone: String(formData.get("whatsappPhone") ?? "").trim(),
      payPhone: String(formData.get("payPhone") ?? "").trim() || site.chrome.payPhone,
      showDiscipline: formData.get("showDiscipline") === "on",
      fontEn: String(formData.get("fontEn") ?? site.chrome.fontEn).trim() || site.chrome.fontEn,
      fontAr: String(formData.get("fontAr") ?? site.chrome.fontAr).trim() || site.chrome.fontAr,
    },
    commerce: {
      ...site.commerce,
      shippingPrice: Math.max(0, Number(formData.get("shippingPrice") || 0)),
      freeShippingMin: Math.max(0, Number(formData.get("freeShippingMin") || 0)),
      shippingLabel: {
        ar: String(formData.get("shippingLabelAr") ?? site.commerce.shippingLabel.ar),
        en: String(formData.get("shippingLabelEn") ?? site.commerce.shippingLabel.en),
      },
      shippingDetails: {
        ar: String(formData.get("shippingDetailsAr") ?? site.commerce.shippingDetails.ar),
        en: String(formData.get("shippingDetailsEn") ?? site.commerce.shippingDetails.en),
      },
      contactEmail: String(formData.get("contactEmail") ?? "").trim(),
      contactFields: site.commerce.contactFields,
      checkoutFields: site.commerce.checkoutFields,
      codBlockCustom: formData.get("codBlockCustom") === "on",
      expressEnabled: formData.get("expressEnabled") === "on",
      expressPrice: Math.max(0, Number(formData.get("expressPrice") || 0)),
      expressLabel: {
        ar: String(formData.get("expressLabelAr") ?? site.commerce.expressLabel?.ar ?? "طلب سريع"),
        en: String(formData.get("expressLabelEn") ?? site.commerce.expressLabel?.en ?? "Express order"),
      },
      expressHint: {
        ar: String(formData.get("expressHintAr") ?? site.commerce.expressHint?.ar ?? "").slice(0, 300),
        en: String(formData.get("expressHintEn") ?? site.commerce.expressHint?.en ?? "").slice(0, 300),
      },
      giftEnabled: formData.get("giftEnabled") === "on",
      giftPrice: Math.max(0, Number(formData.get("giftPrice") || 0)),
      giftLabel: {
        ar: String(formData.get("giftLabelAr") ?? site.commerce.giftLabel?.ar ?? "خليها هدية").slice(0, 80),
        en: String(formData.get("giftLabelEn") ?? site.commerce.giftLabel?.en ?? "Make it a Gift").slice(0, 80),
      },
      giftHint: {
        ar: String(formData.get("giftHintAr") ?? site.commerce.giftHint?.ar ?? "").slice(0, 300),
        en: String(formData.get("giftHintEn") ?? site.commerce.giftHint?.en ?? "").slice(0, 300),
      },
    },
  });
  revalidatePath("/");
  revalidatePath("/catalog");
  revalidatePath("/checkout");
  revalidatePath("/contact");
  revalidatePath("/manage-shop/settings");
  revalidatePath("/manage-shop/forms");
}

export async function saveFormsSettings(formData: FormData) {
  const token = (await cookies()).get(adminCookieName())?.value;
  if (!(await isValidAdminSession(token))) redirect("/manage-shop/login");
  const site = await getSite();
  await saveSite({
    ...site,
    commerce: {
      ...site.commerce,
      contactFields: parseFormFields(formData.get("contactFields"), site.commerce.contactFields),
      checkoutFields: parseFormFields(formData.get("checkoutFields"), site.commerce.checkoutFields),
    },
  });
  revalidatePath("/");
  revalidatePath("/checkout");
  revalidatePath("/contact");
  revalidatePath("/manage-shop/forms");
}

function parsePromoCodes(raw: FormDataEntryValue | null, fallback: PromoCode[]): PromoCode[] {
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw) as PromoCode[];
    if (!Array.isArray(parsed)) return fallback;
    return parsed
      .map((item) => {
        const startsAt = promoDay(item.startsAt);
        const endsAt = promoDay(item.endsAt);
        return {
          id: String(item.id || crypto.randomUUID()),
          code: String(item.code || "").trim().toUpperCase(),
          percent: Math.min(100, Math.max(0, Number(item.percent) || 0)),
          active: item.active !== false,
          ...(startsAt ? { startsAt } : {}),
          ...(endsAt ? { endsAt } : {}),
        };
      })
      .filter((item) => item.code);
  } catch {
    return fallback;
  }
}

function parseFormFields(raw: FormDataEntryValue | null, fallback: ShopFormField[]): ShopFormField[] {
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw) as ShopFormField[];
    if (!Array.isArray(parsed) || parsed.length === 0) return fallback;
    return parsed.map((item, index) => ({
      id: String(item.id || `field-${index}`),
      key: String(item.key || `field_${index}`).trim() || `field_${index}`,
      type: item.type === "email" || item.type === "tel" || item.type === "textarea" ? item.type : "text",
      required: Boolean(item.required),
      enabled: item.enabled !== false,
      label: loc(String(item.label?.ar ?? item.key), String(item.label?.en ?? item.key)),
    }));
  } catch {
    return fallback;
  }
}
