import { test } from "node:test";
import assert from "node:assert";
import { checkPassword, hashPassword } from "../lib/auth";
import { Profile } from "../lib/validate";

test("password check", () => {
  const hash = hashPassword("secret123");
  assert.ok(checkPassword("secret123", hash));
  assert.ok(!checkPassword("wrong1234", hash));
});

test("profile rejects bad diet and lowercases allergens", () => {
  assert.ok(!Profile.safeParse({ diet: "vegan" }).success);
  assert.deepEqual(Profile.parse({ diet: "veg", allergens: ["Peanut"] }).allergens, ["peanut"]);
});
