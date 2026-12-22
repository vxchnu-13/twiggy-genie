import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

const sha = (t: string) => createHash("sha256").update(t).digest("hex");

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
}

export function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(scryptSync(password, salt, 32), Buffer.from(hash, "hex"));
}

// We store only the token's hash, so a database leak does not leak tokens.
export async function createToken(userId: number) {
  const token = randomBytes(32).toString("hex");
  await sql`INSERT INTO sessions (token_hash, user_id) VALUES (${sha(token)}, ${userId})`;
  return token;
}

// Returns the user for "Authorization: Bearer <token>", or null.
export async function getUser(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return null;
  const [user] = await sql`
    SELECT u.id, u.email, u.diet, u.allergens, u.budget, u.address, u.city, u.lat, u.lng
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${sha(token)} AND s.expires_at > now()`;
  return user ?? null;
}
