import { createToken, hashPassword } from "../../../../lib/auth";
import { createUser } from "../../../../lib/users";
import { Credentials, Profile } from "../../../../lib/validate";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = Credentials.and(Profile).safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid input" }, { status: 400 });
  const { email, password } = parsed.data;
  const id = await createUser(email, hashPassword(password), parsed.data);
  if (!id) return Response.json({ error: "Email already used" }, { status: 409 });
  return Response.json({ token: await createToken(id) }, { status: 201 });
}
