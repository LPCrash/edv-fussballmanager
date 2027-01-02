/* Prüft die Vielfalt der Spielernamen */
import test from "node:test";
import assert from "node:assert/strict";
import { KADER, NACHNAMEN, NAMEN_EUROPA, VEREINE } from "../src/datenbank/index.js";
import { nachname } from "../src/kern/spieler.js";

test("Ein Nachname kommt höchstens zweimal vor, in derselben Liga nur einmal", () => {
  const alle = {},
    jeLiga = {};
  for (const [id, kader] of Object.entries(KADER)) {
    const { liga } = VEREINE.find((v) => v.id === id);
    for (const p of kader) {
      const n = nachname({ n: p.name });
      assert.ok(NACHNAMEN.includes(n), n);
      alle[n] = (alle[n] || 0) + 1;
      jeLiga[liga + n] = (jeLiga[liga + n] || 0) + 1;
    }
  }
  assert.equal(Math.max(...Object.values(alle)), 2);
  assert.equal(Math.max(...Object.values(jeLiga)), 1);
});

test("Die Namenslisten sind lang, ohne Dopplung und passen in den Ticker", () => {
  assert.ok(NACHNAMEN.length >= 500);
  for (const liste of [NACHNAMEN, ...Object.values(NAMEN_EUROPA)]) {
    assert.ok(liste.length >= 60);
    assert.equal(new Set(liste).size, liste.length);
    for (const n of liste) assert.ok(n.length <= 13, n);
  }
});
