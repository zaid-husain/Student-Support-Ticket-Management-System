import crypto from "crypto";

export function generateToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateTicketReference(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "TKT-";
  for (let i = 0; i < 8; i++) {
    const randomByte = crypto.randomBytes(1)[0];
    result += chars[randomByte % chars.length];
  }
  return result;
}
