import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// Encrypts small secrets kept in the database (the two-step sign-in keys) with AES-256-GCM.
// The key comes from APP_SECRET_KEY (32 random bytes, base64), which lives only in the server's environment,
// so a copy of the database alone does not give away anyone's codes.

function key(): Buffer {
  const raw = process.env.APP_SECRET_KEY;
  if (raw) {
    const k = Buffer.from(raw, "base64");
    if (k.length !== 32) throw new Error("APP_SECRET_KEY must be 32 bytes, base64 encoded (openssl rand -base64 32).");
    return k;
  }
  if (process.env.NODE_ENV === "production" && !process.env.ALLOW_DEV_SECRET_KEY) {
    throw new Error("APP_SECRET_KEY is not set. See docs/DEPLOY.md.");
  }
  // development and tests only
  return createHash("sha256").update("dei-portal-development-key-not-for-production").digest();
}

export function seal(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `v1.${iv.toString("base64url")}.${c.getAuthTag().toString("base64url")}.${body.toString("base64url")}`;
}

export function open(sealed: string): string {
  const [v, iv, tag, body] = sealed.split(".");
  if (v !== "v1" || !iv || !tag || !body) throw new Error("bad sealed value");
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(body, "base64url")), d.final()]).toString("utf8");
}
