"use server";

import { readCustomerFile } from "@/lib/customer-file";
import { inquirySchema } from "@/lib/schemas/inquiry";
import { createAdminClient } from "@/lib/supabase/admin";
import { saveOrder } from "@/lib/local-db";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

export type SubmitInquiryResult =
  | { ok: true; referenceCode: string; whatsappUrl: string }
  | { ok: false; error: string };

export async function submitInquiry(formData: FormData): Promise<SubmitInquiryResult> {
  const parsed = inquirySchema.safeParse({
    productSlug: formData.get("productSlug"),
    productName: formData.get("productName"),
    customerName: formData.get("customerName"),
    customerEmail: formData.get("customerEmail") || "",
    customerPhone: formData.get("customerPhone"),
    material: formData.get("material"),
    quantity: Number(formData.get("quantity")),
    notes: formData.get("notes") || "",
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid inquiry" };
  }

    const mockup = formData.get("mockup");
  if (!(mockup instanceof File) || mockup.size === 0) {
    return { ok: false, error: "Mockup thumbnail is missing." };
  }

  const extraViews = formData
    .getAll("viewMockups")
    .filter((item): item is File => item instanceof File && item.size > 0);

  const production = formData
    .getAll("production")
    .filter((item): item is File => item instanceof File && item.size > 0);

  try {
    const supabase = createAdminClient();

    const id = crypto.randomUUID();
    const stamp = Date.now();

    // 1. Upload Mockup to Supabase Storage ('uploads' bucket)
    const mockupFile = await readCustomerFile(mockup);
    const mockupFileName = `orders/${id}-mockup.${mockupFile.ext}`;

    const { error: mockupUploadError } = await supabase.storage
      .from("uploads")
      .upload(mockupFileName, Buffer.from(mockupFile.bytes), {
        contentType: mockupFile.contentType,
        upsert: true,
      });

    if (mockupUploadError) {
      throw new Error(`Failed to upload mockup: ${mockupUploadError.message}`);
    }

    const { data: mockupPublicUrlData } = supabase.storage
      .from("uploads")
      .getPublicUrl(mockupFileName);
    
    const mockupPath = mockupPublicUrlData.publicUrl;

    // 2. Upload Production Files to Supabase Storage
    const productionPaths: string[] = [];
    for (const file of extraViews) {
      const saved = await readCustomerFile(file);
      const viewFileName = `orders/${id}-view-${crypto.randomUUID()}.${saved.ext}`;
      const { error: viewUploadError } = await supabase.storage
        .from("uploads")
        .upload(viewFileName, Buffer.from(saved.bytes), {
          contentType: saved.contentType,
          upsert: true,
        });
      if (!viewUploadError) {
        const { data: viewUrlData } = supabase.storage.from("uploads").getPublicUrl(viewFileName);
        productionPaths.push(viewUrlData.publicUrl);
      }
    }
    for (const file of production) {
      const saved = await readCustomerFile(file);
      const prodFileName = `orders/${id}-${stamp}-${crypto.randomUUID()}.${saved.ext}`;

      const { error: prodUploadError } = await supabase.storage
        .from("uploads")
        .upload(prodFileName, Buffer.from(saved.bytes), {
          contentType: saved.contentType,
          upsert: true,
        });

      if (!prodUploadError) {
        const { data: prodUrlData } = supabase.storage
          .from("uploads")
          .getPublicUrl(prodFileName);
        productionPaths.push(prodUrlData.publicUrl);
      }
    }

    const now = new Date().toISOString();
    const order = await saveOrder({
      id,
      reference_code: "",
      product_slug: parsed.data.productSlug,
      product_name: parsed.data.productName,
      customer_name: parsed.data.customerName,
      customer_email: parsed.data.customerEmail || null,
      customer_phone: parsed.data.customerPhone,
      material: parsed.data.material || "Standard",
      quantity: parsed.data.quantity || 1,
      notes: parsed.data.notes || null,
      status: "pending",
      quoted_price: null,
      mockup_path: mockupPath,
      production_paths: productionPaths,
      canvas_json: safeJson(formData.get("canvasJson")),
      created_at: now,
      updated_at: now,
      cleanup_requested_at: null,
    });

    return {
      ok: true,
      referenceCode: order.reference_code,
      whatsappUrl: buildWhatsAppUrl({
        referenceCode: order.reference_code,
        productName: parsed.data.productName,
        quantity: parsed.data.quantity || 1,
      }),
    };
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    return {
      ok: false,
      error: code === "file_large" || code === "file_type" ? code : "Inquiry submission failed",
    };
  }
}

function safeJson(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}