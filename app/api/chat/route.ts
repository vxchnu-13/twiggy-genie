import { z } from "zod";
import { chat, Extra, type Message } from "../../../lib/agent";
import { getUser } from "../../../lib/auth";
import type { User } from "../../../lib/commerce";

const Body = z.object({
  message: z.string().trim().min(1).max(1000),
  // The client keeps the conversation. No "system" role is accepted from outside.
  history: z.array(z.looseObject({ role: z.enum(["user", "assistant", "tool"]) })).max(200).default([]),
  extra: Extra.default({ allergens: [] }),
});

// Keep the last few turns, always starting at a user message so tool calls stay paired.
function recent(history: Message[]) {
  const starts = history.flatMap((m, i) => (m.role === "user" ? [i] : []));
  return history.slice(starts.at(-6) ?? 0);
}

export async function POST(req: Request) {
  const user = await getUser(req);
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid input" }, { status: 400 });
  const { message, history, extra } = body.data;
  try {
    const messages: Message[] = [...recent(history as Message[]), { role: "user", content: message }];
    return Response.json(await chat(user as unknown as User, messages, extra));
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Genie is busy. Please try again." }, { status: 502 });
  }
}
