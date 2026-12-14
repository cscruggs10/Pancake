import assert from "node:assert/strict";
import test from "node:test";
import { familyNameFromFirst, firstName, joinHeading } from "./names";

test("a first name becomes the family name", () => {
  assert.equal(firstName("  Sam Smith "), "Sam");
  assert.equal(familyNameFromFirst("Sam"), "Sam's family");
  assert.equal(firstName(""), null);
  assert.equal(firstName("   "), null);
  assert.equal(joinHeading("Sam's family"), "Join Sam's family");
  assert.equal(joinHeading("Smith"), "Join the Smith family");
  assert.equal(joinHeading("Smith family"), "Join the Smith family");
});
