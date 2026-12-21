import test from "node:test";
import assert from "node:assert/strict";
import { clean, score, pretty, hash } from "../src/search.ts";
test("normalize record titles and queries", () => {
  assert.equal(pretty("late_night-mix_v2"), "Late Night Mix v2");
  assert.equal(clean("Café DÉMO"), "cafedemo");
  assert.equal(clean("夕方_01"), "夕方01");
});
test("rank exact, partial and fuzzy names", () => {
  assert(score("Night", "night") > score("Late Night", "night"));
  assert(score("Late Night", "night") > score("Late Night", "nigt"));
  assert.equal(score("Late Night", "day"), 0);
});
test("match renamed copies but keep distinct takes", async () => {
  const file = (s, n) => new File([s], n);
  const a = await hash(file("a", "1.wav"));
  assert.equal(a, await hash(file("a", "2.wav")));
  assert.notEqual(a, await hash(file("b", "1.wav")));
});
