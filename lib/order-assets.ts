export async function uploadOrderAsset(file: File) {
  const data = new FormData();
  data.set("file", file);
  const response = await fetch("/api/order-assets", { method: "POST", body: data });
  const payload = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!response.ok || !payload.url) {
    throw new Error(payload.error || "Upload failed");
  }
  return payload.url;
}

export async function storeOrderAsset(file: File) {
  return uploadOrderAsset(file);
}
