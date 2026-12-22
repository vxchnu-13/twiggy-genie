import type { z } from "zod";
import { sql } from "./db";
import type { Profile } from "./validate";

export async function createUser(email: string, passwordHash: string, p: z.infer<typeof Profile>) {
  const [row] = await sql`
    INSERT INTO users (email, password_hash, diet, allergens, budget, address, city, lat, lng)
    VALUES (${email}, ${passwordHash}, ${p.diet}, ${sql.json(p.allergens)}, ${p.budget},
            ${p.address}, ${p.city}, ${p.lat}, ${p.lng})
    ON CONFLICT (email) DO NOTHING RETURNING id`;
  return row?.id as number | undefined;
}
