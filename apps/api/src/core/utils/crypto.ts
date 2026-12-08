import crypto from "crypto";

const ALGO = "aes-256-gcm";
const IV_LENGTH = 12; // GCM recommended

function getKey(): Buffer | null {
  const raw = process.env.INTEGRATIONS_TOKEN_ENCRYPTION_KEY || "";
  if (!raw) return null;

  // Accept base64, hex, or plain passphrase (derived via sha256)
  try {
    if (/^[A-Fa-f0-9]{64}$/.test(raw)) {
      return Buffer.from(raw, "hex");
    }
    const b64 = Buffer.from(raw, "base64");
    if (b64.length === 32) return b64;
  } catch {
    // fall through
  }
  return crypto.createHash("sha256").update(raw).digest();
}

export function canEncryptTokens(): boolean {
  return !!getKey();
}

export function encryptSecret(plaintext: string): string {
  const key = getKey();
  if (!key) {
    throw new Error("INTEGRATIONS_TOKEN_ENCRYPTION_KEY is not configured");
  }
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${tag.toString("base64")}:${ciphertext.toString("base64")}`;
}

export function decryptSecret(payload: string | null | undefined): string | null {
  if (!payload) return null;
  const key = getKey();
  if (!key) return null;
  try {
    const parts = String(payload).split(":");
    if (parts.length !== 4 || parts[0] !== "v1") return null;
    const iv = Buffer.from(parts[1], "base64");
    const tag = Buffer.from(parts[2], "base64");
    const ciphertext = Buffer.from(parts[3], "base64");
    const decipher = crypto.createDecipheriv(ALGO, key, iv);
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return plaintext.toString("utf8");
  } catch {
    return null;
  }
}

export function maskSecret(secret: string | null | undefined): string {
  const s = String(secret || "");
  if (!s) return "******";
  if (s.length <= 10) return "******";
  return `${s.slice(0, 6)}...${s.slice(-4)}`;
}

export function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}
