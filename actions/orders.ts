"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminCookieName, isValidAdminSession } from "@/lib/admin-auth";
import { cartBreakdown } from "@/lib/commerce";
import { FORM_LIMITS } from "@/lib/form-limits";
import { getBundles, getCatalogProduct, getSite, saveOrder } from "@/lib/local-db";
import { productOptions, productThumbnail, sellingPrice } from "@/lib/products";
import { inquiryStatusSchema } from "@/lib/schemas/inquiry";

async function requireAdmin() {
  const token = (await cookies()).get(adminCookieName())?.value;
  if (!(await isValidAdminSession(token))) redirect("/manage-shop/login");
}

type ManualLine = {
  slug?: string;
  quantity?: number;
  color?: string;
  priceEgp?: number;
  printText?: string;
  length?: string;
  width?: string;
};

function clip(value: string, max: number) {
  return value.trim().slice(0, max);
}

function orderDate(raw: string) {
  const value = raw.trim();
  if (!value) return new Date().toISOString();
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();
  return parsed.toISOString();
}

export async function createManualOrder(formData: FormData) {
  await requireAdmin();
  const fail = (message: string) => redirect(`/manage-shop/inquiries/new?error=${encodeURIComponent(message)}`);
  const site = await getSite();
  const bundles = await getBundles();
  let lines: ManualLine[] = [];
  try {
    const parsed = JSON.parse(String(formData.get("items") || "[]")) as ManualLine[];
    if (Array.isArray(parsed)) lines = parsed;
  } catch {
    fail("Add at least one product.");
  }

  const items = [];
  for (const line of lines.slice(0, 30)) {
    const slug = clip(String(line.slug || ""), 80);
    const quantity = Math.floor(Number(line.quantity));
    if (!slug || !Number.isFinite(quantity) || quantity < 1 || quantity > 99) continue;
    const product = await getCatalogProduct(slug);
    const bundle = bundles.find((row) => row.slug === slug);
    if (!product && !bundle) continue;
    const choices = product ? productOptions(product).choices : [];
    const color = clip(String(line.color || ""), 40);
    const selected = product ? (choices.includes(color) ? color : choices[0] || "") : "";
    const fallback = product ? sellingPrice(product, selected || undefined) : Math.max(0, Number(bundle?.priceEgp) || 0);
    const priceEgp = Math.max(0, Math.round(Number(line.priceEgp ?? fallback) || 0));
    if (!priceEgp) continue;
    items.push({
      slug,
      name: product?.name || bundle?.name || slug,
      quantity,
      color: color || choices[0] || "",
      priceEgp,
      image: product ? productThumbnail(product) : bundle?.image || "",
      custom: Boolean(product && product.customizable !== false),
      printText: clip(String(line.printText || ""), FORM_LIMITS.print),
      dimensions: {
        length: clip(String(line.length || ""), FORM_LIMITS.dimension),
        width: clip(String(line.width || ""), FORM_LIMITS.dimension),
      },
    });
  }
  if (!items.length) fail("Add at least one product.");

  const name = clip(String(formData.get("name") || ""), FORM_LIMITS.name);
  const phone = clip(String(formData.get("phone") || ""), FORM_LIMITS.phone);
  const email = clip(String(formData.get("email") || ""), FORM_LIMITS.email);
  const address = clip(String(formData.get("address") || ""), FORM_LIMITS.address);
  const notes = clip(String(formData.get("notes") || ""), FORM_LIMITS.notes);
  const source = clip(String(formData.get("source") || "manual"), 40);
  const sourceNote = clip(String(formData.get("sourceNote") || ""), 80);
  if (name.length < 2 || phone.length < 8) fail("Name and WhatsApp number are required.");

  const statusParsed = inquiryStatusSchema.safeParse(String(formData.get("status") || "pending"));
  const status = statusParsed.success ? statusParsed.data : "pending";
  const paymentMethod = String(formData.get("payment") || "cod");
  const transferPhone = clip(String(formData.get("transferPhone") || ""), FORM_LIMITS.phone);
  const subtotal = items.reduce((sum, item) => sum + item.priceEgp * item.quantity, 0);
  const discount = Math.max(0, Math.round(Number(formData.get("discount") || 0)));
  const shippingOverride = String(formData.get("shipping") || "").trim();
  const breakdown = cartBreakdown(subtotal, site.commerce, null, {
    express: formData.get("express") === "on",
    gift: formData.get("gift") === "on",
  });
  const shippingCharged =
    shippingOverride === ""
      ? breakdown.shippingCharged
      : Math.max(0, Math.round(Number(shippingOverride) || 0));
  const appliedDiscount = Math.min(subtotal, discount);
  const total = Math.max(0, subtotal - appliedDiscount + shippingCharged + breakdown.expressCharged + breakdown.giftCharged);
  const created = orderDate(String(formData.get("orderDate") || ""));
  const first = items[0];
  const summary = items
    .map((item) => {
      const size = item.dimensions.length || item.dimensions.width ? ` ${item.dimensions.length || "?"}×${item.dimensions.width || "?"}` : "";
      const print = item.printText ? ` “${item.printText}”` : "";
      return `${item.quantity}× ${item.name}${item.color ? ` (${item.color}${size})` : size}${print}`;
    })
    .join(", ");
  const paymentLabel =
    paymentMethod === "online"
      ? `Payment: online transfer${transferPhone ? ` from ${transferPhone}` : ""}`
      : paymentMethod === "paid"
        ? "Payment: paid"
        : paymentMethod === "unpaid"
          ? "Payment: unpaid"
          : "Payment: cash on delivery";

  const order = await saveOrder({
    id: crypto.randomUUID(),
    reference_code: "",
    product_slug: first?.slug ?? "manual",
    product_name: summary,
    customer_name: name,
    customer_email: email || null,
    customer_phone: phone,
    material: first?.color || null,
    quantity: items.reduce((sum, item) => sum + item.quantity, 0),
    notes: [
      address,
      notes,
      sourceNote ? `Source: ${source} · ${sourceNote}` : `Source: ${source}`,
      appliedDiscount ? `Discount −${appliedDiscount} EGP` : "",
      shippingCharged ? `Shipping ${shippingCharged} EGP` : "Shipping: free",
      breakdown.expressCharged ? `Express ${breakdown.expressCharged} EGP` : "",
      breakdown.giftCharged ? `Gift wrap ${breakdown.giftCharged} EGP — whole box, no invoice inside` : "",
      `Total ${total} EGP`,
      paymentLabel,
    ]
      .filter(Boolean)
      .join("\n"),
    status,
    quoted_price: total,
    mockup_path: first?.image || "",
    production_paths: items.map((item) => item.image).filter(Boolean).slice(1),
    canvas_json: {
      items,
      fields: { name, phone, email, address, notes },
      views: items.filter((item) => item.image).map((item) => ({ id: item.slug, label: item.name, url: item.image })),
      uploads: [],
      commerce: {
        subtotal,
        discount: appliedDiscount,
        shippingCharged,
        shippingFree: shippingCharged === 0,
        expressCharged: breakdown.expressCharged,
        express: breakdown.express,
        giftCharged: breakdown.giftCharged,
        gift: breakdown.gift,
        total,
      },
      express: breakdown.express,
      gift: breakdown.gift,
      payment: { method: paymentMethod, transferPhone, receiptUrl: "" },
      source,
      sourceNote,
      manual: true,
    },
    created_at: created,
    updated_at: new Date().toISOString(),
    cleanup_requested_at: null,
  });

  revalidatePath("/manage-shop");
  revalidatePath("/manage-shop/inquiries");
  redirect(`/manage-shop/inquiries/${order.id}`);
}
