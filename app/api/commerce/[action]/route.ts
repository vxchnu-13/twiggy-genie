import { getUser } from "../../../../lib/auth";
import { actions } from "../../../../lib/actions";
import * as shop from "../../../../lib/commerce";

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const user = await getUser(req);
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const name = (await params).action;
  if (!Object.hasOwn(actions, name)) return Response.json({ error: "Unknown action" }, { status: 404 });
  const input = actions[name as keyof typeof actions].schema.safeParse(await req.json().catch(() => ({})));
  if (!input.success) return Response.json({ error: "Invalid input" }, { status: 400 });
  try {
    return Response.json(await actions[name as keyof typeof actions].run(user as unknown as shop.User, input.data));
  } catch (e) {
    if (e instanceof shop.Refused) return Response.json({ error: e.message }, { status: 422 });
    throw e;
  }
}
