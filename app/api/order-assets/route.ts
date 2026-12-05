import { NextResponse } from "next/server";
import { readCustomerFile } from "@/lib/customer-file";
import { savePublicUpload } from "@/lib/local-db";

export async function POST(request: Request) {
  try {
    const data = await request.formData();
    const file = data.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "file_type" }, { status: 400 });
    }
    const saved = await readCustomerFile(file);
    const url = await savePublicUpload(
      "orders",
      `design-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${saved.ext}`,
      Buffer.from(saved.bytes),
      saved.contentType,
    );
    return NextResponse.json({ url });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "file_large" || code === "file_type") {
      return NextResponse.json({ error: code }, { status: 400 });
    }
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
