import { getUser } from "../../../lib/auth";
import { sql } from "../../../lib/db";
import { Profile } from "../../../lib/validate";

const unauthorized = () => Response.json({ error: "Unauthorized" }, { status: 401 });

export async function GET(req: Request) {
  const user = await getUser(req);
  return user ? Response.json(user) : unauthorized();
}

// PUT replaces the whole profile, so send every field.
export async function PUT(req: Request) {
  const user = await getUser(req);
  if (!user) return unauthorized();
  const parsed = Profile.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid input" }, { status: 400 });
  const p = parsed.data;
  await sql`UPDATE users SET diet=${p.diet}, allergens=${sql.json(p.allergens)}, budget=${p.budget},
    address=${p.address}, city=${p.city}, lat=${p.lat}, lng=${p.lng} WHERE id=${user.id}`;
  return Response.json({ ok: true });
}
