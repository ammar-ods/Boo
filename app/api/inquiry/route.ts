import { NextResponse } from "next/server";
import { readCustomerFile } from "@/lib/customer-file";
import { saveOrder } from "@/lib/local-db";
import { inquirySchema } from "@/lib/schemas/inquiry";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

function fileError(error: unknown) {
  const code = error instanceof Error ? error.message : "";
  if (code === "file_large" || code === "file_type") {
    return NextResponse.json({ ok: false, error: code }, { status: 400 });
  }
  return null;
}

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const parsed = inquirySchema.safeParse({
      productSlug: formData.get("productSlug"),
      productName: formData.get("productName"),
      customerName: formData.get("customerName"),
      customerEmail: formData.get("customerEmail") || "",
      customerPhone: formData.get("customerPhone"),
      material: formData.get("material") || "Standard",
      quantity: Number(formData.get("quantity") || 1),
      notes: formData.get("notes") || "",
    });

    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid inquiry" },
        { status: 400 },
      );
    }

    const mockup = formData.get("mockup");
    if (!(mockup instanceof File) || mockup.size === 0) {
      return NextResponse.json(
        { ok: false, error: "Mockup thumbnail is missing." },
        { status: 400 },
      );
    }

    const extraViews = formData
      .getAll("viewMockups")
      .filter((item): item is File => item instanceof File && item.size > 0);
    const production = formData
      .getAll("production")
      .filter((item): item is File => item instanceof File && item.size > 0);

    const supabase = createAdminClient();
    const id = crypto.randomUUID();
    const stamp = Date.now();

    const mockupFile = await readCustomerFile(mockup);
    const mockupFileName = `orders/${id}-mockup.${mockupFile.ext}`;
    const { error: mockupUploadError } = await supabase.storage
      .from("uploads")
      .upload(mockupFileName, Buffer.from(mockupFile.bytes), {
        contentType: mockupFile.contentType,
        upsert: true,
      });
    if (mockupUploadError) {
      return NextResponse.json(
        { ok: false, error: `Failed to upload mockup: ${mockupUploadError.message}` },
        { status: 500 },
      );
    }
    const { data: mockupPublicUrlData } = supabase.storage
      .from("uploads")
      .getPublicUrl(mockupFileName);

    const productionPaths: string[] = [];
    for (const file of extraViews) {
      const saved = await readCustomerFile(file);
      const viewFileName = `orders/${id}-view-${crypto.randomUUID()}.${saved.ext}`;
      const { error } = await supabase.storage
        .from("uploads")
        .upload(viewFileName, Buffer.from(saved.bytes), {
          contentType: saved.contentType,
          upsert: true,
        });
      if (!error) {
        productionPaths.push(supabase.storage.from("uploads").getPublicUrl(viewFileName).data.publicUrl);
      }
    }
    for (const file of production) {
      const saved = await readCustomerFile(file);
      const prodFileName = `orders/${id}-${stamp}-${crypto.randomUUID()}.${saved.ext}`;
      const { error } = await supabase.storage
        .from("uploads")
        .upload(prodFileName, Buffer.from(saved.bytes), {
          contentType: saved.contentType,
          upsert: true,
        });
      if (!error) {
        productionPaths.push(supabase.storage.from("uploads").getPublicUrl(prodFileName).data.publicUrl);
      }
    }

    let canvasJson: unknown = null;
    const rawJson = formData.get("canvasJson");
    if (typeof rawJson === "string" && rawJson) {
      try {
        canvasJson = JSON.parse(rawJson);
      } catch {
        canvasJson = null;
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
      mockup_path: mockupPublicUrlData.publicUrl,
      production_paths: productionPaths,
      canvas_json: canvasJson,
      created_at: now,
      updated_at: now,
      cleanup_requested_at: null,
    });
    const referenceCode = order.reference_code;

    return NextResponse.json({
      ok: true,
      referenceCode,
      whatsappUrl: buildWhatsAppUrl({
        referenceCode,
        productName: parsed.data.productName,
        quantity: parsed.data.quantity || 1,
      }),
    });
  } catch (error) {
    const rejected = fileError(error);
    if (rejected) return rejected;
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Inquiry submission failed",
      },
      { status: 500 },
    );
  }
}
