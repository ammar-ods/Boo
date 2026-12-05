import { CUSTOMER_FILE_MAX_BYTES, sniffCustomerFile } from "@/lib/customer-file";
import { savePublicUpload } from "@/lib/local-db";

export function isOwnOrderUpload(url: string) {
  if (url.startsWith("/uploads/orders/")) return true;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      parsed.pathname.includes("/storage/v1/object/public/uploads/orders/")
    );
  } catch {
    return false;
  }
}

export async function persistCustomerUpload(url: string, filename: string) {
  if (isOwnOrderUpload(url)) return url;
  if (!url.startsWith("data:")) throw new Error("file_type");
  const match = url.match(/^data:[^;,]*;base64,([a-z0-9+/=\r\n]+)$/i);
  if (!match) throw new Error("file_type");
  const encoded = match[1].replace(/\s/g, "");
  if (Math.floor((encoded.length * 3) / 4) > CUSTOMER_FILE_MAX_BYTES) throw new Error("file_large");
  const buffer = Buffer.from(encoded, "base64");
  const sniffed = sniffCustomerFile(buffer);
  if (!sniffed) throw new Error("file_type");
  const stem = filename.replace(/[^\w.-]+/g, "").replace(/\.[^.]+$/, "") || "file";
  return savePublicUpload(
    "orders",
    `${Date.now()}-${stem}.${sniffed.ext}`,
    buffer,
    sniffed.contentType,
  );
}
