import { createHash } from "crypto";

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function generateApiKey(): string {
  const chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  let result = "";
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  for (let i = 0; i < 32; i++) {
    result += chars[bytes[i] % chars.length];
  }
  return `poly_sk_${result}`;
}

export function getKeyPrefix(key: string): string {
  return key.substring(0, 11) + "...";
}
