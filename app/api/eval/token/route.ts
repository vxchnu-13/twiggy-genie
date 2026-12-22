import { randomUUID } from "node:crypto";
import { createToken, hashPassword } from "../../../../lib/auth";
import { sql } from "../../../../lib/db";
import { createUser } from "../../../../lib/users";
import { Profile } from "../../../../lib/validate";

// Test contract: every call creates a fresh user.
export async function POST(req: Request) {
  const parsed = Profile.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid input" }, { status: 400 });
  const p = parsed.data;

  // Place the user at the centre of the city's restaurants.
  const [c] = await sql`SELECT min(city) AS city, avg(lat) AS lat, avg(lng) AS lng
    FROM restaurants WHERE lower(city) = lower(${p.city})`;
  if (!c.city) return Response.json({ error: "Unknown city" }, { status: 400 });

  const id = await createUser(`eval-${randomUUID()}@test.local`, hashPassword(randomUUID()),
    { ...p, city: c.city, lat: c.lat, lng: c.lng, address: `${c.city} centre` });
  return Response.json({ token: await createToken(id!) });
}
