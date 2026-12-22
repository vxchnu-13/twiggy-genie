import { readFileSync } from "node:fs";
import { sql } from "../lib/db";

const dir = process.env.DATA_DIR ?? "data";
const load = (file: string) => JSON.parse(readFileSync(`${dir}/${file}`, "utf8"));
const restaurants = load("restaurants.json");
const dishes = load("dishes.json");
const json = ["open_hours", "allergens"];

async function insert(table: string, rows: Record<string, any>[], columns: string[]) {
  for (const row of rows) {
    const values = Object.fromEntries(columns.map((c) => {
      if (row[c] === undefined) throw new Error(`${table} ${row.id}: missing ${c}`);
      return [c, json.includes(c) ? sql.json(row[c]) : row[c]];
    }));
    await sql`INSERT INTO ${sql(table)} ${sql(values as any)} ON CONFLICT (id) DO NOTHING`;
  }
  console.log(`${table}: ${rows.length}`);
}

await insert("restaurants", restaurants, ["id", "name", "city", "cuisine", "description",
  "lat", "lng", "rating", "open_hours", "is_open", "price_band"]);
await insert("dishes", dishes, ["id", "restaurant_id", "name", "veg_type", "jain_friendly",
  "spice_level", "allergens", "price", "prep_minutes", "rating"]);
await sql.end();
