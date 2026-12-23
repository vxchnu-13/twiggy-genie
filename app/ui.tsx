export type Api = (url: string, body?: object, method?: string) => Promise<any>;

// [name pattern, photo file in public/food, emoji shown if the photo is missing]
const ART: [RegExp, string, string][] = [
  [/biryani|rice|khichdi/i, "biryani", "🍛"], [/dosa|uttapam/i, "dosa", "🫓"], [/idli|vada|upma/i, "idli", "🫓"],
  [/noodle|manchurian|chilli|kung pao/i, "noodles", "🍜"], [/salad|chaat|bowl|quinoa/i, "salad", "🥗"],
  [/fish|prawn|crab/i, "seafood", "🍤"], [/paneer/i, "paneer", "🧀"], [/chicken|mutton|rogan/i, "chicken", "🍗"],
  [/jamun|rasmalai|brownie|custard/i, "dessert", "🍮"],
];

export function Photo({ name }: { name: string }) {
  const [, file, emoji] = ART.find(([r]) => r.test(name)) ?? [null, "default", "🍲"];
  const dish = name.replace(/ \(.*/, "").toLowerCase().replaceAll(" ", "-");
  // The dish's own photo sits on top; the category photo shows through if it is missing.
  return <div className="photo" aria-hidden="true">{emoji}<span style={{ backgroundImage: `url(/food/${dish}.jpg), url(/food/${file}.jpg)` }} /></div>;
}

export function Dot({ type }: { type?: string }) {
  if (!type) return null;
  const label = type === "veg" ? "Veg" : type === "egg" ? "Contains egg" : "Non-veg";
  return <span className={`dot ${type === "veg" ? "veg" : "nonveg"}`} role="img" aria-label={label} title={label} />;
}
