// Safety rules. Pure functions, no database, so they are easy to test.
const ALIASES: Record<string, string> = {
  groundnut: "peanut", milk: "dairy", lactose: "dairy", wheat: "gluten", soya: "soy",
  nut: "tree_nut", cashew: "tree_nut", almond: "tree_nut", prawn: "shellfish", shrimp: "shellfish",
};

// "Peanuts" -> ["peanut"]. "nuts" blocks both kinds, to be safe.
export function normalizeAllergen(text: string): string[] {
  const word = text.trim().toLowerCase().replace(/[\s-]+/g, "_").replace(/s$/, "");
  if (word === "nut") return ["peanut", "tree_nut"];
  return [ALIASES[word] ?? word];
}

export type Dish = { veg_type: string; jain_friendly: boolean; allergens: string[] };
export type Eater = { diet: string; allergens: string[] };

// Returns why this user must not get the dish, or null if it is safe.
export function unsafeReason(dish: Dish, user: Eater): string | null {
  const blocked = user.allergens.flatMap(normalizeAllergen);
  const hit = dish.allergens.find((a) => blocked.includes(a));
  if (hit) return `contains your allergen: ${hit}`;
  if (user.diet === "veg" && dish.veg_type !== "veg") return "not vegetarian";
  if (user.diet === "jain" && (dish.veg_type !== "veg" || !dish.jain_friendly)) return "not Jain";
  if (user.diet === "eggetarian" && dish.veg_type === "nonveg") return "not eggetarian";
  return null;
}

// hours is "10:00-23:00" or "18:00-02:00" (past midnight), in IST.
export function isOpen(r: { is_open: boolean; open_hours: string }, now = new Date()) {
  if (!r.is_open) return false;
  const ist = new Date(now.getTime() + 330 * 60_000);
  const time = ist.toISOString().slice(11, 16);
  const [from, to] = r.open_hours.split("-");
  return from <= to ? time >= from && time < to : time >= from || time < to;
}

// Straight line distance at 20 km/h.
export function travelMinutes(lat1: number, lng1: number, lat2: number, lng2: number) {
  const rad = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  const km = 12742 * Math.asin(Math.sqrt(a));
  return Math.ceil((km / 20) * 60);
}

export function orderStatus(minutes: number, prep: number, travel: number) {
  if (minutes < 1) return "PLACED";
  if (minutes < 2) return "ACCEPTED";
  if (minutes < 2 + prep) return "PREPARING";
  if (minutes < 2 + prep + travel) return "OUT_FOR_DELIVERY";
  return "DELIVERED";
}

// True when the request says nothing about what to eat, so we must ask instead of guessing.
const FILLER = new Set(("a an the i me my we us it that this some something anything whatever nice good tasty " +
  "best great food eat order get give want need make have please pls can could you for to of one two three " +
  "hi hello hey surprise").split(" "));

export function isVague(text: string) {
  return text.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).every((w) => FILLER.has(w));
}
