import { z } from "zod";
import { getUser } from "../../../../lib/auth";
import * as shop from "../../../../lib/commerce";

const num = z.number().optional();
const orderId = z.object({ order_id: z.number().int().positive() });

// Each action = input rules + the function to run.
function action<T>(schema: z.ZodType<T>, run: (user: shop.User, input: T) => Promise<unknown>) {
  return { schema, run };
}

const actions: Record<string, { schema: z.ZodType<any>; run: (u: shop.User, i: any) => Promise<unknown> }> = {
  search_restaurants: action(z.object({
    cuisine: z.string().optional(), query: z.string().optional(), veg_only: z.boolean().optional(),
    max_price: num, min_rating: num, max_eta_minutes: num, min_spice: num, max_spice: num,
  }), shop.searchRestaurants),
  get_menu: action(z.object({ restaurant_id: z.string() }), (u, i) => shop.getMenu(u, i.restaurant_id)),
  add_to_cart: action(z.object({ dish_id: z.string(), quantity: z.number().int().min(0).max(50) }),
    (u, i) => shop.addToCart(u, i.dish_id, i.quantity)),
  view_cart: action(z.object({}), shop.viewCart),
  preview_order: action(z.object({}), shop.previewOrder),
  place_order: action(z.object({ confirmation_id: z.string().uuid(), confirm_large: z.boolean().optional() }),
    (u, i) => shop.placeOrder(u, i.confirmation_id, i.confirm_large)),
  track_order: action(orderId, (u, i) => shop.trackOrder(u, i.order_id)),
  cancel_order: action(orderId, (u, i) => shop.cancelOrder(u, i.order_id)),
};

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const user = await getUser(req);
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const name = (await params).action;
  if (!Object.hasOwn(actions, name)) return Response.json({ error: "Unknown action" }, { status: 404 });
  const input = actions[name].schema.safeParse(await req.json().catch(() => ({})));
  if (!input.success) return Response.json({ error: "Invalid input" }, { status: 400 });
  try {
    return Response.json(await actions[name].run(user as unknown as shop.User, input.data));
  } catch (e) {
    if (e instanceof shop.Refused) return Response.json({ error: e.message }, { status: 422 });
    throw e;
  }
}
