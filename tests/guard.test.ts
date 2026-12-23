import { test } from "node:test";
import assert from "node:assert";
import { isOpen, isVague, orderStatus, unsafeReason } from "../lib/guard";

const dish = { veg_type: "veg", jain_friendly: false, allergens: ["peanut"] };

test("allergen and diet rules", () => {
  assert.ok(unsafeReason(dish, { diet: "veg", allergens: ["Peanuts"] }));
  assert.ok(unsafeReason(dish, { diet: "veg", allergens: ["nuts"] }));
  assert.ok(unsafeReason(dish, { diet: "jain", allergens: [] }));
  assert.ok(unsafeReason({ ...dish, veg_type: "egg" }, { diet: "veg", allergens: [] }));
  assert.equal(unsafeReason(dish, { diet: "veg", allergens: ["dairy"] }), null);
});

test("opening hours past midnight, IST", () => {
  const r = { is_open: true, open_hours: "18:00-02:00" };
  assert.ok(isOpen(r, new Date("2026-12-22T19:30:00Z"))); // 01:00 IST
  assert.ok(!isOpen(r, new Date("2026-12-22T06:30:00Z"))); // 12:00 IST
  assert.ok(!isOpen({ ...r, is_open: false }, new Date("2026-12-22T19:30:00Z")));
});

test("order status", () => {
  assert.equal(orderStatus(0, 10, 5), "PLACED");
  assert.equal(orderStatus(5, 10, 5), "PREPARING");
  assert.equal(orderStatus(20, 10, 5), "DELIVERED");
});

test("vague requests", () => {
  for (const t of ["something nice", "make it two", "surprise me"]) assert.ok(isVague(t), t);
  for (const t of ["something spicy under 300", "I want prawn curry", "get me a light jain lunch", "कुछ तीखा"])
    assert.ok(!isVague(t), t);
});
