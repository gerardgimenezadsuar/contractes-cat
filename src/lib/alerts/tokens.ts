import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed links for the alert emails: `<uuid>.<signature>`. Nothing to store,
 * and a token made for one purpose is not valid for the other.
 * - confirm: carries a subscription id
 * - manage: carries a subscriber id (list and remove that person's alerts)
 */
export type TokenPurpose = "confirm" | "manage";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

function sign(secret: string, purpose: TokenPurpose, id: string): string {
  return createHmac("sha256", secret).update(`${purpose}:${id}`).digest("base64url");
}

export function createToken(secret: string, purpose: TokenPurpose, id: string): string {
  return `${id}.${sign(secret, purpose, id)}`;
}

/** The id inside a valid token, or null. */
export function readToken(secret: string, purpose: TokenPurpose, token: unknown): string | null {
  if (typeof token !== "string") return null;
  const [id, signature, ...rest] = token.split(".");
  if (!id || !signature || rest.length > 0 || !UUID.test(id)) return null;
  const given = Buffer.from(signature);
  const expected = Buffer.from(sign(secret, purpose, id));
  return given.length === expected.length && timingSafeEqual(given, expected) ? id : null;
}
