export type Api = (url: string, body?: object, method?: string) => Promise<any>;

const ART: [RegExp, string][] = [
  [/biryani|rice|khichdi/i, "🍛"], [/dosa|idli|vada|upma|paratha|bhature/i, "🫓"], [/noodle/i, "🍜"],
  [/salad|chaat|bowl|quinoa/i, "🥗"], [/fish|prawn|crab/i, "🍤"], [/chicken|mutton|rogan/i, "🍗"],
  [/jamun|rasmalai|brownie|custard/i, "🍮"], [/thali/i, "🍱"],
];
export const art = (name: string) => ART.find(([r]) => r.test(name))?.[1] ?? "🍲";

export function Dot({ type }: { type?: string }) {
  if (!type) return null;
  const label = type === "veg" ? "Veg" : type === "egg" ? "Contains egg" : "Non-veg";
  return <span className={`dot ${type === "veg" ? "veg" : "nonveg"}`} role="img" aria-label={label} title={label} />;
}
