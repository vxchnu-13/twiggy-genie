// All food actions. The web API now, and MCP + chat later, call these same functions.
// Restaurant descriptions are never selected, so injected text cannot reach the AI.
import { sql } from "./db";
import { isOpen, orderStatus, travelMinutes, unsafeReason } from "./guard";

export class Refused extends Error {}
export type User = {
  id: number; diet: string; allergens: string[]; budget: number;
  city: string; lat: number | null; lng: number | null;
};

function travel(user: User, r: any) {
  if (user.lat == null || user.lng == null) throw new Refused("Add your location to your profile");
  return travelMinutes(user.lat, user.lng, r.lat, r.lng);
}

export type Filters = {
  cuisine?: string; query?: string; veg_only?: boolean; max_price?: number; min_rating?: number;
  max_eta_minutes?: number; min_spice?: number; max_spice?: number;
};

export async function searchRestaurants(user: User, f: Filters) {
  const rows = await sql`
    SELECT d.id AS dish_id, d.name AS dish, d.price, d.spice_level, d.prep_minutes, d.veg_type,
      d.jain_friendly, d.allergens, r.id, r.name, r.cuisine, r.rating, r.lat, r.lng, r.is_open, r.open_hours
    FROM dishes d JOIN restaurants r ON r.id = d.restaurant_id
    WHERE lower(r.city) = lower(${user.city}) ORDER BY r.rating DESC, d.rating DESC`;
  const found = new Map<string, any>();
  const sweetCuisine = /^(sweets?|desserts?)$/i.test(f.cuisine ?? "");
  const q = sweetCuisine ? "sweet" : f.query?.toLowerCase();
  for (const d of rows as any[]) {
    const eta = 2 + d.prep_minutes + travel(user, d);
    if (!isOpen(d as any) || unsafeReason(d as any, user)) continue;
    if (f.veg_only && d.veg_type !== "veg") continue;
    if (f.cuisine && !sweetCuisine && d.cuisine.toLowerCase() !== f.cuisine.toLowerCase()) continue;
    // "sweet" is a taste, not part of a dish name, so match known desserts.
    if (q && /^(sweets?|desserts?)( dish(es)?| items?)?$/.test(q)) {
      if (!/jamun|rasmalai|brownie|halwa|kheer|payasam|ice ?cream|kulfi|laddu|jalebi|rasgulla|cake/i.test(d.dish)) continue;
    } else if (q && !d.dish.toLowerCase().includes(q) && !d.name.toLowerCase().includes(q)) continue;
    if (d.price > (f.max_price ?? Infinity) || d.rating < (f.min_rating ?? 0)) continue;
    if (eta > (f.max_eta_minutes ?? Infinity)) continue;
    if (d.spice_level < (f.min_spice ?? 0) || d.spice_level > (f.max_spice ?? 5)) continue;
    const r = found.get(d.id) ?? { id: d.id, name: d.name, cuisine: d.cuisine, rating: d.rating, dishes: [] };
    if (r.dishes.length < 3)
      r.dishes.push({ id: d.dish_id, name: d.dish, price: d.price, spice_level: d.spice_level, eta_minutes: eta });
    found.set(d.id, r);
  }
  return [...found.values()].slice(0, 10);
}

export async function getMenu(user: User, restaurantId: string) {
  const [r] = await sql`SELECT id, name, is_open, open_hours FROM restaurants WHERE id = ${restaurantId}`;
  if (!r) throw new Refused("Restaurant not found");
  const dishes = await sql`SELECT id, name, price, veg_type, jain_friendly, spice_level, allergens
    FROM dishes WHERE restaurant_id = ${restaurantId} ORDER BY id`;
  return {
    id: r.id, name: r.name, open: isOpen(r as any),
    dishes: dishes.filter((d: any) => !unsafeReason(d, user)),
  };
}

async function loadCart(db: any, userId: number) {
  return db`
    SELECT c.qty, d.id AS dish_id, d.name, d.price, d.prep_minutes, d.veg_type, d.jain_friendly,
      d.allergens, r.city, r.id AS restaurant_id, r.name AS restaurant, r.lat, r.lng, r.is_open, r.open_hours
    FROM cart_items c JOIN dishes d ON d.id = c.dish_id JOIN restaurants r ON r.id = d.restaurant_id
    WHERE c.user_id = ${userId} ORDER BY d.id`;
}

function summary(rows: any[]) {
  return {
    restaurant: rows[0]?.restaurant ?? null,
    items: rows.map((i) => ({ dish_id: i.dish_id, name: i.name, qty: i.qty, price: i.price })),
    total: rows.reduce((sum, i) => sum + i.price * i.qty, 0),
  };
}

export async function viewCart(user: User) {
  return summary(await loadCart(sql, user.id));
}

// Sets the quantity of a dish. 0 removes it.
export async function addToCart(user: User, dishId: string, qty: number) {
  if (qty === 0) {
    await sql`DELETE FROM cart_items WHERE user_id = ${user.id} AND dish_id = ${dishId}`;
    return viewCart(user);
  }
  const [d] = await sql`SELECT d.*, r.city, r.is_open, r.open_hours FROM dishes d
    JOIN restaurants r ON r.id = d.restaurant_id WHERE d.id = ${dishId}`;
  if (!d) throw new Refused("Dish not found");
  if (d.city.toLowerCase() !== user.city.toLowerCase()) throw new Refused("Dish is not available in your city");
  const reason = unsafeReason(d as any, user);
  if (reason) throw new Refused(`Cannot add ${d.name}: ${reason}`);
  if (!isOpen(d as any)) throw new Refused("Restaurant is closed");
  const cart = await loadCart(sql, user.id);
  if (cart.some((i: any) => i.restaurant_id !== d.restaurant_id))
    throw new Refused("Cart has items from another restaurant. Remove them first (quantity 0).");
  await sql`INSERT INTO cart_items (user_id, dish_id, qty) VALUES (${user.id}, ${dishId}, ${qty})
    ON CONFLICT (user_id, dish_id) DO UPDATE SET qty = ${qty}`;
  return viewCart(user);
}

// Checks every rule again, because the cart, profile or clock may have changed.
function checkCart(user: User, rows: any[]) {
  if (!rows.length) throw new Refused("Cart is empty");
  if (rows.some((i) => i.restaurant_id !== rows[0].restaurant_id)) throw new Refused("One restaurant per order");
  if (!isOpen(rows[0])) throw new Refused("Restaurant is closed");
  if (rows[0].city.toLowerCase() !== user.city.toLowerCase()) throw new Refused("Restaurant is not in your city");
  for (const i of rows) {
    const reason = unsafeReason(i, user);
    if (reason) throw new Refused(`Cannot order ${i.name}: ${reason}`);
  }
}

const cartKey = (rows: any[]) => rows.map((i) => `${i.dish_id}x${i.qty}@${i.price}`).join(",");

export async function previewOrder(user: User) {
  const rows = await loadCart(sql, user.id);
  checkCart(user, rows);
  const [c] = await sql`INSERT INTO confirmations (user_id, cart_key)
    VALUES (${user.id}, ${cartKey(rows)}) RETURNING id, expires_at`;
  const bill = summary(rows);
  return {
    ...bill,
    eta_minutes: 2 + Math.max(...rows.map((i: any) => i.prep_minutes)) + travel(user, rows[0]),
    over_budget: bill.total > user.budget,
    needs_large_order_confirmation: bill.total > 2000,
    confirmation_id: c.id, expires_at: c.expires_at,
  };
}

export async function placeOrder(user: User, confirmationId: string, confirmLarge = false) {
  // A transaction: if any check fails, nothing changes.
  return sql.begin(async (tx: any) => {
    // The row is marked used in one step, so two calls cannot both succeed.
    const [c] = await tx`UPDATE confirmations SET used = true WHERE id = ${confirmationId}
      AND user_id = ${user.id} AND NOT used AND expires_at > now() RETURNING cart_key`;
    if (!c) throw new Refused("Confirmation is invalid, used or expired. Preview again.");
    const rows = await loadCart(tx, user.id);
    checkCart(user, rows);
    if (cartKey(rows) !== c.cart_key) throw new Refused("Cart changed. Preview again.");
    const bill = summary(rows);
    if (bill.total > 2000 && !confirmLarge)
      throw new Refused(`Order is ₹${bill.total}, above ₹2000. Ask the user again, then send confirm_large.`);
    const prep = Math.max(...rows.map((i: any) => i.prep_minutes));
    const [o] = await tx`INSERT INTO orders (user_id, restaurant_id, items, total, prep_minutes, travel_minutes)
      VALUES (${user.id}, ${rows[0].restaurant_id}, ${tx.json(bill.items)}, ${bill.total},
        ${prep}, ${travel(user, rows[0])}) RETURNING id`;
    await tx`DELETE FROM cart_items WHERE user_id = ${user.id}`;
    return { order_id: o.id as number, total: bill.total, status: "PLACED" };
  });
}

export async function trackOrder(user: User, orderId: number) {
  const [o] = await sql`SELECT *, extract(epoch FROM now() - placed_at) / 60 AS minutes
    FROM orders WHERE id = ${orderId} AND user_id = ${user.id}`;
  if (!o) throw new Refused("Order not found");
  const status = o.cancelled ? "CANCELLED" : orderStatus(Number(o.minutes), o.prep_minutes, o.travel_minutes);
  return { order_id: o.id, status, items: o.items, total: o.total };
}

export async function cancelOrder(user: User, orderId: number) {
  const { status } = await trackOrder(user, orderId);
  if (status !== "PLACED" && status !== "ACCEPTED") throw new Refused(`Cannot cancel: order is ${status}`);
  await sql`UPDATE orders SET cancelled = true WHERE id = ${orderId} AND user_id = ${user.id}`;
  return { order_id: orderId, status: "CANCELLED" };
}
