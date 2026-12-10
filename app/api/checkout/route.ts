import { NextResponse } from "next/server";
import { getBundles, getCatalogProduct, persistOrderMedia, saveOrder, getSite } from "@/lib/local-db";
import { cartBreakdown, matchPromo } from "@/lib/commerce";
import { persistCustomerUpload } from "@/lib/customer-upload";
import { FORM_LIMITS, textTooLong } from "@/lib/form-limits";
import { productThumbnail, sellingPrice } from "@/lib/products";

type CheckoutItem = {
  slug: string;
  name: string;
  quantity: number;
  color: string;
  priceEgp: number;
  image?: string;
  custom?: boolean;
  printText?: string;
  dimensions?: { length?: string; width?: string };
  viewMockups?: { id?: string; label?: string; url: string }[];
  uploads?: { name?: string; url: string }[];
  gift?: boolean;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name?: string;
      phone?: string;
      address?: string;
      email?: string;
      notes?: string;
      fields?: Record<string, string>;
      promoCode?: string;
      express?: boolean;
      payment?: { method?: string; transferPhone?: string; receiptUrl?: string };
      items?: CheckoutItem[];
    };
    const site = await getSite();
    const requested = Array.isArray(body.items) ? body.items : [];
    const bundles = await getBundles();
    const items: CheckoutItem[] = [];
    for (const item of requested) {
      const quantity = Math.floor(Number(item.quantity));
      if (!Number.isFinite(quantity) || quantity < 1 || quantity > 99) {
        return NextResponse.json({ error: "Invalid quantity" }, { status: 400 });
      }
      if (
        (item.printText ?? "").length > FORM_LIMITS.print ||
        (item.dimensions?.length ?? "").length > FORM_LIMITS.dimension ||
        (item.dimensions?.width ?? "").length > FORM_LIMITS.dimension ||
        (item.color ?? "").length > 40
      ) {
        return NextResponse.json({ error: "too_long" }, { status: 400 });
      }
      const product = item.slug ? await getCatalogProduct(item.slug) : undefined;
      const bundle = bundles.find((row) => row.slug === item.slug);
      const priceEgp = product && !product.archived ? sellingPrice(product) : bundle ? Math.max(0, Number(bundle.priceEgp) || 0) : 0;
      if (!priceEgp) {
        return NextResponse.json({ error: "A cart item is no longer available" }, { status: 400 });
      }
      items.push({
        ...item,
        quantity,
        priceEgp,
        name: product?.name || bundle?.name || item.name || item.slug,
        gift: Boolean(item.gift) && site.commerce.giftEnabled !== false,
      });
    }
    const paymentMethod = body.payment?.method === "online" ? "online" : "cod";
    const fields: Record<string, string> = {};
    for (const [key, value] of Object.entries(body.fields ?? {}).slice(0, 30)) {
      fields[String(key).slice(0, 40)] = String(value ?? "");
    }
    const name = String(fields.name || body.name || "").trim();
    const phone = String(fields.phone || body.phone || "").trim();
    const address = String(fields.address || body.address || "").trim();
    if (!name || !phone || items.length === 0) {
      return NextResponse.json({ error: "Missing checkout fields" }, { status: 400 });
    }
    if (
      textTooLong(fields, site.commerce.checkoutFields) ||
      name.length > FORM_LIMITS.name ||
      phone.length > FORM_LIMITS.phone ||
      address.length > FORM_LIMITS.address ||
      String(body.email ?? "").length > FORM_LIMITS.email ||
      String(body.notes ?? "").length > FORM_LIMITS.notes ||
      String(body.promoCode ?? "").length > FORM_LIMITS.promo ||
      String(body.payment?.transferPhone ?? "").length > FORM_LIMITS.phone
    ) {
      return NextResponse.json({ error: "too_long" }, { status: 400 });
    }
    for (const field of (site.commerce.checkoutFields ?? []).filter((item) => item.enabled && item.required)) {
      if (!String(fields[field.key] ?? "").trim()) {
        return NextResponse.json({ error: "Missing checkout fields" }, { status: 400 });
      }
    }
    const hasCustom = items.some((item) => item.custom || (item.uploads?.length ?? 0) > 0);
    if (site.commerce.codBlockCustom !== false && hasCustom && paymentMethod === "cod") {
      return NextResponse.json({ error: "Custom orders must pay online" }, { status: 400 });
    }
    if (paymentMethod === "online" && (!body.payment?.transferPhone?.trim() || !body.payment?.receiptUrl)) {
      return NextResponse.json({ error: "Missing transfer details" }, { status: 400 });
    }
    const summary = items
      .map((item) => {
        const size =
          item.dimensions?.length || item.dimensions?.width
            ? ` ${item.dimensions.length || "?"}×${item.dimensions.width || "?"}`
            : "";
        const print = item.printText?.trim() ? ` “${item.printText.trim()}”` : "";
        const wrap = item.gift ? " · gift" : "";
        return `${item.quantity}× ${item.name} (${item.color}${size})${print}${wrap}`;
      })
      .join(", ");
    const subtotal = items.reduce((sum, item) => sum + item.priceEgp * item.quantity, 0);
    const promo = matchPromo(body.promoCode, site.promo.codes ?? []);
    const giftCount = items.reduce((sum, item) => sum + (item.gift ? item.quantity : 0), 0);
    const breakdown = cartBreakdown(subtotal, site.commerce, promo, {
      express: Boolean(body.express),
      giftCount,
    });
    const total = breakdown.total;
    const now = new Date().toISOString();
    const first = items[0];
    const catalogItem = first?.slug ? await getCatalogProduct(first.slug) : undefined;

    const viewFiles: { id: string; label: string; url: string }[] = [];
    const uploadFiles: { name: string; url: string }[] = [];
    for (const [itemIndex, item] of items.entries()) {
      for (const [index, view] of (item.viewMockups ?? []).entries()) {
        if (!view.url) continue;
        const url = await persistOrderMedia(view.url, `${item.slug || "item"}-${view.id || index}.jpg`);
        viewFiles.push({
          id: view.id || `${item.slug}-view-${index}`,
          label: view.label || view.id || `View ${index + 1}`,
          url,
        });
      }
      for (const [index, file] of (item.uploads ?? []).entries()) {
        if (!file.url) continue;
        const url = await persistCustomerUpload(file.url, file.name || `${item.slug}-upload-${index}`);
        uploadFiles.push({ name: file.name || `Upload ${index + 1}`, url });
      }
      if (!(item.viewMockups ?? []).length && item.image) {
        const url = await persistOrderMedia(item.image, `${item.slug || itemIndex}.jpg`);
        viewFiles.push({ id: item.slug, label: item.name, url });
      }
    }

    let receiptUrl = "";
    if (paymentMethod === "online" && body.payment?.receiptUrl) {
      receiptUrl = await persistCustomerUpload(body.payment.receiptUrl, "receipt.jpg");
    }

    const previewPaths = viewFiles.map((item) => item.url).filter(Boolean);
    const uploadPaths = uploadFiles.map((item) => item.url).filter(Boolean);
    const mockup =
      previewPaths[0] ||
      first?.image ||
      (catalogItem ? productThumbnail(catalogItem) : "") ||
      "";

    const order = await saveOrder({
      id: crypto.randomUUID(),
      reference_code: "",
      product_slug: first?.slug ?? "cart",
      product_name: summary,
      customer_name: name,
      customer_email: String(fields.email || body.email || "").trim() || null,
      customer_phone: phone,
      material: first?.color ?? null,
      quantity: items.reduce((sum, item) => sum + item.quantity, 0),
      notes: [
        address,
        fields.notes || body.notes,
        breakdown.discount ? `Promo ${breakdown.promoCode} −${breakdown.discount} EGP` : "",
        breakdown.shippingFree ? "Shipping: free" : `Shipping ${breakdown.shippingCharged} EGP`,
        breakdown.expressCharged ? `Express ${breakdown.expressCharged} EGP` : "",
        breakdown.giftCharged
          ? `Gift wrap ${breakdown.giftCharged} EGP (${items
              .filter((item) => item.gift)
              .map((item) => `${item.quantity}× ${item.name}`)
              .join(", ")}) — no invoice in those boxes`
          : "",
        `Total ${total} EGP`,
        paymentMethod === "online"
          ? `Payment: online transfer from ${body.payment?.transferPhone}`
          : "Payment: cash on delivery",
      ]
        .filter(Boolean)
        .join("\n"),
      status: "pending",
      quoted_price: total,
      mockup_path: mockup,
      production_paths: [...previewPaths.slice(1), ...uploadPaths, receiptUrl].filter(Boolean),
      canvas_json: {
        items,
        fields,
        views: viewFiles,
        uploads: uploadFiles,
        commerce: breakdown,
        express: breakdown.express,
        gift: breakdown.gift,
        payment: {
          method: paymentMethod,
          transferPhone: body.payment?.transferPhone?.trim() || "",
          receiptUrl,
        },
      },
      created_at: now,
      updated_at: now,
      cleanup_requested_at: null,
    });
    return NextResponse.json({ ref: order.reference_code });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "file_large" || code === "file_type" || code === "too_long") {
      return NextResponse.json({ error: code }, { status: 400 });
    }
    const message = code === "Upload failed" ? "Upload failed" : "Checkout failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
