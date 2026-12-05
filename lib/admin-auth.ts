const COOKIE = "boo_admin_session";
const MARKER = "boo_admin";
const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

function secret() {
  return (
    process.env.ADMIN_SECRET ||
    process.env.ADMIN_PASSWORD ||
    "change-me-in-env"
  );
}

async function hmac(message: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(message),
  );
  return [...new Uint8Array(sig)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function adminCookieName() {
  return COOKIE;
}

export function adminMarkerName() {
  return MARKER;
}

export function adminAuthCookieOptions(httpOnly: boolean) {
  return {
    httpOnly,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  };
}

export async function createAdminSessionToken() {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 7;
  const payload = `ok.${exp}`;
  return `${payload}.${await hmac(payload)}`;
}

export async function isValidAdminSession(token?: string | null) {
  if (process.env.NODE_ENV === "production" && !productionSecretReady()) return false;
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [flag, exp, sig] = parts;
  const payload = `${flag}.${exp}`;
  const expected = await hmac(payload);
  if (expected.length !== sig.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i += 1) {
    mismatch |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  }
  if (mismatch !== 0 || flag !== "ok") return false;
  return Number(exp) > Date.now();
}

function productionSecretReady() {
  const value = process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD || "";
  return Boolean(value) && value !== "boo-studio" && value !== "change-me-in-env";
}

export function verifyAdminPassword(password: string) {
  if (process.env.NODE_ENV === "production" && !productionSecretReady()) return false;
  const expected = process.env.ADMIN_PASSWORD || "boo-studio";
  const actualBytes = new TextEncoder().encode(password);
  const expectedBytes = new TextEncoder().encode(expected);
  const length = Math.max(actualBytes.length, expectedBytes.length);
  let mismatch = actualBytes.length === expectedBytes.length ? 0 : 1;
  for (let i = 0; i < length; i += 1) {
    mismatch |= (actualBytes[i] ?? 0) ^ (expectedBytes[i] ?? 0);
  }
  return mismatch === 0;
}
