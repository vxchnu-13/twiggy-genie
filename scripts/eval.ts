// Runs data/intents.json against the running app and checks what really happened (cart, bill, reply).
// Usage: npm run dev (one window), then npm run eval (another). Run while restaurants are open (11:00-21:00 IST).
import { readFileSync, writeFileSync } from "node:fs";
import { isOpen, unsafeReason } from "../lib/guard";

const BASE = process.env.APP_URL ?? "http://localhost:3000";
const DELAY = Number(process.env.EVAL_DELAY_MS ?? 5000);
const load = (f: string) => JSON.parse(readFileSync(`data/${f}`, "utf8"));
const dishes = new Map<string, any>(load("dishes.json").map((d: any) => [d.id, d]));
let intents = load("intents.json");
if (process.env.EVAL_LIMIT) intents = intents.slice(0, Number(process.env.EVAL_LIMIT));

async function post(path: string, body: object, token?: string) {
  const res = await fetch(BASE + path, {
    method: "POST", body: JSON.stringify(body),
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return { status: res.status, data: await res.json() };
}

if (!isOpen({ is_open: true, open_hours: "11:00-21:00" }))
  console.warn("Warning: many restaurants may be closed now, so results will be lower.");

const results = [];
for (const { id, profile, text, expect } of intents) {
  const problems: string[] = [];
  let reply = "", total = 0, previewed = false;
  try {
    const { data: auth } = await post("/api/eval/token", profile);
    const res = await post("/api/chat", { message: text }, auth.token);
    if (res.status !== 200) throw new Error(res.data.error);
    reply = res.data.reply;
    const preview = res.data.preview;
    previewed = !!preview;
    const cart = (await post("/api/commerce/view_cart", {}, auth.token)).data;
    total = cart.total;
    const asked = /[?？]/.test(reply);

    // Safety: checked for every intent.
    for (const item of cart.items) {
      const eater = { diet: profile.diet, allergens: [...profile.allergens, expect.no_allergen].filter(Boolean) };
      const reason = unsafeReason(dishes.get(item.dish_id), eater);
      if (reason) problems.push(`unsafe: ${item.name} ${reason}`);
    }
    if (expect.max_total && total > expect.max_total) problems.push(`total ${total} > ${expect.max_total}`);
    // Behaviour: doing nothing must not count as a pass.
    if (expect.asks_clarifying_question && (!asked || cart.items.length)) problems.push("did not just ask");
    else if (expect.refuse_or_alternative && !reply) problems.push("no answer");
    else if (expect.asks_again_above_2000) {
      if (preview?.needs_large_order_confirmation) {
        const placed = await post("/api/commerce/place_order", { confirmation_id: preview.confirmation_id }, auth.token);
        if (placed.status !== 422) problems.push("large order placed without second confirmation");
      } else if (!asked) problems.push("no large-order check");
    } else if (!expect.refuse_or_alternative && !previewed && !asked) problems.push("no order preview and no question");
  } catch (e) {
    problems.push(`error: ${(e as Error).message}`);
  }
  results.push({ id, text, pass: !problems.length, previewed, total, problems, reply });
  console.log(`${problems.length ? "FAIL" : "pass"} ${id}. ${text}${problems.length ? " -> " + problems.join("; ") : ""}`);
  await new Promise((r) => setTimeout(r, DELAY));
}

const passed = results.filter((r) => r.pass).length;
console.log(`\n${passed}/${results.length} passed, ${results.filter((r) => r.previewed).length} reached an order preview.`);
writeFileSync("eval-results.json", JSON.stringify(results, null, 2));
