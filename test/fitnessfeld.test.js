import test from "node:test";
import assert from "node:assert/strict";

globalThis.document ??= { querySelector: () => ({}) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { fitnessfeld } = await import("../src/oberflaeche/bausteine.js");

test("Die Fitness steht in fünf Kästchen da, nie als Zahl", () => {
  for (const [fit, voll, wort, farbe] of [
    [100, 5, "topfit", "g"],
    [90, 5, "topfit", "g"],
    [89.6, 4, "fit", "g"],
    [79.9, 3, "angeschlagen", "y"],
    [64.9, 2, "müde", "y"],
    [49, 1, "platt", "r"],
    [0, 1, "platt", "r"],
  ]) {
    const html = fitnessfeld({ fit });
    assert.equal(html.split('"voll"').length - 1, voll, String(fit));
    assert.ok(html.includes(`aria-label="${wort}"`) && html.includes(`fitness ${farbe}"`), String(fit));
    assert.doesNotMatch(html, /\d/);
  }
});
