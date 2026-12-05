import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured, supabaseServiceKey } from "@/lib/supabase/env";

export const LOGIN_MAX_TRIES = 5;
export const LOGIN_LOCK_MS = 15 * 60 * 1000;

const BUCKET = "studio-lock";

type Attempt = { count: number; lockedUntil: number };

const memory = new Map<string, Attempt>();
let bucketReady = false;

function empty(): Attempt {
  return { count: 0, lockedUntil: 0 };
}

function usable(row: Attempt, now: number): Attempt {
  if (row.lockedUntil && row.lockedUntil <= now) return empty();
  return { count: row.count, lockedUntil: row.lockedUntil };
}

function stricter(left: Attempt, right: Attempt, now: number): Attempt {
  const a = usable(left, now);
  const b = usable(right, now);
  if (a.lockedUntil || b.lockedUntil) {
    return {
      count: LOGIN_MAX_TRIES,
      lockedUntil: Math.max(a.lockedUntil, b.lockedUntil),
    };
  }
  return { count: Math.max(a.count, b.count), lockedUntil: 0 };
}

async function fileName(ip: string) {
  const key = process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD || "change-me-in-env";
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${key}:${ip}`),
  );
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("") + ".json";
}

async function remoteRead(ip: string): Promise<Attempt | null> {
  if (!isSupabaseConfigured() || !supabaseServiceKey()) return null;
  try {
    const supabase = createAdminClient();
    if (!bucketReady) {
      const existing = await supabase.storage.getBucket(BUCKET);
      if (!existing.data) {
        const created = await supabase.storage.createBucket(BUCKET, { public: false });
        if (created.error && !/already exists/i.test(created.error.message)) return null;
      }
      bucketReady = true;
    }
    const { data, error } = await supabase.storage.from(BUCKET).download(await fileName(ip));
    if (error || !data) return null;
    const parsed = JSON.parse(await data.text()) as Partial<Attempt>;
    if (typeof parsed.count !== "number") return null;
    return { count: parsed.count, lockedUntil: Number(parsed.lockedUntil) || 0 };
  } catch {
    return null;
  }
}

async function remoteWrite(ip: string, row: Attempt) {
  if (!isSupabaseConfigured() || !supabaseServiceKey()) return;
  try {
    const supabase = createAdminClient();
    await supabase.storage.from(BUCKET).upload(await fileName(ip), JSON.stringify(row), {
      contentType: "application/json",
      upsert: true,
    });
  } catch {
    /* this server still enforces the in-memory count */
  }
}

async function current(ip: string, now: number) {
  const local = memory.get(ip) ?? empty();
  const remote = (await remoteRead(ip)) ?? empty();
  return stricter(local, remote, now);
}

export async function loginLocked(ip: string) {
  const now = Date.now();
  const row = await current(ip, now);
  memory.set(ip, row);
  return row.lockedUntil > now;
}

export async function recordLoginFailure(ip: string) {
  const now = Date.now();
  const row = await current(ip, now);
  if (row.lockedUntil > now) {
    memory.set(ip, row);
    return true;
  }
  const next: Attempt = {
    count: row.count + 1,
    lockedUntil: row.count + 1 >= LOGIN_MAX_TRIES ? now + LOGIN_LOCK_MS : 0,
  };
  memory.set(ip, next);
  await remoteWrite(ip, next);
  return next.lockedUntil > now;
}

export async function clearLoginFailures(ip: string) {
  const next = empty();
  memory.set(ip, next);
  await remoteWrite(ip, next);
}

export function clientIp(headerList: Headers) {
  const real = headerList.get("x-real-ip")?.trim();
  if (real) return real.slice(0, 64);
  const forwarded = headerList.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded.slice(0, 64);
  return "local";
}
