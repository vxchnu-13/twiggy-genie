import { checkPassword, createToken } from "../../../../lib/auth";
import { sql } from "../../../../lib/db";
import { Credentials } from "../../../../lib/validate";

export async function POST(req: Request) {
  const parsed = Credentials.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid input" }, { status: 400 });
  const [user] = await sql`SELECT id, password_hash FROM users WHERE email = ${parsed.data.email}`;
  if (!user || !checkPassword(parsed.data.password, user.password_hash))
    return Response.json({ error: "Wrong email or password" }, { status: 401 });
  return Response.json({ token: await createToken(user.id) });
}
