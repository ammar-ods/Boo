export const CUSTOMER_FILE_MAX_BYTES = 5 * 1024 * 1024;

export const CUSTOMER_FILE_ACCEPT =
  "image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf";

const ALLOWED_EXT = new Set(["jpg", "jpeg", "png", "webp", "pdf"]);
const ALLOWED_TYPE = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export type CustomerFileKind = "jpeg" | "png" | "webp" | "pdf";

export type SniffedCustomerFile = {
  kind: CustomerFileKind;
  ext: "jpg" | "png" | "webp" | "pdf";
  contentType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
};

export function customerFileProblem(file: {
  name: string;
  type: string;
  size: number;
}): "large" | "type" | null {
  if (file.size > CUSTOMER_FILE_MAX_BYTES) return "large";
  if (file.size <= 0) return "type";
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_EXT.has(ext)) return "type";
  const type = file.type.toLowerCase();
  if (type && !ALLOWED_TYPE.has(type)) return "type";
  return null;
}

export function sniffCustomerFile(bytes: Uint8Array): SniffedCustomerFile | null {
  if (bytes.length === 0 || bytes.length > CUSTOMER_FILE_MAX_BYTES) return null;
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { kind: "jpeg", ext: "jpg", contentType: "image/jpeg" };
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { kind: "png", ext: "png", contentType: "image/png" };
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { kind: "webp", ext: "webp", contentType: "image/webp" };
  }
  if (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  ) {
    return { kind: "pdf", ext: "pdf", contentType: "application/pdf" };
  }
  return null;
}

export async function readCustomerFile(file: File) {
  const problem = customerFileProblem(file);
  if (problem === "large") throw new Error("file_large");
  if (problem) throw new Error("file_type");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const sniffed = sniffCustomerFile(bytes);
  if (!sniffed) throw new Error("file_type");
  return { bytes, ...sniffed };
}
