// Each action = what it does + input rules + the function to run. Used by the web API and the chat agent.
import { z } from "zod";
import * as shop from "./commerce";

const num = z.number().optional();
const orderId = z.object({ order_id: z.number().int().positive() });

function action<T>(description: string, schema: z.ZodType<T>, run: (user: shop.User, input: T) => Promise<unknown>) {
  return { description, schema: schema as z.ZodType<any>, run: run as (u: shop.User, i: any) => Promise<unknown> };
}

export const actions = {
  search_restaurants: action(
    "Search open, safe dishes in the user's city. 'query' matches part of a dish or restaurant name; use 'sweet' for desserts. Use few filters; retry with fewer if empty.",
    z.object({
      cuisine: z.string().optional(), query: z.string().optional(), veg_only: z.boolean().optional(),
      max_price: num, min_rating: num, max_eta_minutes: num, min_spice: num, max_spice: num,
    }), shop.searchRestaurants),
  get_menu: action("Full safe menu of one restaurant.",
    z.object({ restaurant_id: z.string() }), (u, i) => shop.getMenu(u, i.restaurant_id)),
  add_to_cart: action("Set the quantity of a dish in the cart. 0 removes it.",
    z.object({ dish_id: z.string(), quantity: z.number().int().min(0).max(50) }),
    (u, i) => shop.addToCart(u, i.dish_id, i.quantity)),
  view_cart: action("Show the cart.", z.object({}), shop.viewCart),
  preview_order: action("Bill and ETA for the cart. Shows the user a Confirm button.", z.object({}), shop.previewOrder),
  place_order: action("Place a previewed order.",
    z.object({ confirmation_id: z.string().uuid(), confirm_large: z.boolean().optional() }),
    (u, i) => shop.placeOrder(u, i.confirmation_id, i.confirm_large)),
  track_order: action("Status of an order.", orderId, (u, i) => shop.trackOrder(u, i.order_id)),
  cancel_order: action("Cancel an order. Only when the user asks.", orderId, (u, i) => shop.cancelOrder(u, i.order_id)),
};
