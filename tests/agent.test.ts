import { test } from "node:test";
import assert from "node:assert";

test("chat rules can only make the profile stricter", async () => {
  process.env.DATABASE_URL ??= "postgresql://x:x@localhost/x"; // never connected here
  const { applyExtra } = await import("../lib/agent");
  const user = { id: 1, diet: "veg", allergens: ["dairy"], budget: 500, city: "Pune", lat: 0, lng: 0 };
  const out = applyExtra(user, { allergens: ["Peanuts"], diet: "eggetarian" });
  assert.equal(out.diet, "veg");
  assert.deepEqual(out.allergens.sort(), ["dairy", "peanut"]);
  assert.equal(applyExtra(user, { allergens: [], diet: "jain" }).diet, "jain");
});
